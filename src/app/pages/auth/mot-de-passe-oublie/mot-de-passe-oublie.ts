import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';

/**
 * Fonctionnalité ajoutée : mot de passe oublié. Ne révèle jamais si l'email
 * saisi correspond à un compte existant (le backend répond toujours 204) :
 * le message de succès est donc générique et identique dans tous les cas.
 */
@Component({
  selector: 'app-mot-de-passe-oublie',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './mot-de-passe-oublie.html',
  styleUrl: './mot-de-passe-oublie.css'
})
export class MotDePasseOublie {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  chargement = false;
  envoye = false;
  messageErreur: string | null = null;

  soumettre(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.chargement) {
      return;
    }

    this.chargement = true;
    this.messageErreur = null;

    this.authService.demanderReinitialisationMotDePasse(this.form.getRawValue().email.trim())
      .pipe(
        catchError(() => {
          // Erreur réseau/serveur uniquement : le backend ne renvoie jamais
          // d'erreur métier pour un email inconnu (voir PasswordResetService).
          this.messageErreur = "Impossible d'envoyer la demande pour le moment. Réessayez plus tard.";
          return of(null);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(resultat => {
        if (resultat === null && this.messageErreur) {
          return;
        }

        this.envoye = true;
      });
  }

  champInvalide(): boolean {
    const control = this.form.controls.email;

    return control.invalid && (control.dirty || control.touched);
  }
}
