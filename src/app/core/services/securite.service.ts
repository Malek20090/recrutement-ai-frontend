import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';

const DELAI_MS = 10000;

/**
 * Admin > Paramètres > Sécurité — self-service.
 *
 * Périmètre volontairement restreint à ce que le backend expose réellement :
 * changement de mot de passe (avec vérification de l'ancien) et historique
 * de connexion. deuxFacteursDisponible / sessionsActivesDisponible valent
 * toujours false : aucune de ces fonctionnalités n'existe côté serveur, donc
 * rien n'est simulé côté front — voir SecuriteDtos.CompteSecuriteResponse.
 */
export interface CompteSecurite {
  derniereModificationMotDePasse: string | null;
  deuxFacteursDisponible: boolean;
  sessionsActivesDisponible: boolean;
}

export interface ChangerMotDePasseRequest {
  motDePasseActuel: string;
  nouveauMotDePasse: string;
}

export interface EvenementConnexion {
  date: string;
  succes: boolean;
  motifEchec: string | null;
  appareil: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class SecuriteService {

  private readonly apiUrl = `${environment.apiBaseUrl}/securite`;

  constructor(private http: HttpClient) {
  }

  getCompteSecurite(): Observable<CompteSecurite> {
    return this.http
      .get<CompteSecurite>(`${this.apiUrl}/compte`)
      .pipe(timeout(DELAI_MS));
  }

  changerMotDePasse(request: ChangerMotDePasseRequest): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/changer-mot-de-passe`, request)
      .pipe(timeout(DELAI_MS));
  }

  getActivite(): Observable<EvenementConnexion[]> {
    return this.http
      .get<EvenementConnexion[]>(`${this.apiUrl}/activite`)
      .pipe(timeout(DELAI_MS));
  }
}
