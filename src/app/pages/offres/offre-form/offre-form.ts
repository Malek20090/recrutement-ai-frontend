import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import { finalize } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

import {
  OffreService
} from '../../../core/services/offre.service';
import {
  EntrepriseService
} from '../../../core/services/entreprise.service';

import {
  LangueRequise,
  Offre
} from '../../../shared/components/models/offre.model';
import { environment } from '../../../../environments/environment';

interface Etape {
  cle: string;
  numero: number;
  titre: string;
}

const ETAPES: Etape[] = [
  { cle: 'entreprise', numero: 1, titre: 'Entreprise' },
  { cle: 'informations', numero: 2, titre: 'Informations' },
  { cle: 'description', numero: 3, titre: 'Description' },
  { cle: 'competences', numero: 4, titre: 'Compétences' },
  { cle: 'conditions', numero: 5, titre: 'Conditions' },
  { cle: 'apercu', numero: 6, titre: 'Aperçu' }
];

const SECTEURS = [
  'Technologies / Services IT', 'Finance / Banque', 'Santé', 'Éducation',
  'Industrie', 'Commerce / Distribution', 'Marketing / Communication', 'Autre'
];

const TAILLES = ['1 - 10 employés', '11 - 50 employés', '51 - 200 employés', '201 - 500 employés', '500+ employés'];

const TYPES_CONTRAT = ['CDI', 'CDD', 'Stage', 'Freelance', 'Alternance'];

const NIVEAUX_EXPERIENCE = ['Débutant', 'Junior', 'Confirmé', 'Senior', 'Expert'];

const NIVEAUX_ETUDES = ['Bac', 'Bac+2', 'Bac+3', 'Bac+5', 'Doctorat'];

const AVANTAGES_SUGGERES = [
  'Télétravail 2 jours/semaine', 'Assurance santé', 'Tickets restaurant',
  'Formation continue', 'Horaires flexibles', 'Équipement fourni',
  'Prime annuelle', 'Congés supplémentaires'
];

const NIVEAUX_LANGUE = ['Notions', 'Intermédiaire', 'Courant', 'Bilingue'];

function offreVierge(): Offre {
  return {
    titre: '',
    entreprise: '',
    lieu: '',
    salaire: '',
    description: '',
    typeContrat: 'CDI',
    modeTravail: 'SUR_SITE',
    statut: 'ACTIVE',
    entrepriseInfo: { nom: '' },
    responsabilites: [],
    prerequis: [],
    competencesObligatoires: [],
    competencesSouhaitees: [],
    languesRequises: [],
    avantages: []
  };
}

@Component({
  selector: 'app-offre-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './offre-form.html',
  styleUrl: './offre-form.css'
})
export class OffreForm implements OnInit {

  readonly etapes = ETAPES;
  readonly secteurs = SECTEURS;
  readonly tailles = TAILLES;
  readonly typesContrat = TYPES_CONTRAT;
  readonly niveauxExperience = NIVEAUX_EXPERIENCE;
  readonly niveauxEtudes = NIVEAUX_ETUDES;
  readonly avantagesSuggeres = AVANTAGES_SUGGERES;
  readonly niveauxLangue = NIVEAUX_LANGUE;

  etapeActive = 1;

  offre: Offre = offreVierge();

  idOffre: number | null = null;
  modeModification = false;

  chargement = false;
  enregistrement = false;
  message = '';

  logoEnCours = false;
  logoErreur = '';

  nouvelleMission = '';
  nouveauPrerequis = '';
  nouvelleCompetenceObligatoire = '';
  nouvelleCompetenceSouhaitee = '';
  nouvelAvantage = '';
  nouvelleLangue = '';
  nouveauNiveauLangue = NIVEAUX_LANGUE[0];

  constructor(
    private offreService: OffreService,
    private entrepriseService: EntrepriseService,
    private route: ActivatedRoute,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {
      this.idOffre = Number(id);
      this.modeModification = true;
      this.chargerOffre();
    } else {
      this.preremplirDepuisMonEntreprise();
    }
  }

