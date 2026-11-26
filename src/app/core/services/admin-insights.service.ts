import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  ActivityTrendResponse,
  PeriodeActivite,
  PeriodeClassement,
  RecruiterRankingResponse,
  SecurityAnomaliesResponse,
  SmartAlertsResponse
} from '../../shared/models/admin-insights.model';

const DELAI_MS = 10000;

/**
 * Accès aux 3 endpoints "intelligents" ADMIN-only de la page
 * Admin > Recruteurs. Toutes les données proviennent de règles métier
 * déterministes calculées côté Spring Boot (voir AdminInsightsController) :
 * ce service se contente de les récupérer, sans aucun calcul local.
 */
@Injectable({
  providedIn: 'root'
})
export class AdminInsightsService {

  private readonly apiUrl = `${environment.apiBaseUrl}/admin`;

  constructor(private http: HttpClient) {}

  getSmartAlerts(): Observable<SmartAlertsResponse> {
    return this.http
      .get<SmartAlertsResponse>(`${this.apiUrl}/recruiters/smart-alerts`)
      .pipe(timeout(DELAI_MS));
  }

  getRanking(periode: PeriodeClassement): Observable<RecruiterRankingResponse> {
    return this.http
      .get<RecruiterRankingResponse>(`${this.apiUrl}/recruiters/ranking`, { params: { period: periode } })
      .pipe(timeout(DELAI_MS));
  }

  getAnomalies(): Observable<SecurityAnomaliesResponse> {
    return this.http
      .get<SecurityAnomaliesResponse>(`${this.apiUrl}/security/anomalies`)
      .pipe(timeout(DELAI_MS));
  }

  getActivityTrend(periode: PeriodeActivite): Observable<ActivityTrendResponse> {
    return this.http
      .get<ActivityTrendResponse>(`${this.apiUrl}/recruiters/activity-trend`, { params: { periode } })
      .pipe(timeout(DELAI_MS));
  }
}
