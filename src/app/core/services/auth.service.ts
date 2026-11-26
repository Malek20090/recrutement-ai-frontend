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
import { PreferencesService } from './preferences.service';
import {
  LoginResponse,
  RoleUtilisateur,
  Utilisateur
} from '../../shared/models/utilisateur.model';
import { QrAuthSession } from '../models/qr-auth-session.model';
import {
  RegisterRequest,
  RegisterResponse
} from '../models/register-request.model';
import {
  WebAuthnAuthenticationCredentialJson,
  WebAuthnAuthenticationOptions,
  WebAuthnPublicKeyCreationOptionsJson,
  WebAuthnPublicKeyRequestOptionsJson,
  WebAuthnRegistrationCredentialJson,
  WebAuthnRegistrationOptions,
  WebAuthnVerifyRequest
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
  private readonly preferencesService = inject(PreferencesService);
  private readonly apiBaseUrl = `${environment.apiBaseUrl}/auth`;
  private readonly authUrl = `${this.apiBaseUrl}/login`;
  private readonly session = signal<LoginResponse | null>(this.loadSession());

  readonly utilisateur = computed(() => this.session()?.utilisateur ?? null);
  readonly role = computed(() => this.utilisateur()?.role ?? null);
  readonly estConnecte = computed(() => Boolean(this.utilisateur()));

  login(
    email: string,
    motDePasse: string,
    captchaToken?: string | null
  ): Observable<LoginResponse> {
    return this.http
      .post<AuthApiResponse>(
        this.authUrl,
        {
          email,
          motDePasse,
          captchaToken: captchaToken ?? ''
        }
      )
      .pipe(
        timeout(10000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
      );
  }

  refresh(): Observable<LoginResponse> {
    const refreshToken = this.session()?.refreshToken;

    if (!refreshToken) {
      return throwError(() => new Error('Aucun refresh token disponible.'));
    }

    return this.http
      .post<AuthApiResponse>(`${this.apiBaseUrl}/refresh`, { refreshToken })
      .pipe(
        timeout(10000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
      );
  }

  get accessToken(): string | null {
    return this.session()?.token ?? null;
  }

  /**
   * Fonctionnalité ajoutée : mot de passe oublié. Répond toujours 204 côté
   * backend, qu'un compte corresponde à l'email ou non — on ne montre donc
   * jamais d'erreur "email inconnu" côté frontend non plus.
   */
  demanderReinitialisationMotDePasse(email: string): Observable<void> {
    return this.http
      .post<void>(`${this.apiBaseUrl}/mot-de-passe-oublie`, { email })
      .pipe(timeout(10000));
  }

  reinitialiserMotDePasse(
    token: string,
    nouveauMotDePasse: string,
    confirmationMotDePasse: string
  ): Observable<void> {
    return this.http
      .post<void>(`${this.apiBaseUrl}/reinitialiser-mot-de-passe`, {
        token,
        nouveauMotDePasse,
        confirmationMotDePasse
      })
      .pipe(timeout(10000));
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

  /**
   * Echange le code opaque recu sur /oauth/callback?code=... (redirection
   * effectuee par le backend apres une connexion Google/Facebook reussie)
   * contre une vraie session, exactement comme un login classique.
   */
  exchangeOAuthCode(code: string): Observable<LoginResponse> {
    return this.http
      .post<AuthApiResponse>(`${this.apiBaseUrl}/oauth/exchange`, { code })
      .pipe(
        timeout(10000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
      );
  }

  createQrSession(): Observable<QrAuthSession> {
    return this.http
      .post<QrAuthSession>(`${this.apiBaseUrl}/qr/sessions`, {})
      .pipe(timeout(10000));
  }

  getQrSessionStatus(sessionId: string): Observable<QrAuthSession> {
    return this.http
      .get<QrAuthSession>(
        `${this.apiBaseUrl}/qr/sessions/${encodeURIComponent(sessionId)}`
      )
      .pipe(timeout(10000));
  }

  /**
   * Appelee depuis l'appareil deja connecte qui scanne le QR Code
   * (page /qr-auth) pour approuver la connexion demandee par l'appareil
   * qui affiche le QR Code.
   */
  approveQrSession(
    sessionId: string,
    token: string
  ): Observable<QrAuthSession> {
    return this.http
      .post<QrAuthSession>(
        `${this.apiBaseUrl}/qr/sessions/${encodeURIComponent(sessionId)}/approve`,
        { token }
      )
      .pipe(timeout(10000));
  }

  /**
   * Appelee depuis l'appareil qui affiche le QR Code une fois que celui-ci a
   * ete approuve : echange le token contre une vraie session (identique a un
   * login classique).
   */
  exchangeQrSession(
    sessionId: string,
    token: string
  ): Observable<LoginResponse> {
    return this.http
      .post<AuthApiResponse>(
        `${this.apiBaseUrl}/qr/sessions/${encodeURIComponent(sessionId)}/exchange`,
        { token }
      )
      .pipe(
        timeout(10000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
      );
  }

  rejectQrSession(sessionId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.apiBaseUrl}/qr/sessions/${encodeURIComponent(sessionId)}`)
      .pipe(timeout(10000));
  }

  /**
   * Enregistre une Passkey (Face ID / empreinte / cle de securite) pour le
   * compte qui vient d'etre cree (appele juste apres un register() reussi,
   * le mot de passe reste donc toujours utilisable comme methode de
   * connexion de secours).
   */
  registerWithPasskey(email: string): Observable<void> {
    const view = this.document.defaultView;

    if (!view?.PublicKeyCredential || !view.navigator.credentials) {
      return throwError(() => new Error('Biometrie non disponible sur cet appareil.'));
    }

    const origin = view.location.origin;

    return this.http
      .post<WebAuthnRegistrationOptions>(
        `${this.apiBaseUrl}/webauthn/register/options`,
        { email, origin }
      )
      .pipe(
        timeout(15000),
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

              const payload: WebAuthnVerifyRequest<WebAuthnRegistrationCredentialJson> = {
                challenge: options.publicKey.challenge,
                origin,
                credential: this.serializeRegistrationCredential(credential as PublicKeyCredential)
              };

              return this.http
                .post<void>(`${this.apiBaseUrl}/webauthn/register/verify`, payload)
                .pipe(timeout(15000));
            })
          )
        )
      );
  }

  /**
   * Connexion via Passkey (Face ID / empreinte / cle de securite), a la
   * place du mot de passe. Necessite qu'au moins une Passkey ait deja ete
   * enregistree pour ce compte via registerWithPasskey().
   */
  loginWithPasskey(email: string): Observable<LoginResponse> {
    const view = this.document.defaultView;

    if (!view?.PublicKeyCredential || !view.navigator.credentials) {
      return throwError(() => new Error('Biometrie non disponible sur cet appareil.'));
    }

    const origin = view.location.origin;

    return this.http
      .post<WebAuthnAuthenticationOptions>(
        `${this.apiBaseUrl}/webauthn/authenticate/options`,
        { email, origin }
      )
      .pipe(
        timeout(15000),
        switchMap(options =>
          from(
            view.navigator.credentials.get({
              publicKey: this.toPublicKeyRequestOptions(options.publicKey)
            })
          ).pipe(
            switchMap(credential => {
              if (!credential) {
                return throwError(() => new Error('Connexion Passkey annulee.'));
              }

              const payload: WebAuthnVerifyRequest<WebAuthnAuthenticationCredentialJson> = {
                challenge: options.publicKey.challenge,
                origin,
                credential: this.serializeAuthenticationCredential(credential as PublicKeyCredential)
              };

              return this.http.post<AuthApiResponse>(
                `${this.apiBaseUrl}/webauthn/authenticate/verify`,
                payload
              );
            })
          )
        ),
        timeout(15000),
        map(response => this.normaliserResponse(response)),
        tap(response => this.saveSession(response))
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
        // Page d'accueil par défaut (Admin > Paramètres > Préférences) :
        // n'affecte que le rôle ADMIN, seul rôle disposant de ce réglage.
        return this.preferencesService.routePourPageParDefaut();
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

  /**
   * Construit l'URL de demarrage du flux OAuth2 cote serveur (Spring
   * Security). Attention : ce chemin est expose a la racine du serveur
   * (`/oauth2/authorization/{registrationId}`), PAS sous le prefixe `/api`
   * utilise par le reste de l'API REST.
   */
  private redirectToAuthProvider(provider: 'google' | 'facebook'): void {
    const serverRoot = this.resolveServerRoot();

    this.document.defaultView?.location.assign(
      `${serverRoot}/oauth2/authorization/${provider}`
    );
  }

  /**
   * Determine l'origine (protocole + hote + port) du backend a partir de
   * environment.apiBaseUrl, qu'il s'agisse d'une URL absolue (dev :
   * "http://localhost:8081/api") ou d'un chemin relatif (prod : "/api",
   * suppose servi depuis la meme origine que le frontend via un reverse
   * proxy).
   */
  private resolveServerRoot(): string {
    const origin = this.document.defaultView?.location.origin;

    if (!origin) {
      return '';
    }

    try {
      return new URL(environment.apiBaseUrl, origin).origin;
    } catch {
      return origin;
    }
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
        token: response.token,
        refreshToken: response.refreshToken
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

  private toPublicKeyRequestOptions(
    publicKey: WebAuthnPublicKeyRequestOptionsJson
  ): PublicKeyCredentialRequestOptions {
    return {
      ...publicKey,
      challenge: this.base64UrlToArrayBuffer(publicKey.challenge),
      allowCredentials: publicKey.allowCredentials?.map(credential => ({
        ...credential,
        id: this.base64UrlToArrayBuffer(credential.id)
      }))
    };
  }

  private serializeRegistrationCredential(
    credential: PublicKeyCredential
  ): WebAuthnRegistrationCredentialJson {
    const response = credential.response as AuthenticatorAttestationResponse;

    return {
      id: credential.id,
      rawId: this.arrayBufferToBase64Url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: this.arrayBufferToBase64Url(response.clientDataJSON),
        attestationObject: this.arrayBufferToBase64Url(response.attestationObject),
        transports: response.getTransports?.()
      },
      clientExtensionResults: credential.getClientExtensionResults()
    };
  }

  private serializeAuthenticationCredential(
    credential: PublicKeyCredential
  ): WebAuthnAuthenticationCredentialJson {
    const response = credential.response as AuthenticatorAssertionResponse;

    return {
      id: credential.id,
      rawId: this.arrayBufferToBase64Url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: this.arrayBufferToBase64Url(response.clientDataJSON),
        authenticatorData: this.arrayBufferToBase64Url(response.authenticatorData),
        signature: this.arrayBufferToBase64Url(response.signature),
        userHandle: response.userHandle
          ? this.arrayBufferToBase64Url(response.userHandle)
          : null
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
