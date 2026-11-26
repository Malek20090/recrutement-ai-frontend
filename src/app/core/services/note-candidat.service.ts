import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  NoteCandidat,
  NoteCandidatRequest
} from '../../shared/models/note-candidat.model';

const DELAI_MS = 10000;

/**
 * Notes internes des recruteurs sur un candidat (onglet Notes de la fiche
 * détail) — GET/POST/PUT/DELETE /api/candidats/{candidatId}/notes.
 */
@Injectable({
  providedIn: 'root'
})
export class NoteCandidatService {

  private readonly apiUrl = `${environment.apiBaseUrl}/candidats`;

  constructor(private http: HttpClient) {}

  lister(candidatId: number): Observable<NoteCandidat[]> {
    return this.http
      .get<NoteCandidat[]>(`${this.apiUrl}/${candidatId}/notes`)
      .pipe(timeout(DELAI_MS));
  }

  ajouter(
    candidatId: number,
    note: NoteCandidatRequest
  ): Observable<NoteCandidat> {
    return this.http
      .post<NoteCandidat>(`${this.apiUrl}/${candidatId}/notes`, note)
      .pipe(timeout(DELAI_MS));
  }

  modifier(
    noteId: number,
    note: NoteCandidatRequest
  ): Observable<NoteCandidat> {
    return this.http
      .put<NoteCandidat>(`${this.apiUrl}/notes/${noteId}`, note)
      .pipe(timeout(DELAI_MS));
  }

  supprimer(noteId: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/notes/${noteId}`)
      .pipe(timeout(DELAI_MS));
  }
}
