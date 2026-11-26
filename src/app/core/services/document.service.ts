import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CategorieDocument, DocumentCandidat } from '../../shared/models/document-candidat.model';

const DELAI_LISTE_MS = 10000;
const DELAI_UPLOAD_MS = 30000;

@Injectable({
  providedIn: 'root'
})
export class DocumentService {

  private readonly apiUrl = `${environment.apiBaseUrl}/documents`;

  constructor(private http: HttpClient) {}

  getMesDocuments(): Observable<DocumentCandidat[]> {
    return this.http
      .get<DocumentCandidat[]>(this.apiUrl)
      .pipe(timeout(DELAI_LISTE_MS));
  }

  uploader(fichier: File, categorie: CategorieDocument): Observable<DocumentCandidat> {
    const formData = new FormData();
    formData.append('file', fichier);
    formData.append('categorie', categorie);

    return this.http
      .post<DocumentCandidat>(this.apiUrl, formData)
      .pipe(timeout(DELAI_UPLOAD_MS));
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_LISTE_MS));
  }

  resoudreUrl(url: string): string {
    return `${environment.apiBaseUrl.replace(/\/api$/, '')}${url}`;
  }
}
