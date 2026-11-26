import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  CandidatFilters,
  CandidatService
} from '../../../core/services/candidat.service';
import { PreferencesService } from '../../../core/services/preferences.service';
import {
  Candidat,
  StatutCandidat
} from '../../../shared/models/candidat.model';
import { ConfirmationModal } from '../../../shared/components/confirmation-modal/confirmation-modal';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';

interface StatutOption {
  value: StatutCandidat;
  label: string;
}

interface NotificationMessage {
  text: string;
  type: 'success' | 'error' | 'info';
}

@Component({
  selector: 'app-candidat-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ConfirmationModal,
    EmptyState,
    LoadingSpinner,
    PageHeader,
    StatCard
  ],
  templateUrl: './candidat-list.html',
  styleUrls: ['./candidat-list.css']
})
export class CandidatList implements OnInit {

  candidats: Candidat[] = [];
  candidatsFiltres: Candidat[] = [];
  candidatsPage: Candidat[] = [];

  filtres: CandidatFilters = this.creerFiltresInitiaux();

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
      label: 'En entretien'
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

  readonly pageSizes = [5, 10, 20];

  page = 1;
  pageSize = 10;
  totalItems = 0;
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  chargement = false;
  notification: NotificationMessage | null = null;
  candidatASupprimer: Candidat | null = null;
  suppressionEnCours = false;
  actionMenuOpenId: number | string | null = null;
  plusFiltresOuverts = false;

  constructor(
    private candidatService: CandidatService,
    private preferencesService: PreferencesService,
    private changeDetector: ChangeDetectorRef
  ) {
    // Taille de page par défaut (Admin > Paramètres > Préférences), adaptée
    // aux options réellement proposées par le sélecteur de cette page.
    this.pageSize = this.preferencesService.tailleAdaptee(this.pageSizes);
  }

  ngOnInit(): void {
    this.lireNotificationNavigation();
    this.chargerCandidats();
  }

