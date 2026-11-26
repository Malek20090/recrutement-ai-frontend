import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CandidatDashboard } from '../../shared/models/candidat-statistiques.model';

const DELAI_MS = 15000;

/**
 * Accès à l'unique endpoint du tableau de bord candidat (Statistiques /
 * Tableaux de bord) — un seul appel réseau, tout le calcul est fait côté
 * Spring Boot par CandidatStatistiquesService.
 */
@Injectable({
  providedIn: 'root'
})
export class CandidatStatistiquesService {

  private readonly apiUrl = `${environment.apiBaseUrl}/candidat/statistiques`;

  constructor(private http: HttpClient) {}

  getDashboard(): Observable<CandidatDashboard> {
    return this.http
      .get<CandidatDashboard>(`${this.apiUrl}/dashboard`)
      .pipe(timeout(DELAI_MS));
  }
}
