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
  CvProfil,
  NiveauCompetence,
  NiveauLangue,
  creerCvVide
} from '../../../shared/models/cv-profil.model';

interface StepDef {
  numero: number;
  label: string;
}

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
      { poste: '', entreprise: '', lieu: '', dateDebut: '', dateFin: '', enCours: false, description: '' }
    ];
  }

  supprimerExperience(index: number): void {
    this.cv.experiences = this.cv.experiences.filter((_, i) => i !== index);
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
