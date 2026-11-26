import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, filter, interval, map, tap, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  Notification,
  NotificationPreferences,
  PageResultNotifications,
  RechercheNotifications
} from '../../shared/models/notification.model';

const DELAI_MS = 10000;

/** Fonctionnalité ajoutée (Phase 4 : temps réel) — intervalle de rafraîchissement des compteurs. */
const INTERVALLE_POLLING_MS = 30000;

/**
 * Centre de notifications (PHASE 1 : lecture, lu/non lu, compteurs).
 *
 * Les compteurs (unreadCount/todayCount/priorityCount/iaCount) sont exposés
 * en signaux pour que la navbar et la sidebar affichent le même chiffre réel
 * sans dupliquer les appels HTTP ni imposer un refresh de page : on les
 * rafraîchit après chaque action qui change l'état lu/non lu.
 *
 * PHASE 4 (temps réel) : en plus de ces rafraîchissements ponctuels, un
 * polling léger toutes les {@link INTERVALLE_POLLING_MS} tient les badges
 * (sidebar, navbar, page Notifications) à jour même si un événement est
 * généré côté serveur sans action de l'utilisateur (ex. une notification
 * créée par un autre recruteur/manager de la même entreprise). Suspendu
 * quand personne n'est connecté (AuthService.estConnecte) ou que l'onglet
 * est en arrière-plan (document.hidden), pour ne pas spammer l'API.
 */
@Injectable({
  providedIn: 'root'
})
export class NotificationService {

  private readonly apiUrl = `${environment.apiBaseUrl}/notifications`;

  readonly unreadCount = signal(0);
  readonly todayCount = signal(0);
  readonly priorityCount = signal(0);
  readonly iaCount = signal(0);

  constructor(
    private http: HttpClient,
    private readonly authService: AuthService
  ) {
    this.rafraichirCompteurs();

    interval(INTERVALLE_POLLING_MS)
      .pipe(filter(() => this.authService.estConnecte() && !document.hidden))
      .subscribe(() => this.rafraichirCompteurs());
  }

  rafraichirCompteurs(): void {
    this.getUnreadCount().subscribe({
      next: count => this.unreadCount.set(count),
      error: () => {}
    });
    this.getTodayCount().subscribe({
      next: count => this.todayCount.set(count),
      error: () => {}
    });
    this.getPriorityCount().subscribe({
      next: count => this.priorityCount.set(count),
      error: () => {}
    });
    this.getIaCount().subscribe({
      next: count => this.iaCount.set(count),
      error: () => {}
    });
  }

  rechercher(criteres: RechercheNotifications): Observable<PageResultNotifications> {
    let params = new HttpParams();

    if (criteres.search) {
      params = params.set('search', criteres.search);
    }
    if (criteres.type) {
      params = params.set('type', criteres.type);
    }
    if (criteres.priority) {
      params = params.set('priority', criteres.priority);
    }
    if (criteres.read !== undefined) {
      params = params.set('read', String(criteres.read));
    }
    if (criteres.tri) {
      params = params.set('tri', criteres.tri);
    }
    params = params.set('page', String(criteres.page ?? 0));
    params = params.set('size', String(criteres.size ?? 20));

    return this.http
      .get<PageResultNotifications>(this.apiUrl, { params })
      .pipe(timeout(DELAI_MS));
  }

  getUnreadCount(): Observable<number> {
    return this.http
      .get<{ count: number }>(`${this.apiUrl}/unread/count`)
      .pipe(timeout(DELAI_MS), map(reponse => reponse.count));
  }

  getTodayCount(): Observable<number> {
    return this.http
      .get<{ count: number }>(`${this.apiUrl}/today/count`)
      .pipe(timeout(DELAI_MS), map(reponse => reponse.count));
  }

  getPriorityCount(): Observable<number> {
    return this.http
      .get<{ count: number }>(`${this.apiUrl}/priority/count`)
      .pipe(timeout(DELAI_MS), map(reponse => reponse.count));
  }

  getIaCount(): Observable<number> {
    return this.http
      .get<{ count: number }>(`${this.apiUrl}/ia/count`)
      .pipe(timeout(DELAI_MS), map(reponse => reponse.count));
  }

  marquerLu(id: number): Observable<Notification> {
    return this.http
      .patch<Notification>(`${this.apiUrl}/${id}/read`, {})
      .pipe(timeout(DELAI_MS), tap(() => this.rafraichirCompteurs()));
  }

  marquerNonLu(id: number): Observable<Notification> {
    return this.http
      .patch<Notification>(`${this.apiUrl}/${id}/unread`, {})
      .pipe(timeout(DELAI_MS), tap(() => this.rafraichirCompteurs()));
  }

  marquerToutLu(): Observable<{ updated: number }> {
    return this.http
      .patch<{ updated: number }>(`${this.apiUrl}/read-all`, {})
      .pipe(timeout(DELAI_MS), tap(() => this.rafraichirCompteurs()));
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS), tap(() => this.rafraichirCompteurs()));
  }

  /**
   * Fonctionnalité ajoutée (Phase 4 : préférences) — quelles catégories de
   * notifications sont activées pour l'utilisateur connecté.
   */
  getPreferences(): Observable<NotificationPreferences> {
    return this.http
      .get<NotificationPreferences>(`${this.apiUrl}/preferences`)
      .pipe(timeout(DELAI_MS));
  }

  updatePreferences(preferences: NotificationPreferences): Observable<NotificationPreferences> {
    return this.http
      .put<NotificationPreferences>(`${this.apiUrl}/preferences`, preferences)
      .pipe(timeout(DELAI_MS));
  }
}
