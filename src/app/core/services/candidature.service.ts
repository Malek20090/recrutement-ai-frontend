import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  map,
  Observable,
  timeout
} from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Candidature,
  StatutCandidature
} from '../../shared/models/candidature.model';
import { Candidat } from '../../shared/models/candidat.model';
import { MatchResult, Offre } from '../../shared/components/models/offre.model';

type ApiCandidature = {
  id?: number;
  candidat?: Candidat;
  offre?: Offre;
  dateCandidature?: string | null;
  date?: string | null;
  statut?: string;
  score?: number | null;
  source?: string;
  message?: string | null;
};

@Injectable({
  providedIn: 'root'
})
export class CandidatureService {

  private readonly apiUrl =
    `${environment.apiBaseUrl}/candidatures`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Candidature[]> {
    return this.http
      .get<ApiCandidature[]>(this.apiUrl)
      .pipe(
        timeout(10000),
        map(candidatures =>
          Array.isArray(candidatures)
            ? candidatures.map(candidature =>
                this.depuisApi(candidature)
              )
            : []
        )
      );
  }

  getByOffre(offreId: number): Observable<Candidature[]> {
    return this.http
      .get<ApiCandidature[]>(`${this.apiUrl}/offre/${offreId}`)
      .pipe(
        timeout(10000),
        map(candidatures =>
          Array.isArray(candidatures)
            ? candidatures.map(candidature =>
                this.depuisApi(candidature)
              )
            : []
        )
      );
  }

  /**
   * Toutes les candidatures d'un candidat donné (onglet Candidatures de la
   * fiche détail recruteur) — réutilise GET /api/candidatures/candidat/{id},
   * déjà exposé côté backend pour l'espace candidat.
   */
  getByCandidat(candidatId: number): Observable<Candidature[]> {
    return this.http
      .get<ApiCandidature[]>(`${this.apiUrl}/candidat/${candidatId}`)
      .pipe(
        timeout(10000),
        map(candidatures =>
          Array.isArray(candidatures)
            ? candidatures.map(candidature =>
                this.depuisApi(candidature)
              )
            : []
        )
      );
  }

  /**
   * Correctif : "Mes candidatures" (espace candidat) — le candidat n'a pas
   * besoin de connaître son propre candidatId, contrairement à
   * getByCandidat (utilisé côté recruteur, fiche candidat). Appelle
   * GET /api/candidatures/moi, qui ne renvoie jamais que les candidatures
   * du compte connecté.
   */
  getMesCandidatures(): Observable<Candidature[]> {
    return this.http
      .get<ApiCandidature[]>(`${this.apiUrl}/moi`)
      .pipe(
        timeout(10000),
        map(candidatures =>
          Array.isArray(candidatures)
            ? candidatures.map(candidature =>
                this.depuisApi(candidature)
              )
            : []
        )
      );
  }

  ajouter(candidature: Candidature): Observable<Candidature> {
    return this.http
      .post<ApiCandidature>(
        this.apiUrl,
        this.versApi(candidature)
      )
      .pipe(
        timeout(10000),
        map(response => this.depuisApi(response))
      );
  }

  modifier(
    id: number,
    candidature: Candidature
  ): Observable<Candidature> {
    return this.http
      .put<ApiCandidature>(
        `${this.apiUrl}/${id}`,
        this.versApi(candidature)
      )
      .pipe(
        timeout(10000),
        map(response => this.depuisApi(response))
      );
  }

  modifierStatut(
    id: number,
    statut: StatutCandidature
  ): Observable<Candidature> {
    return this.http
      .patch<ApiCandidature>(
        `${this.apiUrl}/${id}/statut`,
        { statut }
      )
      .pipe(
        timeout(10000),
        map(response => this.depuisApi(response))
      );
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(10000));
  }

  /**
   * Score de compatibilité IA (calculé côté backend par MatchingService)
   * entre le candidat de cette candidature et l'offre correspondante.
   */
  getMatch(candidatureId: number): Observable<MatchResult> {
    return this.http
      .get<MatchResult>(`${this.apiUrl}/${candidatureId}/match`)
      .pipe(timeout(10000));
  }

  /**
   * Lettre d'offre PDF téléchargeable, disponible uniquement pour une
   * candidature au statut ACCEPTEE (voir CandidatureController côté
   * backend pour les vérifications d'accès et de statut).
   */
  telechargerLettreOffre(candidatureId: number): Observable<Blob> {
    return this.http
      .get(`${this.apiUrl}/${candidatureId}/lettre-offre`, { responseType: 'blob' })
      .pipe(timeout(15000));
  }

  private depuisApi(candidature: ApiCandidature): Candidature {
    const candidat = candidature.candidat;
    const offre = candidature.offre;

    return {
      id: typeof candidature.id === 'number'
        ? candidature.id
        : undefined,
      candidat,
      candidatId: candidat?.id,
      candidatNom:
        `${candidat?.prenom ?? ''} ${candidat?.nom ?? ''}`.trim() ||
        'Candidat sans nom',
      candidatEmail: candidat?.email ?? 'email non renseigné',
      avatarUrl: candidat?.avatarUrl,
      offre,
      offreId: offre?.id,
      offreTitre: offre?.titre ?? 'Offre non renseignée',
      statut: this.normaliserStatut(candidature.statut),
      date: candidature.dateCandidature ?? candidature.date ?? null,
      score: candidature.score ?? candidat?.scoreIa ?? null,
      source: candidature.source ?? candidat?.source ?? 'API candidatures',
      message: candidature.message ?? null
    };
  }

  private versApi(candidature: Candidature): ApiCandidature {
    return {
      id: typeof candidature.id === 'number'
        ? candidature.id
        : undefined,
      candidat: candidature.candidatId
        ? { id: candidature.candidatId } as Candidat
        : candidature.candidat,
      offre: candidature.offreId
        ? { id: candidature.offreId } as Offre
        : candidature.offre,
      dateCandidature: candidature.date,
      statut: candidature.statut,
      score: candidature.score,
      source: candidature.source,
      message: candidature.message ?? null
    };
  }

  private normaliserStatut(statut?: string): StatutCandidature {
    const statutNormalise = (statut ?? 'NOUVELLE')
      .trim()
      .toLocaleUpperCase('fr-FR');

    if (
      statutNormalise === 'PRESELECTIONNEE' ||
      statutNormalise === 'ENTRETIEN' ||
      statutNormalise === 'ACCEPTEE' ||
      statutNormalise === 'REFUSEE'
    ) {
      return statutNormalise;
    }

    return 'NOUVELLE';
  }
}