  chargerCandidats(): void {
    this.chargement = true;

    this.candidatService
      .getAll()
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: data => {
          this.candidats = Array.isArray(data) ? data : [];
          this.notification = null;
          this.appliquerFiltres(false);
        },
        error: erreur => {
          console.error(erreur);

          this.notification = {
            text: 'Impossible de charger les candidats',
            type: 'error'
          };
          this.candidats = [];
          this.appliquerFiltres(false);
        }
      });
  }

  rechercher(): void {
    this.appliquerFiltres();
  }

  appliquerFiltres(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }

    this.candidatsFiltres = [
      ...this.candidatService.filtrer(
      this.candidats,
      this.filtres
      )
    ];

    this.mettreAJourPagination();
  }

  reinitialiserFiltres(): void {
    this.filtres = this.creerFiltresInitiaux();
    this.actionMenuOpenId = null;
    this.plusFiltresOuverts = false;
    this.appliquerFiltres();
  }

  togglePlusFiltres(): void {
    this.plusFiltresOuverts = !this.plusFiltresOuverts;
  }

  changerPage(page: number): void {
    this.page = page;
    this.mettreAJourPagination();
  }

  changerPageSize(): void {
    this.page = 1;
    this.mettreAJourPagination();
  }

  ouvrirConfirmationSuppression(candidat: Candidat): void {
    this.candidatASupprimer = candidat;
    this.actionMenuOpenId = null;
  }

  annulerSuppression(): void {
    if (this.suppressionEnCours) {
      return;
    }

    this.candidatASupprimer = null;
  }

  confirmerSuppression(): void {
    const candidat = this.candidatASupprimer;

    if (candidat?.id === undefined) {
      this.candidatASupprimer = null;
      return;
    }

    this.suppressionEnCours = true;

    this.candidatService
      .supprimer(candidat.id)
      .pipe(
        finalize(() => {
          this.suppressionEnCours = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.notification = {
            text: 'Candidat supprimé avec succès',
            type: 'success'
          };
          this.candidatASupprimer = null;
          this.chargerCandidats();
        },
        error: erreur => {
          console.error(erreur);

          this.notification = {
            text: 'Erreur lors de la suppression',
            type: 'error'
          };
          this.candidatASupprimer = null;
        }
      });
  }

  toggleActions(candidat: Candidat, index: number): void {
    const key = this.candidatKey(candidat, index);

    this.actionMenuOpenId =
      this.actionMenuOpenId === key
        ? null
        : key;
  }

  isActionMenuOpen(candidat: Candidat, index: number): boolean {
    return this.actionMenuOpenId === this.candidatKey(candidat, index);
  }

  get postesDisponibles(): string[] {
    return this.valeursUniques('posteSouhaite');
  }

  get sourcesDisponibles(): string[] {
    return this.valeursUniques('source');
  }

  get totalCandidats(): string {
    return this.candidats.length.toLocaleString('fr-FR');
  }

  get nouveauxCeMois(): number {
    const now = new Date();

    return this.candidats.filter(candidat => {
      if (!candidat.dateAjout) {
        return false;
      }

      const date = new Date(candidat.dateAjout);

      return date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();
    }).length;
  }

  get candidatsEnEntretien(): number {
    return this.candidats.filter(
      candidat => candidat.statut === 'ENTRETIEN'
    ).length;
  }

  get tauxAcceptation(): number {
    if (this.candidats.length === 0) {
      return 0;
    }

    const acceptes = this.candidats.filter(
      candidat => candidat.statut === 'ACCEPTEE'
    ).length;

    return Math.round((acceptes / this.candidats.length) * 100);
  }

  get candidatsAffiches(): Candidat[] {
    return this.candidatsPage;
  }

  get tableVisible(): boolean {
    return !this.chargement && this.candidatsAffiches.length > 0;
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

  scoreLabel(candidat: Candidat): string {
    if (candidat.scoreIa === undefined || candidat.scoreIa === null) {
      return 'N/A';
    }

    return `${Math.round(candidat.scoreIa)}%`;
  }

  scoreEleve(candidat: Candidat): boolean {
    return (candidat.scoreIa ?? 0) >= 70;
  }

  initiales(candidat: Candidat): string {
    return `${candidat.prenom?.[0] ?? ''}${candidat.nom?.[0] ?? ''}`
      .toLocaleUpperCase('fr-FR') || 'CD';
  }

  nomComplet(candidat: Candidat): string {
    return `${candidat.prenom} ${candidat.nom}`.trim();
  }

  readonly trackByCandidat = (
    index: number,
    candidat: Candidat
  ): number | string => this.candidatKey(candidat, index);

  private mettreAJourPagination(): void {
    const page = this.candidatService.paginer(
      this.candidatsFiltres,
      this.page,
      this.pageSize
    );

    this.candidatsPage = page.items;
    this.page = page.page;
    this.pageSize = page.pageSize;
    this.totalItems = page.totalItems;
    this.totalPages = page.totalPages;
    this.startIndex = page.startIndex;
    this.endIndex = page.endIndex;
    this.changeDetector.detectChanges();
  }

  private creerFiltresInitiaux(): CandidatFilters {
    return {
      texte: '',
      statut: '',
      poste: '',
      source: ''
    };
  }

  private candidatKey(
    candidat: Candidat,
    index: number
  ): number | string {
    return candidat.id ?? `${candidat.email}-${index}`;
  }

  private valeursUniques(
    champ: 'posteSouhaite' | 'source'
  ): string[] {
    return Array.from(
      new Set(
        this.candidats
          .map(candidat => candidat[champ]?.trim())
          .filter((value): value is string => Boolean(value))
      )
    ).sort((a, b) => a.localeCompare(b, 'fr-FR'));
  }

  private lireNotificationNavigation(): void {
    const state = window.history.state as {
      notification?: string;
    };

    if (state.notification) {
      this.notification = {
        text: state.notification,
        type: 'success'
      };
    }
  }
}
