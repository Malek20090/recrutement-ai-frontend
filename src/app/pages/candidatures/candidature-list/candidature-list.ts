import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  finalize,
  forkJoin,
  Observable,
  of
} from 'rxjs';
import { catchError } from 'rxjs/operators';

import { CandidatService } from '../../../core/services/candidat.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { PreferencesService } from '../../../core/services/preferences.service';
import {
  Candidat,
  StatutCandidat
} from '../../../shared/models/candidat.model';
import { Candidature } from '../../../shared/models/candidature.model';
import { Offre } from '../../../shared/components/models/offre.model';

type CandidatureView = Candidature & {
  id: number | string;
  candidat: Candidat;
  persisted: boolean;
};

type ModificationResult = Candidat | Candidature;

interface FiltresCandidatures {
  texte: string;
  offre: string;
  statut: StatutCandidat | '';
  scoreMinimum: number | '';
  tri: 'date-desc' | 'score-desc' | 'nom-asc';
}

interface StatutOption {
  value: StatutCandidat;
  label: string;
}

@Component({
  selector: 'app-candidature-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './candidature-list.html',
  styleUrl: './candidature-list.css'
})
export class CandidatureList implements OnInit {

  candidatures: CandidatureView[] = [];
  candidaturesFiltrees: CandidatureView[] = [];
  candidaturesPage: CandidatureView[] = [];
  offres: Offre[] = [];

  filtres: FiltresCandidatures = this.creerFiltresInitiaux();

  readonly statuts: StatutOption[] = [
    {
      value: 'NOUVELLE',
      label: 'Nouvelle'
    },
    {
      value: 'PRESELECTIONNEE',
      label: 'Présélectionnée'
    },
    {
      value: 'ENTRETIEN',
      label: 'Entretien'
    },
    {
      value: 'ACCEPTEE',
      label: 'Acceptée'
    },
    {
      value: 'REFUSEE',
      label: 'Refusée'
    }
  ];

  readonly pageSizes = [6, 10, 20];
  readonly scoreOptions = [60, 70, 80, 90];

  page = 1;
  pageSize = 6;
  totalItems = 0;
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  chargement = false;
  statutEnCoursId: number | string | null = null;
  offreEnCoursId: number | string | null = null;
  message: {
    text: string;
    type: 'success' | 'error' | 'info';
  } | null = null;

  constructor(
    private candidatService: CandidatService,
    private candidatureService: CandidatureService,
    private offreService: OffreService,
    private preferencesService: PreferencesService,
    private changeDetector: ChangeDetectorRef
  ) {
    // Taille de page par défaut (Admin > Paramètres > Préférences), adaptée
    // aux options réellement proposées par le sélecteur de cette page.
    this.pageSize = this.preferencesService.tailleAdaptee(this.pageSizes);
  }

  ngOnInit(): void {
    this.chargerCandidatures();
  }

