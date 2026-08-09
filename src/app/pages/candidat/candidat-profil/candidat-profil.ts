import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { CvProfilService } from '../../../core/services/cv-profil.service';
import {
  CvExperience,
  CvProfil,
  NiveauCompetence,
  NiveauLangue,
  TypeContrat,
  creerCvVide
} from '../../../shared/models/cv-profil.model';

interface StepDef {
  numero: number;
  label: string;
}

type FormatTexte = 'bold' | 'italic' | 'bullet' | 'numbered' | 'link';

const MOIS: Array<{ value: string; label: string }> = [
  { value: '01', label: 'Janvier' },
  { value: '02', label: 'Février' },
  { value: '03', label: 'Mars' },
  { value: '04', label: 'Avril' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Juin' },
  { value: '07', label: 'Juillet' },
  { value: '08', label: 'Août' },
  { value: '09', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' }
];

function genererAnnees(): string[] {
  const anneeCourante = new Date().getFullYear();
  const annees: string[] = [];

  for (let annee = anneeCourante; annee >= anneeCourante - 60; annee -= 1) {
    annees.push(annee.toString());
  }

  return annees;
}

const CONSEILS_PAR_ETAPE: Record<number, { titre: string; points: string[] }> = {
  1: {
    titre: "Un profil complet augmente vos chances d'être contacté par les recruteurs.",
    points: [
      'Ajoutez une photo professionnelle',
      'Remplissez toutes les sections',
      'Soignez la description de votre profil',
      'Mettez à jour régulièrement votre CV'
    ]
  },
  2: {
    titre: 'Une bonne description d\'expérience doit être :',
    points: [
      'Claire et concise',
      'Axée sur vos réalisations',
      'Quantifiée avec des résultats',
      'Pertinente pour le poste visé'
    ]
  },
  3: {
    titre: 'Pour une formation bien présentée :',
    points: [
      'Indiquez le diplôme exact obtenu',
      "Précisez l'établissement et la ville",
      "Mentionnez les années même approximatives"
    ]
  },
  4: {
    titre: 'Pour des compétences utiles aux recruteurs :',
    points: [
      "Restez honnête sur votre niveau",
      'Priorisez les compétences liées au poste visé',
      "N'hésitez pas à inclure des outils et méthodes"
    ]
  },
  5: {
    titre: 'Un bon projet met en valeur :',
    points: [
      'Le problème résolu, pas seulement la techno',
      'Un lien vers le code ou une démo',
      'Les technologies utilisées'
    ]
  },
  6: {
    titre: 'Pour vos langues :',
    points: [
      'Utilisez le cadre européen (A1 à C2) si possible',
      "N'exagérez pas votre niveau réel"
    ]
  },
  7: {
    titre: 'Avant de terminer :',
    points: [
      'Relisez chaque section',
      'Vérifiez vos coordonnées',
      'Assurez-vous que le CV reflète bien votre profil'
    ]
  }
};

@Component({
  selector: 'app-candidat-profil',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './candidat-profil.html',
  styleUrl: './candidat-profil.css'
})
export class CandidatProfil implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly cvProfilService = inject(CvProfilService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly steps: StepDef[] = [
    { numero: 1, label: 'Informations personnelles' },
    { numero: 2, label: 'Expériences' },
    { numero: 3, label: 'Formation' },
    { numero: 4, label: 'Compétences' },
    { numero: 5, label: 'Projets' },
    { numero: 6, label: 'Langues' },
    { numero: 7, label: 'Aperçu' }
  ];

  readonly niveauxCompetence: NiveauCompetence[] = ['Débutant', 'Intermédiaire', 'Avancé', 'Expert'];
  readonly niveauxLangue: NiveauLangue[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Natif'];
  readonly typesContrat: TypeContrat[] = ['CDI', 'CDD', 'Stage', 'Alternance', 'Freelance', 'Bénévolat'];
  readonly moisOptions = MOIS;
  readonly anneeOptions = genererAnnees();

  stepActif = 1;
  cv: CvProfil = creerCvVide();
  chargement = false;
  enregistrement = false;
  message: { text: string; type: 'success' | 'error' } | null = null;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;

    this.cvProfilService.getMonCv()
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: cv => {
          this.cv = { ...creerCvVide(), ...cv };
        },
        error: erreur => {
          console.error(erreur);
          this.message = { text: 'Impossible de charger votre CV.', type: 'error' };
        }
      });
  }

  get utilisateur() {
    return this.authService.utilisateur();
  }

  get initiales(): string {
    const utilisateur = this.utilisateur;

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toLocaleUpperCase('fr-FR')
      : 'CD';
  }

  get aProposLongueur(): number {
    return this.cv.aPropos?.length ?? 0;
  }

  get stepCourantLabel(): string {
    return this.steps.find(step => step.numero === this.stepActif)?.label ?? '';
  }

  get conseilsEtape(): { titre: string; points: string[] } {
    return CONSEILS_PAR_ETAPE[this.stepActif] ?? CONSEILS_PAR_ETAPE[1];
  }

  get premiereExperience(): CvExperience | null {
    return this.cv.experiences[0] ?? null;
  }

  descriptionLongueur(experience: CvExperience): number {
    return experience.description?.length ?? 0;
  }

  allerAuStep(numero: number): void {
    this.stepActif = numero;
  }

  stepSuivant(): void {
    this.enregistrerEtape(() => {
      if (this.stepActif < this.steps.length) {
        this.stepActif += 1;
      }
    });
  }

  stepPrecedent(): void {
    if (this.stepActif > 1) {
      this.stepActif -= 1;
    }
  }

  enregistrerEtape(surSucces?: () => void): void {
    this.enregistrement = true;
    this.message = null;

    this.cvProfilService.enregistrer(this.cv)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: cv => {
          this.cv = { ...creerCvVide(), ...cv };
          this.message = { text: 'Enregistré avec succès.', type: 'success' };
          surSucces?.();
        },
        error: erreur => {
          console.error(erreur);
          this.message = { text: "Erreur lors de l'enregistrement.", type: 'error' };
        }
      });
  }

  onPhotoSelectionnee(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichier = input.files?.[0];

    if (!fichier) {
      return;
    }

    if (fichier.size > 2 * 1024 * 1024) {
      this.message = { text: 'La photo ne doit pas dépasser 2 Mo.', type: 'error' };
      return;
    }

    const lecteur = new FileReader();

    lecteur.onload = () => {
      this.cv.photoDataUrl = lecteur.result as string;
      this.changeDetector.detectChanges();
    };
    lecteur.readAsDataURL(fichier);
  }

  ajouterExperience(): void {
    this.cv.experiences = [
      ...this.cv.experiences,
      {
        poste: '',
        entreprise: '',
        lieu: '',
        typeContrat: '',
        dateDebutMois: '',
        dateDebutAnnee: '',
        dateFinMois: '',
        dateFinAnnee: '',
        enCours: false,
        description: ''
      }
    ];
  }

  supprimerExperience(index: number): void {
    this.cv.experiences = this.cv.experiences.filter((_, i) => i !== index);
  }

  formaterTexte(
    textarea: HTMLTextAreaElement,
    experience: CvExperience,
    style: FormatTexte
  ): void {
    const debut = textarea.selectionStart;
    const fin = textarea.selectionEnd;
    const valeur = experience.description ?? '';
    const selection = valeur.slice(debut, fin);

    let remplacement = selection;

    switch (style) {
      case 'bold':
        remplacement = `**${selection || 'texte en gras'}**`;
        break;
      case 'italic':
        remplacement = `_${selection || 'texte en italique'}_`;
        break;
      case 'bullet':
        remplacement = (selection || 'élément de liste')
          .split('\n')
          .map(ligne => `- ${ligne}`)
          .join('\n');
        break;
      case 'numbered':
        remplacement = (selection || 'élément de liste')
          .split('\n')
          .map((ligne, index) => `${index + 1}. ${ligne}`)
          .join('\n');
        break;
      case 'link': {
        const url = window.prompt('Lien à insérer (https://...)', 'https://');

        if (!url) {
          return;
        }

        remplacement = `[${selection || 'lien'}](${url})`;
        break;
      }
    }

    experience.description = valeur.slice(0, debut) + remplacement + valeur.slice(fin);

    setTimeout(() => {
      textarea.focus();
      const position = debut + remplacement.length;
      textarea.setSelectionRange(position, position);
    });
  }

  ajouterFormation(): void {
    this.cv.formations = [
      ...this.cv.formations,
      { diplome: '', etablissement: '', lieu: '', anneeDebut: '', anneeFin: '' }
    ];
  }

  supprimerFormation(index: number): void {
    this.cv.formations = this.cv.formations.filter((_, i) => i !== index);
  }

  ajouterCompetence(): void {
    this.cv.competences = [
      ...this.cv.competences,
      { nom: '', niveau: 'Intermédiaire' }
    ];
  }

  supprimerCompetence(index: number): void {
    this.cv.competences = this.cv.competences.filter((_, i) => i !== index);
  }

  ajouterProjet(): void {
    this.cv.projets = [
      ...this.cv.projets,
      { titre: '', description: '', lien: '', technologies: '' }
    ];
  }

  supprimerProjet(index: number): void {
    this.cv.projets = this.cv.projets.filter((_, i) => i !== index);
  }

  ajouterLangue(): void {
    this.cv.langues = [
      ...this.cv.langues,
      { langue: '', niveau: 'B1' }
    ];
  }

  supprimerLangue(index: number): void {
    this.cv.langues = this.cv.langues.filter((_, i) => i !== index);
  }
}
