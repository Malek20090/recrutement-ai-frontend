import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Signalement, SignalementPayload } from '../../shared/models/signalement.model';

const DELAI_MS = 10000;

@Injectable({
  providedIn: 'root'
})
export class SignalementService {

  private readonly apiUrl = `${environment.apiBaseUrl}/signalements`;

  constructor(private http: HttpClient) {}

  getMesSignalements(): Observable<Signalement[]> {
    return this.http
      .get<Signalement[]>(this.apiUrl)
      .pipe(timeout(DELAI_MS));
  }

  creer(signalement: SignalementPayload): Observable<Signalement> {
    return this.http
      .post<Signalement>(this.apiUrl, signalement)
      .pipe(timeout(DELAI_MS));
  }
}
