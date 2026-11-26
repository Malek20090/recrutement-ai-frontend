import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  map,
  Observable,
  timeout
} from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  LoginRequest,
  LoginResponse,
  RoleUtilisateur,
  Utilisateur
} from '../../shared/models/utilisateur.model';

type ApiUtilisateur = Partial<Utilisateur> & {
  role?: string;
  active?: boolean;
  enabled?: boolean;
  createdAt?: string | null;
  entrepriseId?: number | null;
};

@Injectable({
  providedIn: 'root'
})
export class UtilisateurService {

  private readonly apiUrl = `${environment.apiBaseUrl}/utilisateurs`;
  private readonly authUrl = `${environment.apiBaseUrl}/auth`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Utilisateur[]> {
    return this.http
      .get<ApiUtilisateur[]>(this.apiUrl)
      .pipe(
        timeout(10000),
        map(utilisateurs =>
          Array.isArray(utilisateurs)
            ? utilisateurs.map(utilisateur =>
                this.normaliserUtilisateur(utilisateur)
              )
            : []
        )
      );
  }

  ajouter(utilisateur: Utilisateur): Observable<Utilisateur> {
    return this.http
      .post<ApiUtilisateur>(this.apiUrl, utilisateur)
      .pipe(
        timeout(10000),
        map(response => this.normaliserUtilisateur(response))
      );
  }

  modifier(
    id: number,
    utilisateur: Utilisateur
  ): Observable<Utilisateur> {
    return this.http
      .put<ApiUtilisateur>(`${this.apiUrl}/${id}`, utilisateur)
      .pipe(
        timeout(10000),
        map(response => this.normaliserUtilisateur(response))
      );
  }

  changerActif(
    id: number,
    actif: boolean
  ): Observable<Utilisateur> {
    return this.http
      .patch<ApiUtilisateur>(
        `${this.apiUrl}/${id}/actif`,
        { actif }
      )
      .pipe(
        timeout(10000),
        map(response => this.normaliserUtilisateur(response))
      );
  }

  changerRole(
    id: number,
    role: RoleUtilisateur
  ): Observable<Utilisateur> {
    return this.http
      .patch<ApiUtilisateur>(
        `${this.apiUrl}/${id}/role`,
        { role }
      )
      .pipe(
        timeout(10000),
        map(response => this.normaliserUtilisateur(response))
      );
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(10000));
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.authUrl}/login`, credentials)
      .pipe(timeout(10000));
  }

  private normaliserUtilisateur(utilisateur: ApiUtilisateur): Utilisateur {
    return {
      id: utilisateur.id,
      nom: utilisateur.nom ?? '',
      prenom: utilisateur.prenom ?? '',
      email: utilisateur.email ?? '',
      role: this.normaliserRole(utilisateur.role),
      actif:
        utilisateur.actif ??
        utilisateur.active ??
        utilisateur.enabled ??
        true,
      dateCreation:
        utilisateur.dateCreation ??
        utilisateur.createdAt ??
        null,
      derniereActivite: utilisateur.derniereActivite ?? null,
      telephone: utilisateur.telephone,
      entrepriseId: utilisateur.entrepriseId ?? null
    };
  }

  private normaliserRole(role?: string): RoleUtilisateur {
    const roleNormalise = (role ?? 'RECRUTEUR')
      .trim()
      .toLocaleUpperCase('fr-FR');

    if (
      roleNormalise === 'ADMIN' ||
      roleNormalise === 'MANAGER' ||
      roleNormalise === 'RECRUTEUR' ||
      roleNormalise === 'CANDIDAT'
    ) {
      return roleNormalise;
    }

    return 'RECRUTEUR';
  }
}
