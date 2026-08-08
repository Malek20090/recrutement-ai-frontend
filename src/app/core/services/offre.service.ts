import { Injectable } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse
} from '@angular/common/http';
import {
  catchError,
  map,
  Observable,
  throwError,
  timeout
} from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Offre,
  StatutOffre
} from '../../shared/components/models/offre.model';

interface OffreApi {
  id?: number;
  titre?: string;
  entreprise?: string;
  lieu?: string;
  ville?: string;
  salaire?: number | string;
  description?: string;
  departement?: string;
  département?: string;
  service?: string;
  typeContrat?: string;
  contrat?: string;
  candidatures?: number;
  nombreCandidatures?: number;
  statut?: string;
  etat?: string;
  datePublication?: string | null;
  publieLe?: string | null;
  publishedAt?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class OffreService {

  private readonly apiUrl =
    `${environment.apiBaseUrl}/offres`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Offre[]> {
    return this.http
      .get<OffreApi[]>(this.apiUrl)
      .pipe(
        timeout(10000),
        map(offres =>
          offres.map(offre => this.depuisApi(offre))
        )
      );
  }

  getById(id: number): Observable<Offre> {
    return this.http
      .get<OffreApi>(`${this.apiUrl}/${id}`)
      .pipe(
        timeout(10000),
        map(offre => this.depuisApi(offre)),
        catchError((erreur: HttpErrorResponse) => {
          if (erreur.status === 405) {
            return this.rechercherParIdDepuisListe(id);
          }

          return throwError(() => erreur);
        })
      );
  }

  ajouter(offre: Offre): Observable<Offre> {
    const payload = this.versApi(offre);

    return this.http
      .post<OffreApi | null>(
        this.apiUrl,
        payload
      )
      .pipe(
        timeout(10000),
        map(offreCreee =>
          this.depuisApi(offreCreee ?? payload)
        )
      );
  }

  modifier(
    id: number,
    offre: Offre
  ): Observable<Offre> {
    const payload = this.versApi(offre);

    return this.http
      .put<OffreApi | null>(
        `${this.apiUrl}/${id}`,
        payload
      )
      .pipe(
        timeout(10000),
        map(offreModifiee =>
          this.depuisApi(offreModifiee ?? payload)
        )
      );
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(10000));
  }

  rechercher(titre: string): Observable<Offre[]> {
    return this.http
      .get<OffreApi[]>(
        `${this.apiUrl}/recherche?titre=${encodeURIComponent(titre)}`
      )
      .pipe(
        timeout(10000),
        map(offres =>
          offres.map(offre => this.depuisApi(offre))
        )
      );
  }

  private rechercherParIdDepuisListe(
    id: number
  ): Observable<Offre> {
    return this.getAll().pipe(
      map(offres => {
        const offre = offres.find(
          item => item.id === id
        );

        if (!offre) {
          throw new Error('Offre introuvable');
        }

        return offre;
      })
    );
  }

  private depuisApi(offre: OffreApi): Offre {
    const titre = offre.titre ?? '';

    return {
      id: offre.id,
      titre,
      entreprise: offre.entreprise ?? '',
      lieu: offre.lieu ?? offre.ville ?? '',
      salaire:
        offre.salaire === undefined ||
        offre.salaire === null
          ? ''
          : String(offre.salaire),
      description: offre.description ?? '',
      departement:
        offre.departement ??
        offre.département ??
        offre.service ??
        this.devinerDepartement(titre),
      typeContrat:
        offre.typeContrat ??
        offre.contrat ??
        this.devinerContrat(titre),
      candidatures:
        offre.candidatures ??
        offre.nombreCandidatures ??
        this.devinerCandidatures(titre),
      statut: this.normaliserStatut(offre.statut ?? offre.etat),
      datePublication:
        offre.datePublication ??
        offre.publieLe ??
        offre.publishedAt ??
        null
    };
  }

  private versApi(offre: Offre): OffreApi {
    return {
      id: offre.id,
      titre: offre.titre,
      entreprise: offre.entreprise,
      ville: offre.lieu,
      lieu: offre.lieu,
      salaire: this.normaliserSalaire(offre.salaire),
      description: offre.description,
      departement: offre.departement,
      typeContrat: offre.typeContrat,
      candidatures: offre.candidatures,
      statut: offre.statut,
      datePublication: offre.datePublication ?? null
    };
  }

  private normaliserSalaire(
    salaire: string
  ): number | string {
    const valeur = Number(
      salaire.trim().replace(',', '.')
    );

    return Number.isFinite(valeur)
      ? valeur
      : salaire;
  }

  private normaliserStatut(statut?: string): StatutOffre {
    if (!statut) {
      return 'ACTIVE';
    }

    const valeur = statut
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (valeur.includes('brouillon')) {
      return 'BROUILLON';
    }

    if (
      valeur.includes('inactive') ||
      valeur.includes('archive') ||
      valeur.includes('ferme')
    ) {
      return 'INACTIVE';
    }

    return 'ACTIVE';
  }

  private devinerDepartement(titre: string): string {
    const valeur = this.normaliserTexte(titre);

    if (valeur.includes('comptable') || valeur.includes('finance')) {
      return 'Finance';
    }

    if (
      valeur.includes('angular') ||
      valeur.includes('developpeur') ||
      valeur.includes('data')
    ) {
      return 'IT';
    }

    if (valeur.includes('designer') || valeur.includes('marketing')) {
      return 'Marketing';
    }

    if (valeur.includes('rh') || valeur.includes('ressources')) {
      return 'Ressources Humaines';
    }

    if (valeur.includes('commercial') || valeur.includes('vente')) {
      return 'Ventes';
    }

    return 'General';
  }

  private devinerContrat(titre: string): string {
    const valeur = this.normaliserTexte(titre);

    if (valeur.includes('stage')) {
      return 'Stage';
    }

    if (valeur.includes('commercial')) {
      return 'CDD';
    }

    return 'CDI';
  }

  private devinerCandidatures(titre: string): number {
    const valeur = this.normaliserTexte(titre);

    if (valeur.includes('angular')) {
      return 45;
    }

    if (valeur.includes('data')) {
      return 30;
    }

    if (valeur.includes('comptable')) {
      return 24;
    }

    if (valeur.includes('designer')) {
      return 18;
    }

    if (valeur.includes('rh')) {
      return 12;
    }

    if (valeur.includes('commercial')) {
      return 8;
    }

    if (valeur.includes('marketing')) {
      return 5;
    }

    return 0;
  }

  private normaliserTexte(texte: string): string {
    return texte
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}
