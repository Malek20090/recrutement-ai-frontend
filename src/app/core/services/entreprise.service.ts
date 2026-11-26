import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Entreprise,
  EntrepriseDetail,
  EntrepriseOffre,
  EntrepriseStats,
  EntrepriseUpsert,
  PageResult,
  RechercheEntreprises,
  SecteurStat
} from '../../shared/models/entreprise.model';

const DELAI_MS = 10000;

@Injectable({
  providedIn: 'root'
})
export class EntrepriseService {

  private readonly apiUrl = `${environment.apiBaseUrl}/entreprises`;

  constructor(private http: HttpClient) {}

  rechercher(criteres: RechercheEntreprises): Observable<PageResult<Entreprise>> {
    let params = new HttpParams();

    if (criteres.search) {
      params = params.set('search', criteres.search);
    }
    if (criteres.secteur) {
      params = params.set('secteur', criteres.secteur);
    }
    if (criteres.taille) {
      params = params.set('taille', criteres.taille);
    }
    if (criteres.localisation) {
      params = params.set('localisation', criteres.localisation);
    }
    if (criteres.statut) {
      params = params.set('statut', criteres.statut);
    }
    if (criteres.tri) {
      params = params.set('tri', criteres.tri);
    }
    params = params.set('page', String(criteres.page ?? 0));
    params = params.set('size', String(criteres.size ?? 10));

    return this.http
      .get<PageResult<Entreprise>>(this.apiUrl, { params })
      .pipe(timeout(DELAI_MS));
  }

  getById(id: number): Observable<EntrepriseDetail> {
    return this.http
      .get<EntrepriseDetail>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }

  getOffres(id: number): Observable<EntrepriseOffre[]> {
    return this.http
      .get<EntrepriseOffre[]>(`${this.apiUrl}/${id}/offres`)
      .pipe(timeout(DELAI_MS));
  }

  getStats(): Observable<EntrepriseStats> {
    return this.http
      .get<EntrepriseStats>(`${this.apiUrl}/stats`)
      .pipe(timeout(DELAI_MS));
  }

  getSecteurs(): Observable<SecteurStat[]> {
    return this.http
      .get<SecteurStat[]>(`${this.apiUrl}/secteurs`)
      .pipe(timeout(DELAI_MS));
  }

  getSuivies(): Observable<Entreprise[]> {
    return this.http
      .get<Entreprise[]>(`${this.apiUrl}/suivies`)
      .pipe(timeout(DELAI_MS));
  }

  suivre(id: number): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/${id}/follow`, {})
      .pipe(timeout(DELAI_MS));
  }

  neplusSuivre(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}/follow`)
      .pipe(timeout(DELAI_MS));
  }

  getMonEntreprise(): Observable<EntrepriseDetail> {
    return this.http
      .get<EntrepriseDetail>(`${this.apiUrl}/mon-entreprise`)
      .pipe(timeout(DELAI_MS));
  }

  creerMonEntreprise(entreprise: EntrepriseUpsert): Observable<EntrepriseDetail> {
    return this.http
      .post<EntrepriseDetail>(`${this.apiUrl}/mon-entreprise`, entreprise)
      .pipe(timeout(DELAI_MS));
  }

  modifierMonEntreprise(entreprise: EntrepriseUpsert): Observable<EntrepriseDetail> {
    return this.http
      .put<EntrepriseDetail>(`${this.apiUrl}/mon-entreprise`, entreprise)
      .pipe(timeout(DELAI_MS));
  }

  creer(entreprise: EntrepriseUpsert): Observable<EntrepriseDetail> {
    return this.http
      .post<EntrepriseDetail>(this.apiUrl, entreprise)
      .pipe(timeout(DELAI_MS));
  }

  modifier(id: number, entreprise: EntrepriseUpsert): Observable<EntrepriseDetail> {
    return this.http
      .put<EntrepriseDetail>(`${this.apiUrl}/${id}`, entreprise)
      .pipe(timeout(DELAI_MS));
  }

  uploaderLogo(fichier: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', fichier);

    return this.http
      .post<{ url: string }>(`${this.apiUrl}/logo`, formData)
      .pipe(timeout(DELAI_MS));
  }

  resoudreLogoUrl(logoUrl: string | null | undefined): string | null {
    if (!logoUrl) {
      return null;
    }

    if (logoUrl.startsWith('http') || logoUrl.startsWith('data:')) {
      return logoUrl;
    }

    return `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUrl}`;
  }
}
