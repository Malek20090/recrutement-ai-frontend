import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  map,
  Observable,
  timeout
} from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  Candidat,
  StatutCandidat
} from '../../shared/models/candidat.model';

export interface CandidatFilters {
  texte: string;
  statut: StatutCandidat | '';
  poste: string;
  source: string;
}

export interface CandidatPage {
  items: Candidat[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

/**
 * Statut de DISPONIBILITÉ du candidat (fiche détail recruteur), distinct du
 * StatutCandidat (avancement d'une candidature précise) déjà utilisé par
 * candidat-list. Introduit pour /recruteur/candidats/:id — ne remplace ni
 * ne réutilise StatutCandidat afin de ne rien casser côté liste.
 */
export type StatutDisponibilite =
  | 'DISPONIBLE'
  | 'EN_PROCESSUS'
  | 'INDISPONIBLE'
  | 'ARCHIVE';

export interface CandidatCompetenceDetail {
  nom: string;
  niveau: number | null;
}

export interface CandidatExperienceDetail {
  poste: string;
  entreprise: string;
  lieu: string;
  typeContrat: string;
  dateDebutMois: string;
  dateDebutAnnee: string;
  dateFinMois: string;
  dateFinAnnee: string;
  enCours: boolean;
  description: string;
}

export interface CandidatFormationDetail {
  diplome: string;
  etablissement: string;
  domaine: string;
  niveau: string;
  dateDebutMois: string;
  dateDebutAnnee: string;
  dateFinMois: string;
  dateFinAnnee: string;
  enCours: boolean;
  description: string;
}

/**
 * Fiche candidat agrégée renvoyée par GET /api/candidats/{id}/detail
 * (entité Candidat + CV structuré éventuel + compteurs réels). Un champ
 * sans donnée réelle est null — ne jamais l'inventer côté template.
 */
export interface CandidatDetail {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  statut: StatutDisponibilite | null;
  source: string | null;
  localisation: string | null;
  titreProfessionnel: string | null;
  dateInscription: string | null;
  competences: CandidatCompetenceDetail[];
  experiences: CandidatExperienceDetail[];
  formations: CandidatFormationDetail[];
  nombreCandidatures: number;
  nombreEntretiens: number;
}

export interface HistoriqueEvenement {
  date: string;
  action: string;
  details: string | null;
}

type ApiCandidat = Partial<Omit<Candidat, 'statut'>> & {
  poste?: string;
  score?: number;
  statut?: string;
  date?: string;
  dateCreation?: string;
  createdAt?: string;
};

@Injectable({
  providedIn: 'root'
})
export class CandidatService {

  private readonly apiUrl =
    `${environment.apiBaseUrl}/candidats`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Candidat[]> {
    return this.http
      .get<ApiCandidat[]>(this.apiUrl)
      .pipe(
        timeout(10000),
        map(candidats =>
          Array.isArray(candidats)
            ? candidats.map(candidat => this.normaliserCandidat(candidat))
            : []
        )
      );
  }

  getById(id: number): Observable<Candidat> {
    return this.http
      .get<ApiCandidat>(`${this.apiUrl}/${id}`)
      .pipe(
        timeout(10000),
        map(candidat => this.normaliserCandidat(candidat))
      );
  }

  ajouter(candidat: Candidat): Observable<Candidat> {
    return this.http
      .post<Candidat>(this.apiUrl, candidat)
      .pipe(timeout(10000));
  }

  modifier(
    id: number,
    candidat: Candidat
  ): Observable<Candidat> {
    return this.http
      .put<Candidat>(`${this.apiUrl}/${id}`, candidat)
      .pipe(timeout(10000));
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(10000));
  }

  rechercher(texte: string): Observable<Candidat[]> {
    return this.http
      .get<Candidat[]>(
        `${this.apiUrl}/recherche?nom=${encodeURIComponent(texte)}`
      )
      .pipe(timeout(10000));
  }

  /**
   * Fiche candidat agrégée pour /recruteur/candidats/:id.
   * Additif — n'a aucun effet sur getById/normaliserCandidat.
   */
  getDetail(id: number): Observable<CandidatDetail> {
    return this.http
      .get<CandidatDetail>(`${this.apiUrl}/${id}/detail`)
      .pipe(timeout(10000));
  }

  /**
   * Changement rapide du statut de disponibilité (sélecteur "Statut" de la
   * fiche détail). Distinct de modifier()/StatutCandidat.
   */
  modifierStatutDisponibilite(
    id: number,
    statut: StatutDisponibilite
  ): Observable<unknown> {
    return this.http
      .patch(`${this.apiUrl}/${id}/statut`, { statut })
      .pipe(timeout(10000));
  }

  /** Historique réel du candidat (onglet Historique de la fiche détail). */
  getHistorique(id: number): Observable<HistoriqueEvenement[]> {
    return this.http
      .get<HistoriqueEvenement[]>(`${this.apiUrl}/${id}/historique`)
      .pipe(timeout(10000));
  }

  filtrer(
    candidats: Candidat[],
    filters: CandidatFilters
  ): Candidat[] {
    const texte = this.normaliser(filters.texte);
    const poste = this.normaliser(filters.poste);
    const source = this.normaliser(filters.source);

    return candidats.filter(candidat => {
      const matchesTexte =
        !texte ||
        this.normaliser(
          `${candidat.prenom} ${candidat.nom} ${candidat.email}`
        ).includes(texte);

      const matchesStatut =
        !filters.statut ||
        candidat.statut === filters.statut;

      const matchesPoste =
        !poste ||
        this.normaliser(candidat.posteSouhaite ?? '') === poste;

      const matchesSource =
        !source ||
        this.normaliser(candidat.source ?? '') === source;

      return matchesTexte &&
        matchesStatut &&
        matchesPoste &&
        matchesSource;
    });
  }

  paginer(
    candidats: Candidat[],
    page: number,
    pageSize: number
  ): CandidatPage {
    const totalItems = candidats.length;
    const totalPages = Math.max(
      1,
      Math.ceil(totalItems / pageSize)
    );
    const safePage = Math.min(
      Math.max(page, 1),
      totalPages
    );
    const startIndex = totalItems === 0
      ? 0
      : (safePage - 1) * pageSize + 1;
    const endIndex = Math.min(
      safePage * pageSize,
      totalItems
    );

    return {
      items: candidats.slice(startIndex - 1, endIndex),
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
      startIndex,
      endIndex
    };
  }

  private normaliser(value: string): string {
    return value
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private normaliserCandidat(candidat: ApiCandidat): Candidat {
    return {
      id: candidat.id,
      nom: candidat.nom ?? '',
      prenom: candidat.prenom ?? '',
      email: candidat.email ?? '',
      telephone: candidat.telephone ?? '',
      posteSouhaite: candidat.posteSouhaite ?? candidat.poste,
      statut: this.normaliserStatut(candidat.statut),
      scoreIa: candidat.scoreIa ?? candidat.score,
      source: candidat.source,
      dateAjout:
        candidat.dateAjout ??
        candidat.date ??
        candidat.dateCreation ??
        candidat.createdAt,
      avatarUrl: candidat.avatarUrl,
      cvUrl: candidat.cvUrl
    };
  }

  private normaliserStatut(statut?: string): StatutCandidat | undefined {
    if (!statut) {
      return undefined;
    }

    const statutNormalise = this.normaliser(statut).replace(/\s+/g, '_');
    const statuts: Record<string, StatutCandidat> = {
      nouvelle: 'NOUVELLE',
      preselectionnee: 'PRESELECTIONNEE',
      entretien: 'ENTRETIEN',
      acceptee: 'ACCEPTEE',
      refusee: 'REFUSEE',
      nouvelle_candidature: 'NOUVELLE',
      en_entretien: 'ENTRETIEN'
    };

    return statuts[statutNormalise] ??
      (
        [
          'NOUVELLE',
          'PRESELECTIONNEE',
          'ENTRETIEN',
          'ACCEPTEE',
          'REFUSEE'
        ] as StatutCandidat[]
      ).find(statutValide => statutValide === statut);
  }
}
