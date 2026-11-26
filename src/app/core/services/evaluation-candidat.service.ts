import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  EvaluationCandidat,
  EvaluationCandidatRequest
} from '../../shared/models/evaluation-candidat.model';

const DELAI_MS = 10000;

/**
 * Évaluations formelles d'un candidat par les recruteurs (onglet
 * Évaluations de la fiche détail) — GET/POST/DELETE
 * /api/candidats/{candidatId}/evaluations. Pas de modification (le backend
 * n'expose volontairement qu'ajout + suppression pour cette fonctionnalité).
 */
@Injectable({
  providedIn: 'root'
})
export class EvaluationCandidatService {

  private readonly apiUrl = `${environment.apiBaseUrl}/candidats`;

  constructor(private http: HttpClient) {}

  lister(candidatId: number): Observable<EvaluationCandidat[]> {
    return this.http
      .get<EvaluationCandidat[]>(`${this.apiUrl}/${candidatId}/evaluations`)
      .pipe(timeout(DELAI_MS));
  }

  ajouter(
    candidatId: number,
    evaluation: EvaluationCandidatRequest
  ): Observable<EvaluationCandidat> {
    return this.http
      .post<EvaluationCandidat>(
        `${this.apiUrl}/${candidatId}/evaluations`,
        evaluation
      )
      .pipe(timeout(DELAI_MS));
  }

  supprimer(evaluationId: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/evaluations/${evaluationId}`)
      .pipe(timeout(DELAI_MS));
  }
}
