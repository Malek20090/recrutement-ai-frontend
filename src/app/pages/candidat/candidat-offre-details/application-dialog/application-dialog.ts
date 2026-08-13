import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { CvProfilService } from '../../../../core/services/cv-profil.service';
import { CandidatureService } from '../../../../core/services/candidature.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CvProfil, creerCvVide } from '../../../../shared/models/cv-profil.model';
import { Candidature } from '../../../../shared/models/candidature.model';
import { Offre } from '../../../../shared/components/models/offre.model';

interface ChecklistItem {
  label: string;
  fait: boolean;
  avertissement?: boolean;
}

@Component({
  selector: 'app-application-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './application-dialog.html',
  styleUrl: './application-dialog.css'
})
export class ApplicationDialog implements OnChanges {
  private readonly cvProfilService = inject(CvProfilService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly authService = inject(AuthService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  @Input() open = false;
  @Input() offre!: Offre;

  @Output() closed = new EventEmitter<void>();
  @Output() envoyee = new EventEmitter<Candidature>();

  etape = 1;
  cv: CvProfil = creerCvVide();
  chargementCv = false;
  message = '';
  envoiEnCours = false;
  erreurEnvoi: string | null = null;
  succes = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      this.reinitialiser();
      this.chargerCv();
    }
  }

  private reinitialiser(): void {
    this.etape = 1;
    this.message = '';
    this.erreurEnvoi = null;
    this.succes = false;
  }

  private chargerCv(): void {
    this.chargementCv = true;

    this.cvProfilService.getMonCv()
      .pipe(
        finalize(() => {
          this.chargementCv = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: cv => {
          this.cv = { ...creerCvVide(), ...cv };
        },
        error: () => {
          this.cv = creerCvVide();
        }
      });
  }

  fermer(): void {
    this.closed.emit();
  }

  etapeSuivante(): void {
    if (this.etape < 4) {
      this.etape += 1;
    }
  }

  etapePrecedente(): void {
    if (this.etape > 1) {
      this.etape -= 1;
    }
  }

  get scoreCv(): number {
    const criteres = [
      Boolean(this.cv.titreProfessionnel),
      Boolean(this.cv.localisation),
      Boolean(this.cv.aPropos && this.cv.aPropos.length >= 50),
      this.cv.experiences.length > 0,
      this.cv.competences.length > 0,
      this.cv.formations.length > 0
    ];

    return Math.round((criteres.filter(Boolean).length / criteres.length) * 100);
  }

  get checklist(): ChecklistItem[] {
    const utilisateur = this.authService.utilisateur();

    return [
      {
        label: 'Informations personnelles complètes',
        fait: Boolean(utilisateur?.prenom && utilisateur?.nom && this.cv.localisation)
      },
      {
        label: 'CV disponible',
        fait: this.cv.experiences.length > 0 || this.cv.formations.length > 0
      },
      {
        label: 'Compétences renseignées',
        fait: this.cv.competences.length > 0 || this.cv.competencesHumaines.length > 0
      },
      {
        label: 'Résumé professionnel à améliorer',
        fait: Boolean(this.cv.aPropos && this.cv.aPropos.length >= 50),
        avertissement: true
      }
    ];
  }

  get checklistOk(): boolean {
    return this.checklist.filter(item => !item.avertissement).every(item => item.fait);
  }

  get utilisateurNom(): string {
    const utilisateur = this.authService.utilisateur();
    return utilisateur ? `${utilisateur.prenom} ${utilisateur.nom}`.trim() : 'Candidat';
  }

  envoyerCandidature(): void {
    if (this.envoiEnCours || !this.offre?.id) {
      return;
    }

    this.envoiEnCours = true;
    this.erreurEnvoi = null;

    const candidature: Candidature = {
      offreId: this.offre.id,
      offreTitre: this.offre.titre,
      candidatNom: this.utilisateurNom,
      candidatEmail: this.authService.utilisateur()?.email ?? '',
      statut: 'NOUVELLE',
      date: null,
      score: null,
      source: 'Candidature en ligne',
      message: this.message.trim() || null
    };

    this.candidatureService.ajouter(candidature)
      .pipe(
        finalize(() => {
          this.envoiEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: creee => {
          this.succes = true;
          this.envoyee.emit(creee);
        },
        error: erreur => {
          this.erreurEnvoi = erreur?.status === 409
            ? 'Vous avez déjà postulé à cette offre.'
            : "Une erreur est survenue lors de l'envoi de votre candidature. Réessayez.";
        }
      });
  }
}
