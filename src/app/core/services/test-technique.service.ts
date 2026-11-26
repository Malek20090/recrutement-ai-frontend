import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Badge,
  CategorieTest,
  CategorieTestInfo,
  ClassementEntry,
  DemarrerTestReponse,
  HistoriqueResultat,
  NiveauTest,
  ResultatTest,
  SoumettreTestPayload
} from '../../shared/models/test-technique.model';

const DELAI_MS = 10000;
const DELAI_CERTIFICAT_MS = 20000;

@Injectable({
  providedIn: 'root'
})
export class TestTechniqueService {

  private readonly apiUrl = `${environment.apiBaseUrl}/tests-techniques`;

  constructor(private http: HttpClient) {}

  getCategories(): Observable<CategorieTestInfo[]> {
    return this.http
      .get<CategorieTestInfo[]>(`${this.apiUrl}/categories`)
      .pipe(timeout(DELAI_MS));
  }

  demarrerTest(categorie: CategorieTest, niveau: NiveauTest): Observable<DemarrerTestReponse> {
    const params = new HttpParams().set('categorie', categorie).set('niveau', niveau);
    return this.http
      .post<DemarrerTestReponse>(`${this.apiUrl}/demarrer`, null, { params })
      .pipe(timeout(DELAI_MS));
  }

  soumettreTest(payload: SoumettreTestPayload): Observable<ResultatTest> {
    return this.http
      .post<ResultatTest>(`${this.apiUrl}/soumettre`, payload)
      .pipe(timeout(DELAI_MS));
  }

  getHistorique(): Observable<HistoriqueResultat[]> {
    return this.http
      .get<HistoriqueResultat[]>(`${this.apiUrl}/resultats`)
      .pipe(timeout(DELAI_MS));
  }

  getBadges(): Observable<Badge[]> {
    return this.http
      .get<Badge[]>(`${this.apiUrl}/badges`)
      .pipe(timeout(DELAI_MS));
  }

  getClassement(categorie: CategorieTest): Observable<ClassementEntry[]> {
    const params = new HttpParams().set('categorie', categorie);
    return this.http
      .get<ClassementEntry[]>(`${this.apiUrl}/classement`, { params })
      .pipe(timeout(DELAI_MS));
  }

  telechargerCertificat(categorie: CategorieTest): Observable<Blob> {
    const params = new HttpParams().set('categorie', categorie);
    return this.http
      .get(`${this.apiUrl}/certificat`, { params, responseType: 'blob' })
      .pipe(timeout(DELAI_CERTIFICAT_MS));
  }
}
