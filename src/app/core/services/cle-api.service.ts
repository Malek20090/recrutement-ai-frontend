import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';

const DELAI_MS = 10000;

/**
 * Admin > Paramètres > Intégrations > Clés API développeur.
 *
 * cleEnClair n'est présente qu'une seule fois, dans la réponse de
 * creerCle() : elle n'est jamais stockée côté serveur (seul son empreinte
 * SHA-256 l'est) et ne peut donc plus être récupérée après cet instant —
 * voir CleApiService.creerCle() côté backend.
 */
export interface CleApi {
  id: number;
  nom: string;
  prefixe: string;
  dateCreation: string;
  dateDerniereUtilisation: string | null;
  actif: boolean;
}

export interface CleApiCreee {
  cle: CleApi;
  cleEnClair: string;
}

@Injectable({
  providedIn: 'root'
})
export class CleApiService {

  private readonly apiUrl = `${environment.apiBaseUrl}/cles-api`;

  constructor(private http: HttpClient) {
  }

  lister(): Observable<CleApi[]> {
    return this.http
      .get<CleApi[]>(this.apiUrl)
      .pipe(timeout(DELAI_MS));
  }

  creer(nom: string): Observable<CleApiCreee> {
    return this.http
      .post<CleApiCreee>(this.apiUrl, { nom })
      .pipe(timeout(DELAI_MS));
  }

  revoquer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }
}
