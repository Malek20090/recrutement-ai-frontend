import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  DecisionHistorique,
  DecisionPayload,
  FileAttenteItem
} from '../../shared/models/manager-decision.model';

const DELAI_MS = 10000;

@Injectable({
  providedIn: 'root'
})
export class ManagerDecisionService {

  private readonly apiUrl = `${environment.apiBaseUrl}/manager/decisions`;

  constructor(private http: HttpClient) {}

  getFileAttente(): Observable<FileAttenteItem[]> {
    return this.http
      .get<FileAttenteItem[]>(`${this.apiUrl}/file-attente`)
      .pipe(timeout(DELAI_MS));
  }

  prendreDecision(candidatureId: number, payload: DecisionPayload): Observable<DecisionHistorique> {
    return this.http
      .post<DecisionHistorique>(`${this.apiUrl}/${candidatureId}`, payload)
      .pipe(timeout(DELAI_MS));
  }

  getHistorique(): Observable<DecisionHistorique[]> {
    return this.http
      .get<DecisionHistorique[]>(`${this.apiUrl}/historique`)
      .pipe(timeout(DELAI_MS));
  }
}
