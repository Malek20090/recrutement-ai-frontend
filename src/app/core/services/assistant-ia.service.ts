import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AssistantOffreResponse, ChatTurnAssistant } from '../../shared/models/assistant-ia.model';

const DELAI_IA_MS = 45000;

@Injectable({
  providedIn: 'root'
})
export class AssistantIaService {

  private readonly apiUrl = `${environment.apiBaseUrl}/assistant`;

  constructor(private http: HttpClient) {}

  poserQuestion(
    offreId: number,
    question: string,
    historique: ChatTurnAssistant[] = []
  ): Observable<AssistantOffreResponse> {
    return this.http
      .post<AssistantOffreResponse>(`${this.apiUrl}/offres/${offreId}`, { question, historique })
      .pipe(timeout(DELAI_IA_MS));
  }
}
