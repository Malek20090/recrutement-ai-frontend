import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  finalize,
  forkJoin,
  of
} from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { Candidature, StatutCandidature } from '../../../shared/models/candidature.model';
import { Offre } from '../../../shared/components/models/offre.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';

const STATUT_LABELS: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

interface OffreAvecMatch {
  offre: Offre;
  match: number;
  note: string;
}

interface CoachMessage {
  auteur: 'ia' | 'moi';
  texte: string;
}

interface ProfilChecklistItem {
  label: string;
  fait: boolean;
}

interface CompetenceEvaluee {
  label: string;
  niveau: number;
}

interface CompetenceADevelopper {
  label: string;
  gain: string;
}

interface ActiviteRecente {
  texte: string;
  quand: string;
  tone: 'primary' | 'success' | 'info' | 'warning';
}

@Component({
  selector: 'app-candidat-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StatCard],
  templateUrl: './candidat-dashboard.html',
  styleUrl: './candidat-dashboard.css'
})
export class CandidatDashboard implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly offreService = inject(OffreService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly utilisateur = this.authService.utilisateur;

  mesCandidatures: Candidature[] = [];
  offresActives: Offre[] = [];
  chargement = false;

  // Contenu de démonstration : ces widgets nécessitent des fonctionnalités IA
  // (matching, analyse de CV, coach conversationnel, journal d'activité) qui
  // n'existent pas encore côté backend. Les données ci-dessous sont statiques.
  readonly resumeIa =
    "Votre compatibilité moyenne a progressé de 4%. 3 offres correspondent à plus de 65% de votre profil, et il vous manque surtout la compétence Docker pour débloquer 6 offres supplémentaires.";

  readonly scoreCv = 82;
  readonly scoreCvFeedback = [
    'Structure claire et mots-clés techniques bien placés',
    'Section expérience trop courte, détaillez vos projets',
    'Aucun lien portfolio / GitHub détecté'
  ];

  readonly entretiensPlanifies = 2;
  readonly prochainEntretien = '12 août';
  readonly compatibiliteMoyenne = 71;

  readonly profilChecklist: ProfilChecklistItem[] = [
    { label: 'Informations personnelles', fait: true },
    { label: 'CV importé', fait: true },
    { label: 'Compétences renseignées', fait: true },
    { label: 'Expériences professionnelles', fait: false },
    { label: 'Lettre de motivation type', fait: false }
  ];

  readonly competencesEvaluees: CompetenceEvaluee[] = [
    { label: 'Angular', niveau: 88 },
    { label: 'Spring Boot', niveau: 80 },
    { label: 'MySQL', niveau: 70 },
    { label: 'TypeScript', niveau: 65 }
  ];

  readonly competencesADevelopper: CompetenceADevelopper[] = [
    { label: 'Apprendre Docker', gain: '+4 offres débloquées' },
    { label: 'Renforcer TypeScript avancé', gain: '+3% match moyen' },
    { label: 'Ajouter un projet CI/CD', gain: '+2 offres débloquées' }
  ];

  readonly activitesRecentes: ActiviteRecente[] = [
    { texte: 'Entretien confirmé pour NovaTech', quand: 'Il y a 3 heures', tone: 'success' },
    { texte: "Votre profil a été consulté par DigitalX", quand: 'Hier, 16:42', tone: 'info' },
    { texte: 'Candidature envoyée à BankSys', quand: '28 juillet 2026', tone: 'primary' },
    { texte: 'CV mis à jour', quand: '24 juillet 2026', tone: 'warning' }
  ];

  coachMessages: CoachMessage[] = [
    {
      auteur: 'ia',
      texte: "Bonjour ! J'ai remarqué que votre profil correspond bien aux offres Angular/Spring Boot. Voulez-vous que je vous prépare aux questions techniques les plus fréquentes ?"
    }
  ];

  coachSaisie = '';

  actionRapideMessage: string | null = null;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;

    forkJoin({
      candidatures: this.candidatureService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as Candidature[]);
        })
      ),
      offres: this.offreService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as Offre[]);
        })
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ candidatures, offres }) => {
        const monEmail = (this.utilisateur()?.email ?? '').toLocaleLowerCase('fr-FR');

        this.mesCandidatures = candidatures.filter(
          candidature =>
            candidature.candidatEmail.toLocaleLowerCase('fr-FR') === monEmail
        );
        this.offresActives = offres.filter(offre => offre.statut === 'ACTIVE');
      });
  }

  get candidaturesEnCours(): number {
    return this.mesCandidatures.filter(
      candidature =>
        candidature.statut !== 'ACCEPTEE' &&
        candidature.statut !== 'REFUSEE'
    ).length;
  }

  get candidaturesRecentes(): Candidature[] {
    return [...this.mesCandidatures]
      .sort((a, b) => this.dateTime(b.date) - this.dateTime(a.date))
      .slice(0, 5);
  }

  get offresRecommandees(): OffreAvecMatch[] {
    const postulees = new Set(
      this.mesCandidatures.map(candidature => candidature.offreTitre)
    );
    const notes = [
      'Correspond à 4/4 compétences clés',
      'Bon fit technique, mais alternance manquante',
      'Compétence UI/UX manquante pour ce poste'
    ];

    return this.offresActives
      .filter(offre => !postulees.has(offre.titre))
      .slice(0, 3)
      .map((offre, index) => ({
        offre,
        match: this.matchDemo(offre),
        note: notes[index % notes.length]
      }));
  }

  get profilCompletion(): number {
    const utilisateur = this.utilisateur();

    if (!utilisateur) {
      return 0;
    }

    const champs = [
      Boolean(utilisateur.prenom?.trim()),
      Boolean(utilisateur.nom?.trim()),
      Boolean(utilisateur.telephone?.trim())
    ];

    const remplis = champs.filter(Boolean).length;

    return Math.round((remplis / champs.length) * 100);
  }

  get initiales(): string {
    const utilisateur = this.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toLocaleUpperCase('fr-FR')
      : 'CD';
  }

  matchTone(match: number): 'success' | 'warning' | 'danger' {
    if (match >= 70) {
      return 'success';
    }

    if (match >= 50) {
      return 'warning';
    }

    return 'danger';
  }

  statutLabel(statut: StatutCandidature): string {
    return STATUT_LABELS[statut] ?? statut;
  }

  envoyerAuCoach(): void {
    const message = this.coachSaisie.trim();

    if (!message) {
      return;
    }

    this.coachMessages = [
      ...this.coachMessages,
      { auteur: 'moi', texte: message },
      {
        auteur: 'ia',
        texte: 'Le Coach IA est en cours de développement — cette réponse est un aperçu de la fonctionnalité à venir.'
      }
    ];
    this.coachSaisie = '';
  }

  preparerEntretien(): void {
    this.coachMessages = [
      ...this.coachMessages,
      { auteur: 'moi', texte: 'Oui, prépare-moi pour l\'entretien NovaTech' },
      {
        auteur: 'ia',
        texte: "Parfait ! J'ai préparé la grille d'entretien Spring Boot avec 5 questions types, basée sur l'offre NovaTech. (Fonctionnalité en cours de développement.)"
      }
    ];
  }

  actionRapide(label: string): void {
    this.actionRapideMessage = `« ${label} » sera bientôt disponible.`;
  }

  readonly trackByCandidature = (
    _index: number,
    candidature: Candidature
  ): number | string => candidature.id ?? candidature.offreTitre;

  readonly trackByOffreMatch = (
    _index: number,
    item: OffreAvecMatch
  ): number | string => item.offre.id ?? item.offre.titre;

  private dateTime(date: string | null): number {
    return date ? new Date(date).getTime() : 0;
  }

  private matchDemo(offre: Offre): number {
    const seed = `${offre.id ?? ''}${offre.titre}`;
    let hash = 0;

    for (let index = 0; index < seed.length; index += 1) {
      hash = (hash * 31 + seed.charCodeAt(index)) % 1000;
    }

    return 40 + (hash % 55);
  }
}