  private preremplirDepuisMonEntreprise(): void {
    this.entrepriseService.getMonEntreprise()
      .pipe(catchError(() => of(null)))
      .subscribe(entreprise => {
        if (!entreprise) {
          return;
        }

        this.offre.entrepriseInfo = {
          id: entreprise.id,
          nom: entreprise.nom,
          logoUrl: entreprise.logoUrl,
          secteur: entreprise.secteur,
          siteWeb: entreprise.siteWeb,
          localisation: entreprise.localisation,
          description: entreprise.description,
          taille: entreprise.taille,
          anneeCreation: entreprise.anneeCreation
        };
        this.offre.entreprise = entreprise.nom;
        this.changeDetector.detectChanges();
      });
  }

  chargerOffre(): void {
    if (this.idOffre === null) {
      return;
    }

    this.chargement = true;
    this.message = '';

    this.offreService
      .getById(this.idOffre)
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: data => {
          this.offre = {
            ...offreVierge(),
            ...data,
            entrepriseInfo: data.entrepriseInfo?.nom !== undefined
              ? data.entrepriseInfo
              : { nom: data.entreprise ?? '' }
          };
        },
        error: erreur => {
          console.error(erreur);
          this.message = 'Impossible de charger cette offre';
        }
      });
  }

  // --- Navigation entre étapes ---

  allerEtape(numero: number): void {
    this.etapeActive = numero;
  }

  etapeSuivante(): void {
    if (this.etapeActive < this.etapes.length) {
      this.etapeActive += 1;
    }
  }

  etapePrecedente(): void {
    if (this.etapeActive > 1) {
      this.etapeActive -= 1;
    }
  }

  get etapeCourante(): Etape {
    return this.etapes[this.etapeActive - 1];
  }

  // --- Upload logo ---

  surSelectionLogo(evenement: Event): void {
    const input = evenement.target as HTMLInputElement;
    const fichier = input.files?.[0];

    if (fichier) {
      this.televerserLogo(fichier);
    }
  }

  surDepotLogo(evenement: DragEvent): void {
    evenement.preventDefault();
    const fichier = evenement.dataTransfer?.files?.[0];

    if (fichier) {
      this.televerserLogo(fichier);
    }
  }

  private televerserLogo(fichier: File): void {
    this.logoErreur = '';

    const typesAutorises = ['image/png', 'image/jpeg', 'image/webp'];
    if (!typesAutorises.includes(fichier.type)) {
      this.logoErreur = 'Formats acceptés : PNG, JPG ou WEBP.';
      return;
    }

    if (fichier.size > 2 * 1024 * 1024) {
      this.logoErreur = 'Le fichier dépasse 2 Mo.';
      return;
    }

    this.logoEnCours = true;

    this.offreService
      .uploaderLogo(fichier)
      .pipe(
        finalize(() => {
          this.logoEnCours = false;
          this.changeDetector.detectChanges();
        }),
        catchError(erreur => {
          this.logoErreur = this.messageErreur(erreur, "Échec de l'envoi du logo.");
          return of(null);
        })
      )
      .subscribe(reponse => {
        if (reponse && this.offre.entrepriseInfo) {
          this.offre.entrepriseInfo.logoUrl = reponse.url;
        }
      });
  }

  supprimerLogo(): void {
    if (this.offre.entrepriseInfo) {
      this.offre.entrepriseInfo.logoUrl = null;
    }
  }

  logoAffiche(): string | null {
    const url = this.offre.entrepriseInfo?.logoUrl;
    if (!url) {
      return null;
    }

    if (url.startsWith('http') || url.startsWith('data:')) {
      return url;
    }

    return `${environment.apiBaseUrl.replace(/\/api$/, '')}${url}`;
  }

  // --- Listes dynamiques (missions, prérequis, compétences, avantages, langues) ---

  ajouterMission(): void {
    this.ajouterDansListe(this.offre.responsabilites, this.nouvelleMission);
    this.nouvelleMission = '';
  }

  retirerMission(index: number): void {
    this.offre.responsabilites?.splice(index, 1);
  }

  ajouterPrerequis(): void {
    this.ajouterDansListe(this.offre.prerequis, this.nouveauPrerequis);
    this.nouveauPrerequis = '';
  }

  retirerPrerequis(index: number): void {
    this.offre.prerequis?.splice(index, 1);
  }

  ajouterCompetenceObligatoire(): void {
    this.ajouterDansListe(this.offre.competencesObligatoires, this.nouvelleCompetenceObligatoire);
    this.nouvelleCompetenceObligatoire = '';
  }

  retirerCompetenceObligatoire(index: number): void {
    this.offre.competencesObligatoires?.splice(index, 1);
  }

  ajouterCompetenceSouhaitee(): void {
    this.ajouterDansListe(this.offre.competencesSouhaitees, this.nouvelleCompetenceSouhaitee);
    this.nouvelleCompetenceSouhaitee = '';
  }

  retirerCompetenceSouhaitee(index: number): void {
    this.offre.competencesSouhaitees?.splice(index, 1);
  }

  ajouterLangue(): void {
    if (!this.nouvelleLangue.trim()) {
      return;
    }

    const langue: LangueRequise = {
      langue: this.nouvelleLangue.trim(),
      niveauMin: this.nouveauNiveauLangue
    };

    this.offre.languesRequises = [...(this.offre.languesRequises ?? []), langue];
    this.nouvelleLangue = '';
  }

  retirerLangue(index: number): void {
    this.offre.languesRequises?.splice(index, 1);
  }

  ajouterAvantage(): void {
    this.ajouterDansListe(this.offre.avantages, this.nouvelAvantage);
    this.nouvelAvantage = '';
  }

  retirerAvantage(index: number): void {
    this.offre.avantages?.splice(index, 1);
  }

  toggleAvantageSuggere(avantage: string): void {
    if (!this.offre.avantages) {
      this.offre.avantages = [];
    }

    const index = this.offre.avantages.indexOf(avantage);
    if (index === -1) {
      this.offre.avantages.push(avantage);
    } else {
      this.offre.avantages.splice(index, 1);
    }
  }

  avantageActif(avantage: string): boolean {
    return !!this.offre.avantages?.includes(avantage);
  }

  private ajouterDansListe(liste: string[] | undefined, valeur: string): void {
    const texte = valeur.trim();
    if (!texte) {
      return;
    }

    if (!liste) {
      return;
    }

    liste.push(texte);
  }

  // --- Enregistrement ---

  enregistrerBrouillon(): void {
    this.offre.statut = 'BROUILLON';
    this.enregistrer();
  }

  publier(): void {
    this.offre.statut = 'ACTIVE';
    if (!this.offre.datePublication) {
      this.offre.datePublication = new Date().toISOString().slice(0, 10);
    }
    this.enregistrer();
  }

  enregistrer(): void {
    if (!this.formulaireValide()) {
      this.message = 'Veuillez renseigner au minimum le titre, le nom de l\'entreprise et le lieu.';
      return;
    }

    this.enregistrement = true;
    this.message = '';

    if (this.offre.entrepriseInfo?.nom) {
      this.offre.entreprise = this.offre.entrepriseInfo.nom;
    }

    if (
      this.modeModification &&
      this.idOffre !== null
    ) {
      this.modifier();
    } else {
      this.ajouter();
    }
  }

  private ajouter(): void {
    this.offreService
      .ajouter(this.offre)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/offres']);
        },
        error: erreur => {
          console.error(erreur);
          this.message = this.messageErreur(erreur, "Erreur lors de l'ajout de l'offre");
        }
      });
  }

  private modifier(): void {
    if (this.idOffre === null) {
      this.enregistrement = false;
      return;
    }

    this.offreService
      .modifier(this.idOffre, this.offre)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/offres']);
        },
        error: erreur => {
          console.error(erreur);
          this.message = this.messageErreur(erreur, 'Erreur lors de la modification');
        }
      });
  }

  private messageErreur(erreur: unknown, messageParDefaut: string): string {
    if (erreur instanceof HttpErrorResponse && erreur.status === 401) {
      return 'Votre session a expiré. Reconnectez-vous puis réessayez.';
    }

    return messageParDefaut;
  }

  private formulaireValide(): boolean {
    return Boolean(
      this.offre.titre.trim() &&
      (this.offre.entrepriseInfo?.nom ?? '').trim() &&
      this.offre.lieu.trim()
    );
  }

  formaterSalairePreview(): string {
    if (this.offre.salaireMin && this.offre.salaireMax) {
      return `${this.offre.salaireMin.toLocaleString('fr-FR')} - ${this.offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return 'Non défini';
  }
}
