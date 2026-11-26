import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import {
  catchError,
  finalize,
  of
} from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { Recaptcha } from '../../../shared/components/recaptcha/recaptcha';
import {
  AppTheme,
  ThemeId
} from '../../../shared/models/theme.model';
import { RoleUtilisateur } from '../../../shared/models/utilisateur.model';

interface DemoAccess {
  role: RoleUtilisateur;
  label: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    Recaptcha
  ],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly loginForm = this.formBuilder.nonNullable.group({
    email: [
      'admin@recrutement-ai.com',
      [
        Validators.required,
        Validators.email
      ]
    ],
    motDePasse: [
      'admin123',
      [
        Validators.required,
        Validators.minLength(4)
      ]
    ],
    rememberMe: [true]
  });

  chargement = false;
  message: string | null = null;
  afficherMotDePasse = false;

  captchaValide = false;
  captchaToken: string | null = null;

  passkeySupported = false;
  passkeyLoading = false;
  passkeyMessage: string | null = null;

  readonly themes = this.themeService.getThemes();
  readonly currentTheme = this.themeService.currentTheme;

  readonly demoAccess: DemoAccess[] = [
    { role: 'ADMIN', label: 'Admin' },
    { role: 'RECRUTEUR', label: 'Recruteur' },
    { role: 'CANDIDAT', label: 'Candidat' },
    { role: 'MANAGER', label: 'Manager' }
  ];

  ngOnInit(): void {
    this.passkeySupported = typeof window !== 'undefined' &&
      Boolean(window.PublicKeyCredential && navigator.credentials);
  }

  connecter(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.message = 'Vérifie ton email et ton mot de passe.';
      return;
    }

    if (!this.captchaValide) {
      this.message = 'Veuillez valider le CAPTCHA.';
      return;
    }

    const credentials = this.loginForm.getRawValue();

    this.chargement = true;
    this.message = null;

    this.authService.login(credentials.email, credentials.motDePasse, this.captchaToken)
      .pipe(
        catchError(erreur => {
          console.warn('Connexion backend impossible', erreur);
          this.message =
            "Connexion impossible. Verifie que l'API backend est demarree et que les identifiants sont corrects.";
          return of(null);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(session => {
        if (!session) {
          return;
        }

        const retour = this.route.snapshot.queryParamMap.get('retour');
        const destination =
          retour && retour !== '/login'
            ? retour
            : this.authService.routeParDefaut(session.utilisateur.role);

        void this.router.navigateByUrl(destination);
      });
  }

  /**
   * Connexion via Face ID / empreinte / cle de securite (Passkey), a la
   * place du mot de passe. Necessite qu'une Passkey ait ete enregistree au
   * prealable pour cet email (bouton "Face ID" sur la page d'inscription).
   */
  connecterAvecPasskey(): void {
    this.passkeyMessage = null;

    if (!this.passkeySupported || this.passkeyLoading) {
      return;
    }

    const emailControl = this.loginForm.controls.email;

    if (emailControl.invalid) {
      emailControl.markAsTouched();
      this.passkeyMessage = 'Saisissez votre email avant de continuer avec Face ID.';
      return;
    }

    this.passkeyLoading = true;
    this.message = null;

    this.authService.loginWithPasskey(emailControl.value.trim())
      .pipe(finalize(() => {
        this.passkeyLoading = false;
        this.changeDetector.detectChanges();
      }))
      .subscribe({
        next: session => {
          const retour = this.route.snapshot.queryParamMap.get('retour');
          const destination =
            retour && retour !== '/login'
              ? retour
              : this.authService.routeParDefaut(session.utilisateur.role);

          void this.router.navigateByUrl(destination);
        },
        error: () => {
          this.passkeyMessage =
            'Connexion Face ID impossible : aucune Passkey enregistree pour cet email, ou verification refusee.';
        }
      });
  }

  continuerGoogle(): void {
    this.authService.loginWithGoogle();
  }

  continuerFacebook(): void {
    this.authService.loginWithFacebook();
  }

  /**
   * Appele par le composant <app-recaptcha> une fois la verification
   * validee (vrai reCAPTCHA si une cle est configuree, sinon case a
   * cocher de secours en mode developpement).
   */
  onCaptchaVerified(token: string): void {
    this.captchaValide = true;
    this.captchaToken = token;
    this.message = null;
  }

  onCaptchaExpired(): void {
    this.captchaValide = false;
    this.captchaToken = null;
  }

  onCaptchaErrored(): void {
    this.captchaValide = false;
    this.captchaToken = null;
    this.message = 'La verification reCAPTCHA a rencontre un probleme. Veuillez reessayer.';
  }

  connecterDemo(role: RoleUtilisateur): void {
    const session = this.authService.loginDemo(role);

    void this.router.navigateByUrl(
      this.authService.routeParDefaut(session.utilisateur.role)
    );
  }

  basculerMotDePasse(): void {
    this.afficherMotDePasse = !this.afficherMotDePasse;
  }

  champInvalide(champ: 'email' | 'motDePasse'): boolean {
    const control = this.loginForm.controls[champ];

    return control.invalid && (control.dirty || control.touched);
  }

  choisirTheme(themeId: ThemeId): void {
    this.themeService.setTheme(themeId);
  }

  themeActif(theme: AppTheme): boolean {
    return this.currentTheme().id === theme.id;
  }

  paletteTheme(theme: AppTheme): Record<string, string> {
    return {
      '--swatch-primary': theme.colors.primary,
      '--swatch-secondary': theme.colors.secondary,
      '--swatch-surface': theme.colors.cardBg,
      '--swatch-border': theme.colors.borderColor
    };
  }

  identifierTheme(
    _index: number,
    theme: AppTheme
  ): ThemeId {
    return theme.id;
  }
}

