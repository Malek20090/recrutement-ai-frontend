import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Entretien,
  EntretienStats,
  EntretienUpsert,
  PageResultEntretiens,
  RechercheEntretiens,
  StatutEntretien
} from '../../shared/models/entretien.model';

const DELAI_MS = 10000;

@Injectable({
  providedIn: 'root'
})
export class EntretienService {

  private readonly apiUrl = `${environment.apiBaseUrl}/entretiens`;

  constructor(private http: HttpClient) {}

  rechercher(criteres: RechercheEntretiens): Observable<PageResultEntretiens> {
    let params = new HttpParams();

    if (criteres.search) {
      params = params.set('search', criteres.search);
    }
    if (criteres.statut) {
      params = params.set('statut', criteres.statut);
    }
    if (criteres.type) {
      params = params.set('type', criteres.type);
    }
    if (criteres.date) {
      params = params.set('date', criteres.date);
    }
    if (criteres.tri) {
      params = params.set('tri', criteres.tri);
    }
    params = params.set('page', String(criteres.page ?? 0));
    params = params.set('size', String(criteres.size ?? 10));

    return this.http
      .get<PageResultEntretiens>(this.apiUrl, { params })
      .pipe(timeout(DELAI_MS));
  }

  getById(id: number): Observable<Entretien> {
    return this.http
      .get<Entretien>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }

  /**
   * Tous les entretiens d'un candidat donné (onglet Entretiens de la fiche
   * détail recruteur), triés du plus récent au plus ancien côté backend.
   */
  getByCandidat(candidatId: number): Observable<Entretien[]> {
    return this.http
      .get<Entretien[]>(`${this.apiUrl}/candidat/${candidatId}`)
      .pipe(timeout(DELAI_MS));
  }

  getStats(): Observable<EntretienStats> {
    return this.http
      .get<EntretienStats>(`${this.apiUrl}/stats`)
      .pipe(timeout(DELAI_MS));
  }

  creer(entretien: EntretienUpsert): Observable<Entretien> {
    return this.http
      .post<Entretien>(this.apiUrl, entretien)
      .pipe(timeout(DELAI_MS));
  }

  modifier(id: number, entretien: EntretienUpsert): Observable<Entretien> {
    return this.http
      .put<Entretien>(`${this.apiUrl}/${id}`, entretien)
      .pipe(timeout(DELAI_MS));
  }

  modifierStatut(id: number, statut: StatutEntretien): Observable<Entretien> {
    return this.http
      .patch<Entretien>(`${this.apiUrl}/${id}/statut`, { statut })
      .pipe(timeout(DELAI_MS));
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }
}
