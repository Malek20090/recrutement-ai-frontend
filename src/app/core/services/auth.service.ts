import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  Injectable,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  from,
  map,
  switchMap,
  tap,
  throwError,
  timeout
} from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  LoginResponse,
  RoleUtilisateur,
  Utilisateur
} from '../../shared/models/utilisateur.model';
import {
  QrAuthSession,
  QrAuthStatusResponse
} from '../models/qr-auth-session.model';
import {
  RegisterRequest,
  RegisterResponse
} from '../models/register-request.model';
import {
  WebAuthnCredentialResponse,
  WebAuthnPublicKeyCreationOptionsJson,
  WebAuthnRegisterOptions,
  WebAuthnVerificationResponse
} from '../models/webauthn.model';

type AuthApiResponse = LoginResponse | Utilisateur;

export const AUTH_STORAGE_KEY = 'recrutement-ia-auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly apiBaseUrl = `${environment.apiBaseUrl}/auth`;
  private readonly authUrl = `${this.apiBaseUrl}/login`;
  private readonly session = signal<LoginResponse | null>(this.loadSession());

  readonly utilisateur = computed(() => this.session()?.utilisateur ?? null);
  readonly role = computed(() => this.utilisateur()?.role ?? null);
  readonly estConnecte = computed(() => Boolean(this.utilisateur()));

  login(
    email: string,
    motDePasse: string
  ): Observable<LoginResponse> {
    return this.http
      .post<AuthApiResponse>(
        this.authUrl,
        {
          email,
          motDePasse
        }
      )
      .pipe(
        timeout(10000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
      );
  }

  register(request: RegisterRequest): Observable<RegisterResponse> {
    const payload = {
      prenom: request.prenom,
      nom: request.nom,
      email: request.email,
      telephone: request.telephone,
      motDePasse: request.motDePasse,
      confirmPassword: request.confirmationMotDePasse,
      role: request.role,
      acceptTerms: request.accepteConditions && request.accepteConfidentialite,
      captchaToken: request.captchaToken
    };

    return this.http
      .post<RegisterResponse>(`${this.apiBaseUrl}/register`, payload)
      .pipe(
        timeout(10000),
        tap(response => {
          if (response.utilisateur && response.token) {
            this.saveSession({
              utilisateur: this.normaliserUtilisateur(response.utilisateur),
              token: response.token
            });
          }
        })
      );
  }

  loginWithGoogle(): void {
    this.redirectToAuthProvider('google');
  }

  loginWithFacebook(): void {
    this.redirectToAuthProvider('facebook');
  }

  createQrSession(): Observable<QrAuthSession> {
    return this.http
      .post<QrAuthSession>(`${this.apiBaseUrl}/qr/session`, {})
      .pipe(timeout(10000));
  }

  getQrSessionStatus(sessionId: string): Observable<QrAuthStatusResponse> {
    return this.http
      .get<QrAuthStatusResponse>(
        `${this.apiBaseUrl}/qr/session/${encodeURIComponent(sessionId)}/status`
      )
      .pipe(timeout(10000));
  }

  registerWithPasskey(email: string): Observable<WebAuthnVerificationResponse> {
    const view = this.document.defaultView;

    if (!view?.PublicKeyCredential || !view.navigator.credentials) {
      return throwError(() => new Error('Biometrie non disponible sur cet appareil.'));
    }

    return this.http
      .post<WebAuthnRegisterOptions>(
        `${this.apiBaseUrl}/webauthn/register/options`,
        { email }
      )
      .pipe(
        timeout(10000),
        switchMap(options =>
          from(
            view.navigator.credentials.create({
              publicKey: this.toPublicKeyCreationOptions(options.publicKey)
            })
          ).pipe(
            switchMap(credential => {
              if (!credential) {
                return throwError(() => new Error('Creation Passkey annulee.'));
              }

              return this.http.post<WebAuthnVerificationResponse>(
                `${this.apiBaseUrl}/webauthn/register/verify`,
                this.serializeCredential(
                  credential as PublicKeyCredential,
                  options.sessionId
                )
              );
            })
          )
        )
      );
  }

  loginDemo(role: RoleUtilisateur): LoginResponse {
    const utilisateurs: Record<RoleUtilisateur, Utilisateur> = {
      ADMIN: {
        id: 1,
        prenom: 'Admin',
        nom: 'Plateforme',
        email: 'admin@recrutement-ai.com',
        role: 'ADMIN',
        actif: true
      },
      RECRUTEUR: {
        id: 2,
        prenom: 'Rahma',
        nom: 'Recruteur',
        email: 'recruteur@recrutement-ai.com',
        role: 'RECRUTEUR',
        actif: true
      },
      MANAGER: {
        id: 3,
        prenom: 'Sami',
        nom: 'Manager',
        email: 'manager@recrutement-ai.com',
        role: 'MANAGER',
        actif: true
      },
      CANDIDAT: {
        id: 4,
        prenom: 'Malek',
        nom: 'Candidat',
        email: 'candidat@recrutement-ai.com',
        role: 'CANDIDAT',
        actif: true
      }
    };

    const session = {
      utilisateur: utilisateurs[role],
      token: `demo-${role.toLocaleLowerCase('fr-FR')}`
    };

    this.saveSession(session);
    return session;
  }

  logout(): void {
    this.session.set(null);
    this.storage?.removeItem(AUTH_STORAGE_KEY);
    void this.router.navigate(['/login']);
  }

  mettreAJourUtilisateur(utilisateur: Utilisateur): void {
    const session = this.session();

    if (!session) {
      return;
    }

    this.saveSession({
      ...session,
      utilisateur: this.normaliserUtilisateur(utilisateur)
    });
  }

  routeParDefaut(role: RoleUtilisateur | null = this.role()): string {
    switch (role) {
      case 'ADMIN':
        return '/admin/dashboard';
      case 'RECRUTEUR':
        return '/recruteur/dashboard';
      case 'MANAGER':
        return '/manager/dashboard';
      case 'CANDIDAT':
        return '/candidat/dashboard';
      default:
        return '/login';
    }
  }

  roleAutorise(roles: RoleUtilisateur[]): boolean {
    const role = this.role();

    return Boolean(role && roles.includes(role));
  }

  private redirectToAuthProvider(provider: 'google' | 'facebook'): void {
    this.document.defaultView?.location.assign(
      `${this.apiBaseUrl}/oauth2/${provider}`
    );
  }

  private saveSession(session: LoginResponse): void {
    this.session.set(session);
    this.storage?.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  }

  private loadSession(): LoginResponse | null {
    const raw = this.storage?.getItem(AUTH_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as LoginResponse;

      return parsed?.utilisateur ? parsed : null;
    } catch {
      this.storage?.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
  }

  private normaliserResponse(response: AuthApiResponse): LoginResponse {
    if ('utilisateur' in response && response.utilisateur) {
      return {
        utilisateur: this.normaliserUtilisateur(response.utilisateur),
        token: response.token
      };
    }

    return {
      utilisateur: this.normaliserUtilisateur(response as Utilisateur)
    };
  }

  private normaliserUtilisateur(utilisateur: Utilisateur): Utilisateur {
    return {
      ...utilisateur,
      role: this.normaliserRole(utilisateur.role),
      actif: utilisateur.actif ?? true
    };
  }

  private normaliserRole(role?: string): RoleUtilisateur {
    const roleNormalise = (role ?? 'RECRUTEUR')
      .trim()
      .toLocaleUpperCase('fr-FR');

    if (
      roleNormalise === 'ADMIN' ||
      roleNormalise === 'RECRUTEUR' ||
      roleNormalise === 'MANAGER' ||
      roleNormalise === 'CANDIDAT'
    ) {
      return roleNormalise;
    }

    return 'RECRUTEUR';
  }

  private toPublicKeyCreationOptions(
    publicKey: WebAuthnPublicKeyCreationOptionsJson
  ): PublicKeyCredentialCreationOptions {
    return {
      ...publicKey,
      challenge: this.base64UrlToArrayBuffer(publicKey.challenge),
      user: {
        ...publicKey.user,
        id: this.base64UrlToArrayBuffer(publicKey.user.id)
      },
      excludeCredentials: publicKey.excludeCredentials?.map(credential => ({
        ...credential,
        id: this.base64UrlToArrayBuffer(credential.id)
      }))
    };
  }

  private serializeCredential(
    credential: PublicKeyCredential,
    sessionId: string
  ): WebAuthnCredentialResponse {
    const response = credential.response as AuthenticatorAttestationResponse;

    return {
      id: credential.id,
      rawId: this.arrayBufferToBase64Url(credential.rawId),
      type: credential.type,
      sessionId,
      response: {
        clientDataJSON: this.arrayBufferToBase64Url(response.clientDataJSON),
        attestationObject: this.arrayBufferToBase64Url(response.attestationObject),
        transports: response.getTransports?.()
      },
      clientExtensionResults: credential.getClientExtensionResults()
    };
  }

  private base64UrlToArrayBuffer(value: string): ArrayBuffer {
    const view = this.document.defaultView;
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const binary = view?.atob(padded) ?? '';
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes.buffer;
  }

  private arrayBufferToBase64Url(buffer: ArrayBuffer): string {
    const view = this.document.defaultView;
    const bytes = new Uint8Array(buffer);
    let binary = '';

    bytes.forEach(byte => {
      binary += String.fromCharCode(byte);
    });

    return (view?.btoa(binary) ?? '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }

  private get storage(): Storage | null {
    return this.document.defaultView?.localStorage ?? null;
  }
}
