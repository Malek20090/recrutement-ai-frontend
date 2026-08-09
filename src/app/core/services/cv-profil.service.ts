import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CvProfil } from '../../shared/models/cv-profil.model';

@Injectable({
  providedIn: 'root'
})
export class CvProfilService {

  private readonly apiUrl = `${environment.apiBaseUrl}/cv-profil`;

  constructor(private http: HttpClient) {}

  getMonCv(): Observable<CvProfil> {
    return this.http
      .get<CvProfil>(this.apiUrl)
      .pipe(timeout(10000));
  }

  enregistrer(cv: CvProfil): Observable<CvProfil> {
    return this.http
      .put<CvProfil>(this.apiUrl, cv)
      .pipe(timeout(10000));
  }
}
