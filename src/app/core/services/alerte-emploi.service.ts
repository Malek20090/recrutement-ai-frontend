import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AlerteEmploi, AlerteEmploiPayload } from '../../shared/models/alerte-emploi.model';

const DELAI_MS = 10000;

/**
 * Fonctionnalité ajoutée (refonte page détail offre candidat) : persistance
 * des alertes emploi côté backend (GET/POST/DELETE /api/alertes-emploi).
 * Aucun envoi programmé n'existe encore côté backend — cette fonctionnalité
 * enregistre réellement la préférence du candidat, sans simuler un envoi.
 */
@Injectable({
  providedIn: 'root'
})
export class AlerteEmploiService {

  private readonly apiUrl = `${environment.apiBaseUrl}/alertes-emploi`;

  constructor(private http: HttpClient) {}

  getMesAlertes(): Observable<AlerteEmploi[]> {
    return this.http
      .get<AlerteEmploi[]>(this.apiUrl)
      .pipe(timeout(DELAI_MS));
  }

  creer(alerte: AlerteEmploiPayload): Observable<AlerteEmploi> {
    return this.http
      .post<AlerteEmploi>(this.apiUrl, alerte)
      .pipe(timeout(DELAI_MS));
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }
}
