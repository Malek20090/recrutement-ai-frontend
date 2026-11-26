import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { EntrepriseService } from '../../../core/services/entreprise.service';
import { AlerteEmploiService } from '../../../core/services/alerte-emploi.service';
import { AssistantIaService } from '../../../core/services/assistant-ia.service';
import { Candidature, StatutCandidature } from '../../../shared/models/candidature.model';
import { MatchResult, NiveauMatch, Offre } from '../../../shared/components/models/offre.model';
import { EntrepriseDetail } from '../../../shared/models/entreprise.model';
import { AlerteEmploiPayload, FrequenceAlerte } from '../../../shared/models/alerte-emploi.model';
import { ChatTurnAssistant } from '../../../shared/models/assistant-ia.model';
import { ApplicationDialog } from './application-dialog/application-dialog';
import { environment } from '../../../../environments/environment';

const LABELS_NIVEAU_MATCH: Record<NiveauMatch, string> = {
  EXCELLENT: 'Excellente correspondance',
  TRES_BON: 'Très bonne correspondance',
  BON: 'Bonne correspondance',
  PARTIEL: 'Correspondance partielle',
  FAIBLE: 'Correspondance faible'
};

const LABELS_MODE_TRAVAIL: Record<string, string> = {
  SUR_SITE: 'Sur site',
  HYBRIDE: 'Hybride',
  REMOTE: 'Télétravail'
};

const LABELS_STATUT_CANDIDATURE: Record<string, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

/** Ordre de progression "normal" d'une candidature (REFUSEE est un état terminal séparé, pas une étape). */
const ORDRE_STATUTS_CANDIDATURE: StatutCandidature[] = ['NOUVELLE', 'PRESELECTIONNEE', 'ENTRETIEN', 'ACCEPTEE'];

const ETAPES_CANDIDATURE = [
  { cle: 'envoyee', label: 'Candidature envoyée' },
  { cle: 'examen', label: "En cours d'examen" },
  { cle: 'entretien', label: 'Entretien' },
  { cle: 'decision', label: 'Décision' }
];

type Onglet = 'details' | 'entreprise' | 'compatibilite' | 'candidatures';

interface ToastMessage {
  id: number;
  texte: string;
}

interface OffreSimilaireAffichage extends Offre {
  matchScore?: number | null;
}

const ICONES_AVANTAGES: Array<{ motsCles: string[]; icone: string }> = [
  { motsCles: ['télétravail', 'remote', 'distance'], icone: '🏠' },
  { motsCles: ['santé', 'mutuelle', 'assurance'], icone: '💚' },
  { motsCles: ['restaurant', 'repas', 'ticket'], icone: '🍽️' },
  { motsCles: ['formation'], icone: '📚' },
  { motsCles: ['horaire', 'flexible'], icone: '⏰' },
  { motsCles: ['équipement', 'materiel', 'matériel', 'ordinateur'], icone: '💻' },
  { motsCles: ['prime', 'bonus'], icone: '💰' },
  { motsCles: ['congé', 'vacances'], icone: '🌴' },
  { motsCles: ['transport'], icone: '🚗' },
  { motsCles: ['sport', 'salle'], icone: '🏋️' }
];