  chargerCandidatures(): void {
    this.chargement = true;
    this.message = null;

    forkJoin({
      candidatures: this.candidatureService.getAll().pipe(
        catchError(erreur => {
          console.warn('API candidatures indisponible, fallback candidats/offres', erreur);
          return of([] as Candidature[]);
        })
      ),
      candidats: this.candidatService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          this.message = {
            text: 'Impossible de charger les candidats',
            type: 'error'
          };
          return of([] as Candidat[]);
        })
      ),
      offres: this.offreService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as Offre[]);
        })
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ candidatures, candidats, offres }) => {
        this.offres = offres;
        this.candidatures = candidatures.length > 0
          ? this.depuisCandidaturesApi(candidatures, candidats, offres)
          : this.creerCandidatures(candidats, offres);

        if (this.candidatures.length === 0 && !this.message) {
          this.message = {
            text: 'Aucune candidature disponible',
            type: 'info'
          };
        }

        this.appliquerFiltres(false);
      });
  }

  rechercher(): void {
    this.appliquerFiltres();
  }

  reinitialiser(): void {
    this.filtres = this.creerFiltresInitiaux();
    this.appliquerFiltres();
  }

  actualiser(): void {
    this.chargerCandidatures();
  }

  changerStatut(
    candidature: CandidatureView,
    statut: StatutCandidat
  ): void {
    if (!candidature.candidatId) {
      this.message = {
        text: 'Ce candidat ne peut pas être modifié sans identifiant',
        type: 'error'
      };
      return;
    }

    this.statutEnCoursId = candidature.id;

    const requete: Observable<ModificationResult> =
      candidature.persisted && typeof candidature.id === 'number'
      ? this.candidatureService.modifierStatut(candidature.id, statut)
      : this.candidatService.modifier(
          candidature.candidatId,
          {
            ...candidature.candidat,
            statut
          }
        );

    requete
      .pipe(
        finalize(() => {
          this.statutEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: (resultat: ModificationResult) => {
          this.candidatures = this.candidatures.map(item =>
            item.id === candidature.id
              ? {
                  ...item,
                  candidat: 'candidat' in resultat && resultat.candidat
                    ? resultat.candidat
                    : {
                        ...candidature.candidat,
                        statut
                      },
                  statut: 'statut' in resultat
                    ? resultat.statut ?? statut
                    : statut
                }
              : item
          );
          this.message = {
            text: `Statut mis à jour pour ${candidature.candidatNom}`,
            type: 'success'
          };
          this.appliquerFiltres(false);
        },
        error: (erreur: unknown) => {
          console.error(erreur);
          this.message = {
            text: 'Erreur lors de la mise à jour du statut',
            type: 'error'
          };
        }
      });
  }

  changerOffre(
    candidature: CandidatureView,
    offreTitre: string
  ): void {
    if (!candidature.candidatId) {
      this.message = {
        text: 'Ce candidat ne peut pas être associé sans identifiant',
        type: 'error'
      };
      return;
    }

    const offre = this.offres.find(item => item.titre === offreTitre);

    this.offreEnCoursId = candidature.id;

    const candidatureModifiee: Candidature = {
      ...candidature,
      offre,
      offreId: offre?.id,
      offreTitre
    };
    const requete: Observable<ModificationResult> =
      candidature.persisted && typeof candidature.id === 'number'
      ? this.candidatureService.modifier(
          candidature.id,
          candidatureModifiee
        )
      : this.candidatService.modifier(
          candidature.candidatId,
          {
            ...candidature.candidat,
            posteSouhaite: offreTitre
          }
        );

    requete
      .pipe(
        finalize(() => {
          this.offreEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: (resultat: ModificationResult) => {
          this.candidatures = this.candidatures.map(item =>
            item.id === candidature.id
              ? {
                  ...item,
                  candidat: 'candidat' in resultat && resultat.candidat
                    ? resultat.candidat
                    : {
                        ...candidature.candidat,
                        posteSouhaite: offreTitre
                      },
                  offreId: offre?.id,
                  offreTitre,
                  statut: 'statut' in resultat
                    ? resultat.statut ?? item.statut
                    : item.statut
                }
              : item
          );
          this.message = {
            text: `Offre associée à ${candidature.candidatNom}`,
            type: 'success'
          };
          this.appliquerFiltres(false);
        },
        error: (erreur: unknown) => {
          console.error(erreur);
          this.message = {
            text: "Erreur lors de l'association de l'offre",
            type: 'error'
          };
        }
      });
  }

  exporter(): void {
    if (this.candidaturesFiltrees.length === 0) {
      return;
    }

    const entetes = [
      'Candidat',
      'Email',
      'Offre',
      'Statut',
      'Date',
      'Score',
      'Source'
    ];
    const lignes = this.candidaturesFiltrees.map(candidature => [
      candidature.candidatNom,
      candidature.candidatEmail,
      candidature.offreTitre,
      this.statutLabel(candidature.statut),
      candidature.date ?? '',
      candidature.score === null ? '' : `${candidature.score}%`,
      candidature.source
    ]);
    const csv = [entetes, ...lignes]
      .map(ligne =>
        ligne.map(cellule =>
          `"${String(cellule).replace(/"/g, '""')}"`
        ).join(',')
      )
      .join('\n');
    const blob = new Blob(
      [csv],
      {
        type: 'text/csv;charset=utf-8;'
      }
    );
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');

    lien.href = url;
    lien.download = 'candidatures.csv';
    lien.click();
    URL.revokeObjectURL(url);
  }

  changerPage(page: number): void {
    this.page = page;
    this.mettreAJourPagination();
  }

  changerPageSize(): void {
    this.page = 1;
    this.mettreAJourPagination();
  }

  get offresDisponibles(): string[] {
    return [...new Set([
      ...this.offres.map(offre => offre.titre),
      ...this.candidatures.map(candidature => candidature.offreTitre)
    ].filter(titre => titre && titre !== 'Offre non renseignée'))]
      .sort((a, b) => a.localeCompare(b, 'fr-FR'));
  }

  get totalCandidatures(): number {
    return this.candidatures.length;
  }

  get candidaturesEntretien(): number {
    return this.candidatures.filter(
      candidature => candidature.statut === 'ENTRETIEN'
    ).length;
  }

  get candidaturesPrioritaires(): number {
    return this.candidatures.filter(
      candidature => (candidature.score ?? 0) >= 80
    ).length;
  }

  get tauxAcceptation(): number {
    if (this.candidatures.length === 0) {
      return 0;
    }

    const acceptees = this.candidatures.filter(
      candidature => candidature.statut === 'ACCEPTEE'
    ).length;

    return Math.round((acceptees / this.candidatures.length) * 100);
  }

  get scoreMoyen(): number {
    const scores = this.candidatures
      .map(candidature => candidature.score)
      .filter((score): score is number => score !== null);

    if (scores.length === 0) {
      return 0;
    }

    return Math.round(
      scores.reduce((total, score) => total + score, 0) / scores.length
    );
  }

  get meilleureCandidature(): CandidatureView | null {
    return [...this.candidatures]
      .filter(candidature => candidature.score !== null)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0] ?? null;
  }

  get tableVisible(): boolean {
    return !this.chargement && this.candidaturesPage.length > 0;
  }

  get pages(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.page - 2);
    const end = Math.min(this.totalPages, start + 4);

    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }

    return pages;
  }

  statutLabel(statut?: StatutCandidat): string {
    const statutActif = statut ?? 'NOUVELLE';

    return this.statuts.find(option => option.value === statutActif)?.label ??
      'Nouvelle';
  }

  statutClass(statut?: StatutCandidat): string {
    return (statut ?? 'NOUVELLE').toLocaleLowerCase('fr-FR');
  }

  scoreLabel(score: number | null): string {
    return score === null
      ? 'N/A'
      : `${Math.round(score)}%`;
  }

  initiales(candidature: Candidature): string {
    return candidature.candidatNom
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(partie => partie[0])
      .join('')
      .toLocaleUpperCase('fr-FR') || 'CD';
  }

  readonly trackByCandidature = (
    index: number,
    candidature: CandidatureView
  ): number | string => candidature.id ?? index;

  private depuisCandidaturesApi(
    candidatures: Candidature[],
    candidats: Candidat[],
    offres: Offre[]
  ): CandidatureView[] {
    return candidatures.map((candidature, index) => {
      const candidat = candidature.candidat ??
        candidats.find(item => item.id === candidature.candidatId) ??
        this.candidatVide(index);
      const offre = candidature.offre ??
        offres.find(item => item.id === candidature.offreId);

      return {
        ...candidature,
        id: candidature.id ?? `${candidat.email}-${index}`,
        persisted: Boolean(candidature.id),
        candidat,
        candidatId: candidat.id,
        candidatNom:
          candidature.candidatNom ||
          `${candidat.prenom} ${candidat.nom}`.trim() ||
          'Candidat sans nom',
        candidatEmail:
          candidature.candidatEmail ||
          candidat.email ||
          'email non renseigné',
        avatarUrl: candidature.avatarUrl ?? candidat.avatarUrl,
        offre,
        offreId: offre?.id ?? candidature.offreId,
        offreTitre:
          candidature.offreTitre ||
          offre?.titre ||
          'Offre non renseignée',
        statut: candidature.statut ?? 'NOUVELLE',
        date: candidature.date ?? null,
        score: candidature.score ?? candidat.scoreIa ?? null,
        source: candidature.source ?? candidat.source ?? 'API candidatures'
      };
    });
  }

  private creerCandidatures(
    candidats: Candidat[],
    offres: Offre[]
  ): CandidatureView[] {
    return candidats.map((candidat, index) => {
      const offre = this.trouverOffre(candidat, offres);

      return {
        id: candidat.id ?? `${candidat.email}-${index}`,
        persisted: false,
        candidat,
        candidatId: candidat.id,
        candidatNom: `${candidat.prenom} ${candidat.nom}`.trim() ||
          'Candidat sans nom',
        candidatEmail: candidat.email || 'email non renseigné',
        avatarUrl: candidat.avatarUrl,
        offreId: offre?.id,
        offreTitre:
          candidat.posteSouhaite ||
          offre?.titre ||
          'Offre non renseignée',
        statut: candidat.statut ?? 'NOUVELLE',
        date: candidat.dateAjout ?? null,
        score: candidat.scoreIa ?? null,
        source: candidat.source ?? 'Non renseignée'
      };
    });
  }

  private candidatVide(index: number): Candidat {
    return {
      id: undefined,
      nom: `#${index + 1}`,
      prenom: 'Candidat',
      email: '',
      telephone: ''
    };
  }

  private trouverOffre(
    candidat: Candidat,
    offres: Offre[]
  ): Offre | undefined {
    const poste = this.normaliser(candidat.posteSouhaite ?? '');

    if (!poste) {
      return undefined;
    }

    return offres.find(offre =>
      this.normaliser(offre.titre).includes(poste) ||
      poste.includes(this.normaliser(offre.titre))
    );
  }

  private appliquerFiltres(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }

    const texte = this.normaliser(this.filtres.texte);
    const offre = this.normaliser(this.filtres.offre);

    this.candidaturesFiltrees = this.candidatures.filter(candidature => {
      const matchesTexte =
        !texte ||
        this.normaliser(
          `${candidature.candidatNom} ${candidature.candidatEmail} ${candidature.offreTitre} ${candidature.source}`
        ).includes(texte);

      const matchesOffre =
        !offre ||
        this.normaliser(candidature.offreTitre) === offre;

      const matchesStatut =
        !this.filtres.statut ||
        candidature.statut === this.filtres.statut;

      const matchesScore =
        this.filtres.scoreMinimum === '' ||
        (candidature.score ?? 0) >= this.filtres.scoreMinimum;

      return matchesTexte &&
        matchesOffre &&
        matchesStatut &&
        matchesScore;
    });

    this.trierCandidatures();
    this.mettreAJourPagination();
  }

  private trierCandidatures(): void {
    this.candidaturesFiltrees = [...this.candidaturesFiltrees].sort((a, b) => {
      if (this.filtres.tri === 'score-desc') {
        return (b.score ?? -1) - (a.score ?? -1);
      }

      if (this.filtres.tri === 'nom-asc') {
        return a.candidatNom.localeCompare(b.candidatNom, 'fr-FR');
      }

      return this.dateTime(b.date) - this.dateTime(a.date);
    });
  }

  private mettreAJourPagination(): void {
    const totalItems = this.candidaturesFiltrees.length;
    const totalPages = Math.max(
      1,
      Math.ceil(totalItems / this.pageSize)
    );
    const safePage = Math.min(
      Math.max(this.page, 1),
      totalPages
    );
    const startIndex = totalItems === 0
      ? 0
      : (safePage - 1) * this.pageSize + 1;
    const endIndex = Math.min(
      safePage * this.pageSize,
      totalItems
    );

    this.page = safePage;
    this.totalItems = totalItems;
    this.totalPages = totalPages;
    this.startIndex = startIndex;
    this.endIndex = endIndex;
    this.candidaturesPage = this.candidaturesFiltrees.slice(
      startIndex - 1,
      endIndex
    );
    this.changeDetector.detectChanges();
  }

  private creerFiltresInitiaux(): FiltresCandidatures {
    return {
      texte: '',
      offre: '',
      statut: '',
      scoreMinimum: '',
      tri: 'date-desc'
    };
  }

  private dateTime(date: string | null): number {
    return date
      ? new Date(date).getTime()
      : 0;
  }

  private normaliser(value: string): string {
    return value
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}
