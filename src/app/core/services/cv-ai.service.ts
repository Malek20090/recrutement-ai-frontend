import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  ChatTurn,
  CvAiAnalyzeResponse,
  CvAiBulletsResponse,
  CvAiRewriteResponse,
  CvAiSummaryResponse
} from '../../shared/models/cv-ai.model';

const DELAI_IA_MS = 45000;

@Injectable({
  providedIn: 'root'
})
export class CvAiService {

  private readonly apiUrl = `${environment.apiBaseUrl}/cv/ai`;

  constructor(private http: HttpClient) {}

  analyser(texte: string, historique: ChatTurn[] = []): Observable<CvAiAnalyzeResponse> {
    return this.http
      .post<CvAiAnalyzeResponse>(`${this.apiUrl}/analyze`, { text: texte, history: historique })
      .pipe(timeout(DELAI_IA_MS));
  }

  ameliorerTexte(texte: string, contexte?: string): Observable<CvAiRewriteResponse> {
    return this.http
      .post<CvAiRewriteResponse>(`${this.apiUrl}/rewrite`, { text: texte, context: contexte ?? null })
      .pipe(timeout(DELAI_IA_MS));
  }

  genererRealisations(poste: string, entreprise: string, description: string): Observable<CvAiBulletsResponse> {
    return this.http
      .post<CvAiBulletsResponse>(`${this.apiUrl}/bullets`, { poste, entreprise, description })
      .pipe(timeout(DELAI_IA_MS));
  }

  genererResume(): Observable<CvAiSummaryResponse> {
    return this.http
      .post<CvAiSummaryResponse>(`${this.apiUrl}/summary`, {})
      .pipe(timeout(DELAI_IA_MS));
  }
}
