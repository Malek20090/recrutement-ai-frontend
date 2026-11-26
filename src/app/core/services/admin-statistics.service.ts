import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { StatistiquesDashboard } from '../../shared/models/admin-statistics.model';

const DELAI_MS = 15000;

/**
 * Accès à l'unique endpoint ADMIN-only du tableau de bord Statistiques
 * globales. Toutes les données proviennent de StatisticsService côté
 * Spring Boot : ce service se contente de les récupérer avec la plage de
 * dates sélectionnée, sans aucun calcul local.
 */
@Injectable({
  providedIn: 'root'
})
export class AdminStatisticsService {

  private readonly apiUrl = `${environment.apiBaseUrl}/admin/statistics`;

  constructor(private http: HttpClient) {}

  getDashboard(from: string, to: string): Observable<StatistiquesDashboard> {
    return this.http
      .get<StatistiquesDashboard>(`${this.apiUrl}/dashboard`, { params: { from, to } })
      .pipe(timeout(DELAI_MS));
  }
}
