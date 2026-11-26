import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  PublicEntreprise,
  PublicOffre
} from '../../shared/models/public-carrieres.model';

/**
 * Fonctionnalité ajoutée : page publique "Carrières" (sans authentification,
 * voir SecurityConfig côté backend, GET /api/public/** permitAll).
 */
@Injectable({
  providedIn: 'root'
})
export class PublicCarrieresService {

  private readonly apiUrl = `${environment.apiBaseUrl}/public/entreprises`;

  constructor(private http: HttpClient) {}

  getEntreprise(entrepriseId: number): Observable<PublicEntreprise> {
    return this.http
      .get<PublicEntreprise>(`${this.apiUrl}/${entrepriseId}`)
      .pipe(timeout(10000));
  }

  getOffres(entrepriseId: number): Observable<PublicOffre[]> {
    return this.http
      .get<PublicOffre[]>(`${this.apiUrl}/${entrepriseId}/offres`)
      .pipe(timeout(10000));
  }
}
