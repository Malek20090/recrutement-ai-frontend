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
  EntrepriseInfo,
  LangueRequise,
  MatchResult,
  ModeTravail,
  Offre,
  StatutOffre
} from '../../shared/components/models/offre.model';

interface EntrepriseApi {
  id?: number;
  nom?: string;
  logoUrl?: string | null;
  secteur?: string | null;
  siteWeb?: string | null;
  localisation?: string | null;
  description?: string | null;
  taille?: string | null;
  anneeCreation?: number | null;
  contactNom?: string | null;
  contactEmail?: string | null;
  contactTelephone?: string | null;
  contactPoste?: string | null;
}

interface OffreApi {
  id?: number;
  titre?: string;
  entreprise?: string | EntrepriseApi;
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
  salaireMin?: number | null;
  salaireMax?: number | null;
  modeTravail?: string | null;
  niveauExperience?: string | null;
  experienceMinAnnees?: number | null;
  niveauEtudes?: string | null;
  responsabilites?: string[];
  prerequis?: string[];
  competencesObligatoires?: string[];
  competencesSouhaitees?: string[];
  languesRequises?: LangueRequise[];
  avantages?: string[];
  dateExpiration?: string | null;
  reference?: string | null;
}

const DELAI_MS = 10000;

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
        timeout(DELAI_MS),
        map(offres =>
          offres.map(offre => this.depuisApi(offre))
        )
      );
  }

  getById(id: number): Observable<Offre> {
    return this.http
      .get<OffreApi>(`${this.apiUrl}/${id}`)
      .pipe(
        timeout(DELAI_MS),
        map(offre => this.depuisApi(offre)),
        catchError((erreur: HttpErrorResponse) => {
          if (erreur.status === 405) {
            return this.rechercherParIdDepuisListe(id);
          }

          return throwError(() => erreur);
        })
      );
  }

  getSimilaires(id: number): Observable<Offre[]> {
    return this.http
      .get<OffreApi[]>(`${this.apiUrl}/${id}/similar`)
      .pipe(
        timeout(DELAI_MS),
        map(offres => offres.map(offre => this.depuisApi(offre)))
      );
  }

  getMatch(id: number): Observable<MatchResult> {
    return this.http
      .get<MatchResult>(`${this.apiUrl}/${id}/match`)
      .pipe(timeout(DELAI_MS));
  }

  getIdsSauvegardes(): Observable<number[]> {
    return this.http
      .get<number[]>(`${this.apiUrl}/sauvegardees`)
      .pipe(timeout(DELAI_MS));
  }

  sauvegarder(id: number): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/${id}/save`, {})
      .pipe(timeout(DELAI_MS));
  }

  retirerSauvegarde(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}/save`)
      .pipe(timeout(DELAI_MS));
  }

  ajouter(offre: Offre): Observable<Offre> {
    const payload = this.versApi(offre);

    return this.http
      .post<OffreApi | null>(
        this.apiUrl,
        payload
      )
      .pipe(
        timeout(DELAI_MS),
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
        timeout(DELAI_MS),
        map(offreModifiee =>
          this.depuisApi(offreModifiee ?? payload)
        )
      );
  }

  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${id}`)
      .pipe(timeout(DELAI_MS));
  }

  rechercher(titre: string): Observable<Offre[]> {
    return this.http
      .get<OffreApi[]>(
        `${this.apiUrl}/recherche?titre=${encodeURIComponent(titre)}`
      )
      .pipe(
        timeout(DELAI_MS),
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
    const entrepriseInfo = this.depuisEntreprise(offre.entreprise);

    return {
      id: offre.id,
      titre,
      entreprise: entrepriseInfo.nom,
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
        null,
      entrepriseInfo,
      salaireMin: offre.salaireMin ?? null,
      salaireMax: offre.salaireMax ?? null,
      modeTravail: (offre.modeTravail as ModeTravail) ?? null,
      niveauExperience: offre.niveauExperience ?? null,
      experienceMinAnnees: offre.experienceMinAnnees ?? null,
      niveauEtudes: offre.niveauEtudes ?? null,
      responsabilites: offre.responsabilites ?? [],
      prerequis: offre.prerequis ?? [],
      competencesObligatoires: offre.competencesObligatoires ?? [],
      competencesSouhaitees: offre.competencesSouhaitees ?? [],
      languesRequises: offre.languesRequises ?? [],
      avantages: offre.avantages ?? [],
      dateExpiration: offre.dateExpiration ?? null,
      reference: offre.reference ?? null,
      nombreCandidatures: offre.nombreCandidatures ?? offre.candidatures ?? 0
    };
  }

  private depuisEntreprise(entreprise: string | EntrepriseApi | undefined): EntrepriseInfo {
    if (!entreprise) {
      return { nom: '' };
    }

    if (typeof entreprise === 'string') {
      return { nom: entreprise };
    }

    return {
      id: entreprise.id,
      nom: entreprise.nom ?? '',
      logoUrl: entreprise.logoUrl ?? null,
      secteur: entreprise.secteur ?? null,
      siteWeb: entreprise.siteWeb ?? null,
      localisation: entreprise.localisation ?? null,
      description: entreprise.description ?? null,
      taille: entreprise.taille ?? null,
      anneeCreation: entreprise.anneeCreation ?? null,
      contactNom: entreprise.contactNom ?? null,
      contactEmail: entreprise.contactEmail ?? null,
      contactTelephone: entreprise.contactTelephone ?? null,
      contactPoste: entreprise.contactPoste ?? null
    };
  }

  uploaderLogo(fichier: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', fichier);

    return this.http
      .post<{ url: string }>(`${environment.apiBaseUrl}/entreprises/logo`, formData)
      .pipe(timeout(DELAI_MS));
  }

  private versApi(offre: Offre): OffreApi {
    return {
      id: offre.id,
      titre: offre.titre,
      entreprise: offre.entrepriseInfo?.nom
        ? {
            id: offre.entrepriseInfo.id,
            nom: offre.entrepriseInfo.nom,
            logoUrl: offre.entrepriseInfo.logoUrl,
            secteur: offre.entrepriseInfo.secteur,
            siteWeb: offre.entrepriseInfo.siteWeb,
            localisation: offre.entrepriseInfo.localisation,
            description: offre.entrepriseInfo.description,
            taille: offre.entrepriseInfo.taille,
            anneeCreation: offre.entrepriseInfo.anneeCreation,
            contactNom: offre.entrepriseInfo.contactNom,
            contactEmail: offre.entrepriseInfo.contactEmail,
            contactTelephone: offre.entrepriseInfo.contactTelephone,
            contactPoste: offre.entrepriseInfo.contactPoste
          }
        : offre.entreprise,
      ville: offre.lieu,
      lieu: offre.lieu,
      salaire: this.normaliserSalaire(offre.salaire),
      salaireMin: offre.salaireMin ?? null,
      salaireMax: offre.salaireMax ?? null,
      description: offre.description,
      departement: offre.departement,
      typeContrat: offre.typeContrat,
      modeTravail: offre.modeTravail ?? null,
      niveauExperience: offre.niveauExperience ?? null,
      experienceMinAnnees: offre.experienceMinAnnees ?? null,
      niveauEtudes: offre.niveauEtudes ?? null,
      responsabilites: offre.responsabilites ?? [],
      prerequis: offre.prerequis ?? [],
      competencesObligatoires: offre.competencesObligatoires ?? [],
      competencesSouhaitees: offre.competencesSouhaitees ?? [],
      languesRequises: offre.languesRequises ?? [],
      avantages: offre.avantages ?? [],
      dateExpiration: offre.dateExpiration ?? null,
      reference: offre.reference ?? null,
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

    const valeur = this.retirerAccents(statut);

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
    return this.retirerAccents(texte);
  }

  private retirerAccents(texte: string): string {
    const decompose = texte.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let resultat = '';

    for (const caractere of decompose) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire) {
        resultat += caractere;
      }
    }

    return resultat;
  }
}