@Component({
  selector: 'app-candidat-offre-details',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ApplicationDialog],
  templateUrl: './candidat-offre-details.html',
  styleUrl: './candidat-offre-details.css'
})
export class CandidatOffreDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly offreService = inject(OffreService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly entrepriseService = inject(EntrepriseService);
  private readonly alerteEmploiService = inject(AlerteEmploiService);
  private readonly assistantIaService = inject(AssistantIaService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  offre: Offre | null = null;
  match: MatchResult | null = null;
  offresSimilaires: OffreSimilaireAffichage[] = [];
  candidatureExistante: Candidature | null = null;
  estSauvegardee = false;

  entrepriseDetail: EntrepriseDetail | null = null;

  chargement = true;
  introuvable = false;
  erreur: string | null = null;

  dialogOuvert = false;

  onglet: Onglet = 'details';
  profilDeplie = false;
  descriptionDepliee = false;

  partageOuvert = false;

  alerteOuverte = false;
  alerteEnvoi = false;
  alerteForm: AlerteEmploiPayload = {
    motCle: '',
    localisation: '',
    typeContrat: '',
    teletravail: false,
    frequence: 'QUOTIDIENNE'
  };

  toasts: ToastMessage[] = [];
  private toastSeq = 0;

  // ---- Assistant IA (conditionné à la disponibilité de l'infrastructure IA :
  // si GEMINI_API_KEY n'est pas configurée côté backend, le service répond
  // 503 et on affiche un message d'indisponibilité au lieu de casser la page) ----
  assistantOuvert = false;
  assistantMessages: ChatTurnAssistant[] = [];
  assistantQuestion = '';
  assistantEnvoi = false;
  assistantIndisponible = false;
  assistantSuggestions: string[] = [];

  readonly etapesCandidature = ETAPES_CANDIDATURE;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!id) {
      this.introuvable = true;
      this.chargement = false;
      return;
    }

    this.charger(id);
  }

  private charger(id: number): void {
    this.chargement = true;
    this.erreur = null;

    forkJoin({
      offre: this.offreService.getById(id).pipe(catchError(() => of(null))),
      match: this.offreService.getMatch(id).pipe(catchError(() => of(null))),
      similaires: this.offreService.getSimilaires(id).pipe(catchError(() => of([] as Offre[]))),
      sauvegardees: this.offreService.getIdsSauvegardes().pipe(catchError(() => of([] as number[]))),
      candidatures: this.candidatureService.getMesCandidatures().pipe(catchError(() => of([] as Candidature[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ offre, match, similaires, sauvegardees, candidatures }) => {
        if (!offre) {
          this.introuvable = true;
          return;
        }

        this.offre = offre;
        this.match = match;
        this.offresSimilaires = similaires.map(similaire => ({ ...similaire }));
        this.estSauvegardee = sauvegardees.includes(id);
        this.candidatureExistante = candidatures.find(candidature => candidature.offreId === id) ?? null;

        this.chargerScoresSimilaires(similaires);
        this.chargerEntrepriseDetail();
      });
  }

  /** Additif, non bloquant : score de compatibilité réel de chaque offre similaire (aucune valeur inventée). */
  private chargerScoresSimilaires(similaires: Offre[]): void {
    const idsValides = similaires
      .map(similaire => similaire.id)
      .filter((idOffre): idOffre is number => typeof idOffre === 'number');

    if (!idsValides.length) {
      return;
    }

    const requetes: Record<number, Observable<MatchResult>> = {};
    idsValides.forEach(idOffre => {
      requetes[idOffre] = this.offreService.getMatch(idOffre).pipe(catchError(() => of(null as unknown as MatchResult)));
    });

    forkJoin(requetes).subscribe(resultats => {
      this.offresSimilaires = this.offresSimilaires.map(similaire => {
        const resultat = typeof similaire.id === 'number' ? resultats[similaire.id] : null;
        return { ...similaire, matchScore: resultat ? resultat.score : null };
      });
      this.changeDetector.detectChanges();
    });
  }

  /** Additif, non bloquant : fiche entreprise détaillée (KPI + statut "suivie") si l'offre est rattachée à une entreprise. */
  private chargerEntrepriseDetail(): void {
    const entrepriseId = this.offre?.entrepriseInfo?.id;

    if (!entrepriseId) {
      return;
    }

    this.entrepriseService.getById(entrepriseId)
      .pipe(catchError(() => of(null)))
      .subscribe(detail => {
        this.entrepriseDetail = detail;
        this.changeDetector.detectChanges();
      });
  }

  toggleSauvegarde(): void {
    if (!this.offre?.id) {
      return;
    }

    const id = this.offre.id;
    const nouvelEtat = !this.estSauvegardee;
    const action = this.estSauvegardee
      ? this.offreService.retirerSauvegarde(id)
      : this.offreService.sauvegarder(id);

    this.estSauvegardee = nouvelEtat;

    action.subscribe({
      next: () => {
        this.afficherToast(nouvelEtat ? '♥ Offre ajoutée à vos favoris.' : 'Offre retirée de vos favoris.');
      },
      error: () => {
        this.estSauvegardee = !nouvelEtat;
        this.changeDetector.detectChanges();
        this.afficherToast('Une erreur est survenue, réessayez.');
      }
    });
  }

  toggleSuivreEntreprise(): void {
    const id = this.offre?.entrepriseInfo?.id;

    if (!id || !this.entrepriseDetail) {
      return;
    }

    const suivieAvant = this.entrepriseDetail.suivie;
    const action = suivieAvant
      ? this.entrepriseService.neplusSuivre(id)
      : this.entrepriseService.suivre(id);

    this.entrepriseDetail = { ...this.entrepriseDetail, suivie: !suivieAvant };

    action.subscribe({
      next: () => {
        this.afficherToast(suivieAvant ? "Vous ne suivez plus cette entreprise." : "Vous suivez maintenant cette entreprise.");
      },
      error: () => {
        this.entrepriseDetail = this.entrepriseDetail ? { ...this.entrepriseDetail, suivie: suivieAvant } : this.entrepriseDetail;
        this.changeDetector.detectChanges();
        this.afficherToast('Une erreur est survenue, réessayez.');
      }
    });
  }

  ouvrirCandidature(): void {
    if (this.candidatureExistante || this.estExpiree) {
      return;
    }

    this.dialogOuvert = true;
  }

  fermerCandidature(): void {
    this.dialogOuvert = false;
  }

  onCandidatureEnvoyee(candidature: Candidature): void {
    this.candidatureExistante = candidature;
    // On laisse le dialogue ouvert : il affiche lui-même l'écran de succès
    // ("🎉 Candidature envoyée !") jusqu'à ce que le candidat le ferme.
  }

  allerOffres(): void {
    this.router.navigate(['/candidat/offres']);
  }

  changerOnglet(onglet: Onglet): void {
    this.onglet = onglet;
  }

  toggleDescription(): void {
    this.descriptionDepliee = !this.descriptionDepliee;
  }

  get descriptionLongue(): boolean {
    return (this.offre?.description?.length ?? 0) > 260;
  }

  // ---- Partage ----

  togglePartage(): void {
    this.partageOuvert = !this.partageOuvert;
  }

  fermerPartage(): void {
    this.partageOuvert = false;
  }

  partagerNatif(): void {
    const url = window.location.href;

    if (navigator.share) {
      navigator.share({
        title: this.offre?.titre ?? 'Offre',
        text: `${this.offre?.titre ?? 'Offre'} chez ${this.offre?.entreprise ?? ''}`,
        url
      }).catch(() => {});
      this.fermerPartage();
      return;
    }

    this.copierLien();
  }

  copierLien(): void {
    const url = window.location.href;

    navigator.clipboard?.writeText(url)
      .then(() => this.afficherToast('✓ Lien copié.'))
      .catch(() => this.afficherToast('Impossible de copier le lien.'));

    this.fermerPartage();
  }

  partagerEmail(): void {
    const sujet = encodeURIComponent(`Offre : ${this.offre?.titre ?? ''}`);
    const corps = encodeURIComponent(`Découvre cette offre : ${window.location.href}`);
    window.open(`mailto:?subject=${sujet}&body=${corps}`, '_blank');
    this.fermerPartage();
  }

  partagerLinkedIn(): void {
    const url = encodeURIComponent(window.location.href);
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, '_blank', 'noopener,noreferrer');
    this.fermerPartage();
  }

  partagerWhatsApp(): void {
    const texte = encodeURIComponent(`${this.offre?.titre ?? 'Offre'} — ${window.location.href}`);
    window.open(`https://wa.me/?text=${texte}`, '_blank', 'noopener,noreferrer');
    this.fermerPartage();
  }

  get supportePartageNatif(): boolean {
    return typeof navigator !== 'undefined' && Boolean(navigator.share);
  }

  // ---- Alerte emploi ----

  ouvrirAlerte(): void {
    this.alerteForm = {
      motCle: this.offre?.titre ?? '',
      localisation: this.offre?.lieu ?? '',
      typeContrat: this.offre?.typeContrat ?? '',
      teletravail: this.offre?.modeTravail === 'HYBRIDE' || this.offre?.modeTravail === 'REMOTE',
      frequence: 'QUOTIDIENNE'
    };
    this.alerteOuverte = true;
  }

  fermerAlerte(): void {
    this.alerteOuverte = false;
  }

  definirFrequenceAlerte(frequence: FrequenceAlerte): void {
    this.alerteForm = { ...this.alerteForm, frequence };
  }

  creerAlerte(): void {
    if (this.alerteEnvoi) {
      return;
    }

    this.alerteEnvoi = true;

    this.alerteEmploiService.creer(this.alerteForm)
      .pipe(
        finalize(() => {
          this.alerteEnvoi = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.alerteOuverte = false;
          this.afficherToast('✓ Alerte emploi enregistrée.');
        },
        error: () => this.afficherToast("Impossible de créer l'alerte pour le moment.")
      });
  }

  // ---- Assistant IA ----

  toggleAssistant(): void {
    this.assistantOuvert = !this.assistantOuvert;
  }

  fermerAssistant(): void {
    this.assistantOuvert = false;
  }

  envoyerQuestionAssistant(questionSuggeree?: string): void {
    const question = (questionSuggeree ?? this.assistantQuestion).trim();

    if (!question || this.assistantEnvoi || !this.offre?.id) {
      return;
    }

    const historique = [...this.assistantMessages];

    this.assistantMessages = [...this.assistantMessages, { role: 'user', content: question }];
    this.assistantQuestion = '';
    this.assistantSuggestions = [];
    this.assistantEnvoi = true;

    this.assistantIaService.poserQuestion(this.offre.id, question, historique)
      .pipe(
        finalize(() => {
          this.assistantEnvoi = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: reponse => {
          this.assistantIndisponible = false;
          this.assistantMessages = [...this.assistantMessages, { role: 'assistant', content: reponse.reponse }];
          this.assistantSuggestions = reponse.suggestions ?? [];
        },
        error: (erreur: HttpErrorResponse) => {
          if (erreur.status === 503) {
            this.assistantIndisponible = true;
          }
          this.assistantMessages = [
            ...this.assistantMessages,
            {
              role: 'assistant',
              content: erreur.status === 503
                ? "L'assistant IA n'est pas disponible pour le moment."
                : "Une erreur est survenue, réessayez dans un instant."
            }
          ];
        }
      });
  }

  // ---- Toasts (pas d'alert()) ----

  private afficherToast(texte: string): void {
    const id = ++this.toastSeq;
    this.toasts = [...this.toasts, { id, texte }];

    setTimeout(() => {
      this.toasts = this.toasts.filter(toast => toast.id !== id);
      this.changeDetector.detectChanges();
    }, 3500);
  }

  // ---- Compatibilité / matching ----

  get pointsForts(): string[] {
    if (!this.match) {
      return [];
    }

    const points = [...this.match.matchedSkills.slice(0, 4)];
    if (this.match.locationScore >= 80) points.push('Localisation compatible');
    if (this.match.educationScore >= 80) points.push('Formation correspondante');
    if (this.match.experienceScore >= 80) points.push('Expérience suffisante');

    return points.slice(0, 5);
  }

  get pointsAAmeliorer(): string[] {
    if (!this.match) {
      return [];
    }

    const points = [...this.match.missingSkills.slice(0, 4)];
    if (this.match.experienceScore < 50) points.push('Expérience à renforcer');
    if (this.match.languageScore < 50) points.push('Langues requises');
    if (this.match.locationScore < 50) points.push('Localisation');

    return points.slice(0, 5);
  }

  // ---- État de la candidature ----

  get candidatureRefusee(): boolean {
    return this.candidatureExistante?.statut === 'REFUSEE';
  }

  get indexEtapeCandidature(): number {
    if (!this.candidatureExistante) {
      return -1;
    }

    const index = ORDRE_STATUTS_CANDIDATURE.indexOf(this.candidatureExistante.statut);
    return index === -1 ? 0 : index;
  }

  get statutLabelCandidature(): string {
    return LABELS_STATUT_CANDIDATURE[this.candidatureExistante?.statut ?? ''] ?? '';
  }

  // ---- KPI / affichage ----

  get experienceLabel(): string {
    if (this.offre?.experienceMinAnnees) {
      return `${this.offre.experienceMinAnnees}+ ans`;
    }

    return this.offre?.niveauExperience || 'Non précisé';
  }

  get estExpiree(): boolean {
    if (!this.offre?.dateExpiration) {
      return false;
    }

    const date = new Date(this.offre.dateExpiration);
    return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
  }

  get joursAvantExpiration(): number | null {
    if (!this.offre?.dateExpiration || this.estExpiree) {
      return null;
    }

    const date = new Date(this.offre.dateExpiration);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }

  get estNouvelle(): boolean {
    if (!this.offre?.datePublication) {
      return false;
    }

    const date = new Date(this.offre.datePublication);
    if (Number.isNaN(date.getTime())) {
      return false;
    }

    const jours = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
    return jours <= 7;
  }

  get profilAffiche(): string[] {
    const prerequis = this.offre?.prerequis ?? [];
    return this.profilDeplie ? prerequis : prerequis.slice(0, 4);
  }

  get profilAExpansion(): boolean {
    return (this.offre?.prerequis?.length ?? 0) > 4;
  }

  toggleProfilDeplie(): void {
    this.profilDeplie = !this.profilDeplie;
  }

  iconeAvantage(avantage: string): string {
    const texte = avantage.toLocaleLowerCase('fr-FR');
    const trouve = ICONES_AVANTAGES.find(entree => entree.motsCles.some(mot => texte.includes(mot)));
    return trouve?.icone ?? '🎁';
  }

  labelNiveauMatch(niveau: NiveauMatch): string {
    return LABELS_NIVEAU_MATCH[niveau] ?? niveau;
  }

  labelModeTravail(mode: string | null | undefined): string {
    return mode ? (LABELS_MODE_TRAVAIL[mode] ?? mode) : '';
  }

  get anneesExistenceEntreprise(): number | null {
    const annee = this.offre?.entrepriseInfo?.anneeCreation;
    if (!annee) {
      return null;
    }

    return new Date().getFullYear() - annee;
  }

  recommandation(): string {
    if (!this.match) {
      return '';
    }

    const total = this.match.matchedSkills.length + this.match.missingSkills.length;

    if (this.match.score >= 70) {
      return total > 0
        ? `Votre profil correspond bien à cette offre. Vous possédez ${this.match.matchedSkills.length} des ${total} compétences principales recherchées.`
        : 'Votre profil correspond bien à cette offre.';
    }

    if (this.match.score >= 40) {
      return 'Cette offre pourrait être intéressante, mais il vous manque quelques compétences clés.';
    }

    return "Votre profil est encore éloigné des attentes de cette offre. Complétez votre CV pour améliorer votre compatibilité.";
  }

  ilYA(date: string | null | undefined): string {
    if (!date) {
      return 'Date non précisée';
    }

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) {
      return 'Date non précisée';
    }

    const jours = Math.floor((Date.now() - valeur.getTime()) / (1000 * 60 * 60 * 24));

    if (jours <= 0) {
      return "Aujourd'hui";
    }
    if (jours === 1) {
      return 'Hier';
    }
    if (jours < 30) {
      return `Il y a ${jours} jours`;
    }

    return valeur.toLocaleDateString('fr-FR');
  }

  formaterSalaire(): string {
    if (!this.offre) {
      return 'Salaire non précisé';
    }

    if (this.offre.salaireMin && this.offre.salaireMax) {
      return `${this.offre.salaireMin.toLocaleString('fr-FR')} – ${this.offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return this.offre.salaire ? `${this.offre.salaire} TND/an` : 'Salaire non précisé';
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  logoUrl(nom: string): string {
    const sansAccents = nom.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let domaine = '';

    for (const caractere of sansAccents) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire && /[a-z0-9]/.test(caractere)) {
        domaine += caractere;
      }
    }

    return `https://logo.clearbit.com/${domaine}.com?size=80`;
  }

  private readonly logosEnEchec = new Set<string>();

  logoDisponible(nom: string): boolean {
    return nom.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }

  logoAffiche(offre: Offre | null | undefined): string | null {
    const logoUploade = offre?.entrepriseInfo?.logoUrl;

    if (logoUploade) {
      return logoUploade.startsWith('http') || logoUploade.startsWith('data:')
        ? logoUploade
        : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUploade}`;
    }

    const nom = offre?.entreprise ?? '';
    return this.logoDisponible(nom) ? this.logoUrl(nom) : null;
  }
}
