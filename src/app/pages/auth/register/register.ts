import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import {
  Router,
  RouterLink
} from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import {
  PublicRegisterRole,
  RegisterRequest
} from '../../../core/models/register-request.model';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { Recaptcha } from '../../../shared/components/recaptcha/recaptcha';
import {
  AppTheme,
  ThemeId
} from '../../../shared/models/theme.model';
import { RoleUtilisateur } from '../../../shared/models/utilisateur.model';

type PasswordStrength = 'weak' | 'medium' | 'strong';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    Recaptcha
  ],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

  readonly registerForm = this.formBuilder.nonNullable.group(
    {
      prenom: [
        '',
        [
          Validators.required,
          Validators.minLength(2)
        ]
      ],
      nom: [
        '',
        [
          Validators.required,
          Validators.minLength(2)
        ]
      ],
      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],
      telephone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\+?[0-9 .()\-]{8,20}$/)
        ]
      ],
      motDePasse: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(this.passwordPattern)
        ]
      ],
      confirmationMotDePasse: ['', Validators.required],
      role: ['', Validators.required],
      accepteConditions: [false, Validators.requiredTrue],
      accepteConfidentialite: [false, Validators.requiredTrue]
    },
    {
      validators: this.passwordsMatchValidator()
    }
  );

  readonly roles: Array<{ value: PublicRegisterRole; label: string }> = [
    {
      value: 'CANDIDAT',
      label: 'Candidat'
    },
    {
      value: 'RECRUTEUR',
      label: 'Recruteur'
    },
    {
      value: 'MANAGER',
      label: 'Manager'
    }
  ];

  readonly themes = this.themeService.getThemes();
  readonly currentTheme = this.themeService.currentTheme;

  chargement = false;
  submitted = false;
  afficherMotDePasse = false;
  afficherConfirmation = false;
  captchaValide = false;
  captchaToken: string | null = null;
  messageErreur: string | null = null;
  messageSucces: string | null = null;
  passkeySupported = false;
  passkeyLoading = false;
  passkeyMessage: string | null = null;

  ngOnInit(): void {
    this.passkeySupported = typeof window !== 'undefined' &&
      Boolean(window.PublicKeyCredential && navigator.credentials);
  }

  soumettre(): void {
    this.submitted = true;
    this.messageErreur = null;
    this.messageSucces = null;

    if (this.registerForm.invalid || !this.captchaValide) {
      this.registerForm.markAllAsTouched();
      this.messageErreur = this.captchaValide
        ? 'Veuillez corriger les champs du formulaire.'
        : 'Veuillez valider le CAPTCHA.';
      return;
    }

    if (this.chargement) {
      return;
    }

    const formValue = this.registerForm.getRawValue();
    const request: RegisterRequest = {
      prenom: formValue.prenom.trim(),
      nom: formValue.nom.trim(),
      email: formValue.email.trim(),
      telephone: formValue.telephone.trim(),
      motDePasse: formValue.motDePasse,
      confirmationMotDePasse: formValue.confirmationMotDePasse,
      role: formValue.role as PublicRegisterRole,
      accepteConditions: formValue.accepteConditions,
      accepteConfidentialite: formValue.accepteConfidentialite,
      captchaToken: this.captchaToken ?? ''
    };

    this.chargement = true;

    this.authService.register(request)
      .pipe(finalize(() => {
        this.chargement = false;
        this.changeDetector.detectChanges();
      }))
      .subscribe({
        next: response => {
          this.messageSucces = response.message ?? 'Votre compte a ete cree avec succes.';

          if (response.redirectUrl) {
            setTimeout(() => void this.router.navigateByUrl(response.redirectUrl ?? '/login'), 700);
            return;
          }

          if (response.emailVerificationRequired || !response.utilisateur) {
            setTimeout(() => void this.router.navigateByUrl('/login'), 1100);
            return;
          }

          setTimeout(
            () => void this.router.navigateByUrl(
              this.authService.routeParDefaut(response.utilisateur?.role ?? null)
            ),
            700
          );
        },
        error: error => {
          this.messageErreur = this.messageDepuisErreur(error);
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
   * "Face ID" cree le compte exactement comme "Creer mon compte" (memes
   * validations : mot de passe, CAPTCHA, conditions), puis enregistre en
   * plus une Passkey pour ce compte tout juste cree. Le mot de passe reste
   * ainsi toujours utilisable comme methode de connexion de secours, et la
   * Passkey s'ajoute comme methode de connexion alternative (Face ID,
   * empreinte, cle de securite...) depuis la page de connexion.
   */
  registerWithPasskey(): void {
    this.passkeyMessage = null;
    this.submitted = true;
    this.messageErreur = null;
    this.messageSucces = null;

    if (!this.passkeySupported || this.passkeyLoading || this.chargement) {
      return;
    }

    if (this.registerForm.invalid || !this.captchaValide) {
      this.registerForm.markAllAsTouched();
      this.passkeyMessage = this.captchaValide
        ? 'Corrigez les champs du formulaire avant de creer une Passkey.'
        : 'Validez le CAPTCHA avant de creer une Passkey.';
      return;
    }

    const formValue = this.registerForm.getRawValue();
    const request: RegisterRequest = {
      prenom: formValue.prenom.trim(),
      nom: formValue.nom.trim(),
      email: formValue.email.trim(),
      telephone: formValue.telephone.trim(),
      motDePasse: formValue.motDePasse,
      confirmationMotDePasse: formValue.confirmationMotDePasse,
      role: formValue.role as PublicRegisterRole,
      accepteConditions: formValue.accepteConditions,
      accepteConfidentialite: formValue.accepteConfidentialite,
      captchaToken: this.captchaToken ?? ''
    };

    this.passkeyLoading = true;
    this.chargement = true;

    this.authService.register(request)
      .pipe(
        switchMap(() => this.authService.registerWithPasskey(request.email)),
        finalize(() => {
          this.passkeyLoading = false;
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.messageSucces =
            'Compte cree et Passkey enregistree : vous pouvez desormais vous connecter avec Face ID.';
          setTimeout(
            () => void this.router.navigateByUrl(
              this.authService.routeParDefaut(request.role as unknown as RoleUtilisateur)
            ),
            900
          );
        },
        error: error => {
          this.messageErreur = this.messageDepuisErreur(error);
          this.passkeyMessage =
            "Votre compte a ete cree, mais l'enregistrement de la Passkey a echoue. " +
            'Vous pouvez vous connecter avec votre mot de passe et reessayer plus tard.';
        }
      });
  }

  /**
   * Appele par le composant <app-recaptcha> une fois la verification
   * validee (vrai reCAPTCHA si une cle est configuree, sinon case a
   * cocher de secours en mode developpement).
   */
  onCaptchaVerified(token: string): void {
    this.captchaValide = true;
    this.captchaToken = token;
    this.messageErreur = null;
  }

  onCaptchaExpired(): void {
    this.captchaValide = false;
    this.captchaToken = null;
  }

  onCaptchaErrored(): void {
    this.captchaValide = false;
    this.captchaToken = null;
    this.messageErreur = 'La verification reCAPTCHA a rencontre un probleme. Veuillez reessayer.';
  }

  basculerMotDePasse(champ: 'motDePasse' | 'confirmationMotDePasse'): void {
    if (champ === 'motDePasse') {
      this.afficherMotDePasse = !this.afficherMotDePasse;
      return;
    }

    this.afficherConfirmation = !this.afficherConfirmation;
  }

  champInvalide(champ: string): boolean {
    const control = this.registerForm.get(champ);

    return Boolean(
      control &&
      control.invalid &&
      (control.dirty || control.touched || this.submitted)
    );
  }

  confirmationInvalide(): boolean {
    const control = this.registerForm.controls.confirmationMotDePasse;

    return Boolean(
      (control.invalid || this.registerForm.hasError('passwordMismatch')) &&
      (control.dirty || control.touched || this.submitted)
    );
  }

  erreurChamp(champ: string): string {
    const control = this.registerForm.get(champ);

    if (!control) {
      return '';
    }

    if (control.hasError('required')) {
      return this.messageObligatoire(champ);
    }

    if (control.hasError('email')) {
      return 'Veuillez saisir une adresse email valide.';
    }

    if (control.hasError('minlength')) {
      return champ === 'motDePasse'
        ? 'Le mot de passe doit contenir au moins 8 caracteres.'
        : 'Ce champ doit contenir au moins 2 caracteres.';
    }

    if (control.hasError('pattern')) {
      if (champ === 'telephone') {
        return 'Veuillez saisir un numero de telephone valide.';
      }

      return 'Le mot de passe doit contenir une majuscule, une minuscule, un chiffre et un caractere special.';
    }

    if (control.hasError('requiredTrue')) {
      return champ === 'accepteConditions'
        ? 'Veuillez accepter les conditions d utilisation.'
        : 'Veuillez accepter la politique de confidentialite.';
    }

    return '';
  }

  erreurConfirmation(): string {
    if (this.registerForm.hasError('passwordMismatch')) {
      return 'Les mots de passe ne correspondent pas.';
    }

    return 'Veuillez confirmer le mot de passe.';
  }

  get criteresMotDePasse(): Array<{ label: string; valid: boolean }> {
    const value = this.registerForm.controls.motDePasse.value;

    return [
      {
        label: '8 caracteres minimum',
        valid: value.length >= 8
      },
      {
        label: 'une majuscule',
        valid: /[A-Z]/.test(value)
      },
      {
        label: 'un chiffre',
        valid: /\d/.test(value)
      },
      {
        label: 'un caractere special',
        valid: /[^A-Za-z0-9]/.test(value)
      }
    ];
  }

  get forceMotDePasse(): PasswordStrength {
    const value = this.registerForm.controls.motDePasse.value;
    const score = [
      value.length >= 8,
      /[A-Z]/.test(value),
      /[a-z]/.test(value),
      /\d/.test(value),
      /[^A-Za-z0-9]/.test(value)
    ].filter(Boolean).length;

    if (score >= 5) {
      return 'strong';
    }

    if (score >= 3) {
      return 'medium';
    }

    return 'weak';
  }

  get libelleForceMotDePasse(): string {
    switch (this.forceMotDePasse) {
      case 'strong':
        return 'Fort';
      case 'medium':
        return 'Moyen';
      default:
        return 'Faible';
    }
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

  private passwordsMatchValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const password = control.get('motDePasse')?.value;
      const confirmation = control.get('confirmationMotDePasse')?.value;

      return password && confirmation && password !== confirmation
        ? { passwordMismatch: true }
        : null;
    };
  }

  private messageObligatoire(champ: string): string {
    const messages: Record<string, string> = {
      prenom: 'Le prenom est obligatoire.',
      nom: 'Le nom est obligatoire.',
      email: 'L email est obligatoire.',
      telephone: 'Le telephone est obligatoire.',
      motDePasse: 'Le mot de passe est obligatoire.',
      confirmationMotDePasse: 'Veuillez confirmer le mot de passe.',
      role: 'Veuillez choisir un role.'
    };

    return messages[champ] ?? 'Ce champ est obligatoire.';
  }

  private messageDepuisErreur(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') {
        return error.error.message;
      }

      switch (error.status) {
        case 400:
          return 'La demande est invalide. Verifiez les informations saisies.';
        case 409:
          return 'Cet email est deja utilise.';
        case 429:
          return 'Trop de tentatives. Reessayez dans quelques instants.';
        case 500:
          return 'Erreur serveur. Reessayez plus tard.';
        case 0:
          return 'API indisponible. Demarrez le backend Spring Boot.';
        default:
          return 'Inscription impossible pour le moment.';
      }
    }

    return 'Inscription impossible pour le moment.';
  }
}
