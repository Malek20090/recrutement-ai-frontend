import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';

/**
 * Fonctionnalité ajoutée : mot de passe oublié, deuxième étape. Le jeton
 * vient du lien envoyé par email (?token=...) — voir PasswordResetService
 * côté backend, qui le valide (usage unique, expiration 30 min).
 */
@Component({
  selector: 'app-reinitialiser-mot-de-passe',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reinitialiser-mot-de-passe.html',
  styleUrl: './reinitialiser-mot-de-passe.css'
})
export class ReinitialiserMotDePasse implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  readonly form = this.formBuilder.nonNullable.group(
    {
      nouveauMotDePasse: ['', [Validators.required, Validators.pattern(this.passwordPattern)]],
      confirmationMotDePasse: ['', Validators.required]
    },
    { validators: this.passwordsMatchValidator() }
  );

  token: string | null = null;
  tokenAbsent = false;
  chargement = false;
  reussi = false;
  afficherMotDePasse = false;
  messageErreur: string | null = null;

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token');
    this.tokenAbsent = !this.token;
  }

  soumettre(): void {
    if (this.form.invalid || !this.token) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.chargement) {
      return;
    }

    this.chargement = true;
    this.messageErreur = null;

    const { nouveauMotDePasse, confirmationMotDePasse } = this.form.getRawValue();

    this.authService.reinitialiserMotDePasse(this.token, nouveauMotDePasse, confirmationMotDePasse)
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.reussi = true;
          setTimeout(() => void this.router.navigateByUrl('/login'), 2200);
        },
        error: (erreur: unknown) => {
          this.messageErreur = this.messageDepuisErreur(erreur);
        }
      });
  }

  basculerMotDePasse(): void {
    this.afficherMotDePasse = !this.afficherMotDePasse;
  }

  champInvalide(champ: 'nouveauMotDePasse' | 'confirmationMotDePasse'): boolean {
    const control = this.form.controls[champ];

    return control.invalid && (control.dirty || control.touched);
  }

  confirmationInvalide(): boolean {
    const control = this.form.controls.confirmationMotDePasse;

    return (control.invalid || this.form.hasError('passwordMismatch')) && (control.dirty || control.touched);
  }

  private passwordsMatchValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const motDePasse = control.get('nouveauMotDePasse')?.value;
      const confirmation = control.get('confirmationMotDePasse')?.value;

      return motDePasse && confirmation && motDePasse !== confirmation
        ? { passwordMismatch: true }
        : null;
    };
  }

  private messageDepuisErreur(erreur: unknown): string {
    if (erreur instanceof HttpErrorResponse) {
      if (typeof erreur.error?.message === 'string') {
        return erreur.error.message;
      }

      if (erreur.status === 0) {
        return 'API indisponible. Démarrez le backend.';
      }
    }

    return 'Ce lien de réinitialisation est invalide ou a expiré. Refaites une demande.';
  }
}
