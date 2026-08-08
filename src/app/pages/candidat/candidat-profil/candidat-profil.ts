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
import { UtilisateurService } from '../../../core/services/utilisateur.service';

interface ProfilFormulaire {
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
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
  private readonly utilisateurService = inject(UtilisateurService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  profil: ProfilFormulaire = {
    nom: '',
    prenom: '',
    email: '',
    telephone: ''
  };

  enregistrement = false;
  message: { text: string; type: 'success' | 'error' } | null = null;

  ngOnInit(): void {
    const utilisateur = this.authService.utilisateur();

    if (utilisateur) {
      this.profil = {
        nom: utilisateur.nom,
        prenom: utilisateur.prenom,
        email: utilisateur.email,
        telephone: utilisateur.telephone ?? ''
      };
    }
  }

  get initiales(): string {
    return `${this.profil.prenom[0] ?? ''}${this.profil.nom[0] ?? ''}`
      .toLocaleUpperCase('fr-FR') || 'CD';
  }

  enregistrer(): void {
    const utilisateur = this.authService.utilisateur();

    if (!utilisateur?.id) {
      this.message = {
        text: 'Impossible de mettre à jour le profil sans compte identifié.',
        type: 'error'
      };
      return;
    }

    if (!this.profil.nom.trim() || !this.profil.prenom.trim()) {
      this.message = {
        text: 'Le nom et le prénom sont obligatoires.',
        type: 'error'
      };
      return;
    }

    this.enregistrement = true;
    this.message = null;

    this.utilisateurService
      .modifier(utilisateur.id, {
        ...utilisateur,
        nom: this.profil.nom.trim(),
        prenom: this.profil.prenom.trim(),
        telephone: this.profil.telephone.trim()
      })
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: utilisateurMisAJour => {
          this.authService.mettreAJourUtilisateur(utilisateurMisAJour);
          this.message = {
            text: 'Profil mis à jour avec succès.',
            type: 'success'
          };
        },
        error: erreur => {
          console.error(erreur);
          this.message = {
            text: 'Erreur lors de la mise à jour du profil.',
            type: 'error'
          };
        }
      });
  }
}
