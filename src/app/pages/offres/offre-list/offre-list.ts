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
  OffreService
} from '../../../core/services/offre.service';

import {
  Offre,
  StatutOffre
} from '../../../shared/components/models/offre.model';

interface FiltresOffres {
  texte: string;
  statut: StatutOffre | '';
  departement: string;
  lieu: string;
}

interface StatutOption {
  value: StatutOffre;
  label: string;
}

@Component({
  selector: 'app-offre-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './offre-list.html',
  styleUrl: './offre-list.css'
})
export class OffreList implements OnInit {

  offres: Offre[] = [];
  offresFiltrees: Offre[] = [];
  offresPage: Offre[] = [];

  filtres: FiltresOffres = this.creerFiltresInitiaux();

  message = '';
  chargement = false;
  actionMenuOpenId: number | string | null = null;

  readonly statuts: StatutOption[] = [
    {
      value: 'ACTIVE',
      label: 'Active'
    },
    {
      value: 'BROUILLON',
      label: 'Brouillon'
    },
    {
      value: 'INACTIVE',
      label: 'Inactive'
    }
  ];

  readonly pageSizes = [7, 10, 20];

  page = 1;
  pageSize = 7;
  totalItems = 0;
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  constructor(
    private offreService: OffreService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.chargerOffres();
  }

  chargerOffres(): void {
    this.chargement = true;
    this.message = '';

    this.offreService
      .getAll()
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: data => {
          this.offres = Array.isArray(data) ? data : [];
          this.appliquerFiltres(false);
        },
        error: erreur => {
          console.error(erreur);

          this.message = 'Impossible de charger les offres';
          this.offres = [];
          this.appliquerFiltres(false);
        }
      });
  }

  rechercher(): void {
    this.appliquerFiltres();
  }

  toutAfficher(): void {
    this.filtres = this.creerFiltresInitiaux();
    this.actionMenuOpenId = null;
    this.appliquerFiltres();
  }

  changerPage(page: number): void {
    this.page = page;
    this.mettreAJourPagination();
  }

  changerPageSize(): void {
    this.page = 1;
    this.mettreAJourPagination();
  }

  toggleActions(offre: Offre, index: number): void {
    const key = this.offreKey(offre, index);

    this.actionMenuOpenId =
      this.actionMenuOpenId === key
        ? null
        : key;
  }

  isActionMenuOpen(offre: Offre, index: number): boolean {
    return this.actionMenuOpenId === this.offreKey(offre, index);
  }

  supprimer(offre: Offre): void {
    if (offre.id === undefined) {
      return;
    }

    const confirmation = confirm(
      `Supprimer l'offre "${offre.titre}" ?`
    );

    if (!confirmation) {
      return;
    }

    this.offreService
      .supprimer(offre.id)
      .subscribe({
        next: () => {
          this.message = 'Offre supprimée avec succès';
          this.actionMenuOpenId = null;
          this.chargerOffres();
        },
        error: erreur => {
          console.error(erreur);

          this.message = 'Erreur lors de la suppression';
        }
      });
  }

  get departementsDisponibles(): string[] {
    return this.valeursUniques('departement');
  }

  get lieuxDisponibles(): string[] {
    return this.valeursUniques('lieu');
  }

  get offresAffichees(): Offre[] {
    return this.offresPage;
  }

  get tableVisible(): boolean {
    return !this.chargement && this.offresAffichees.length > 0;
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

  statutLabel(statut?: StatutOffre): string {
    const statutActif = statut ?? 'ACTIVE';

    return this.statuts.find(option => option.value === statutActif)?.label ??
      'Active';
  }

  statutClass(statut?: StatutOffre): string {
    return (statut ?? 'ACTIVE').toLocaleLowerCase('fr-FR');
  }

  readonly trackByOffre = (
    index: number,
    offre: Offre
  ): number | string => this.offreKey(offre, index);

  private appliquerFiltres(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }

    const texte = this.normaliser(this.filtres.texte);
    const departement = this.normaliser(this.filtres.departement);
    const lieu = this.normaliser(this.filtres.lieu);

    this.offresFiltrees = this.offres.filter(offre => {
      const matchesTexte =
        !texte ||
        this.normaliser(
          `${offre.titre} ${offre.departement ?? ''} ${offre.lieu}`
        ).includes(texte);

      const matchesStatut =
        !this.filtres.statut ||
        offre.statut === this.filtres.statut;

      const matchesDepartement =
        !departement ||
        this.normaliser(offre.departement ?? '') === departement;

      const matchesLieu =
        !lieu ||
        this.normaliser(offre.lieu) === lieu;

      return matchesTexte &&
        matchesStatut &&
        matchesDepartement &&
        matchesLieu;
    });

    this.message =
      !this.chargement && this.offresFiltrees.length === 0
        ? 'Aucune offre trouvée'
        : '';

    this.mettreAJourPagination();
  }

  private mettreAJourPagination(): void {
    const totalItems = this.offresFiltrees.length;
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
    this.offresPage = this.offresFiltrees.slice(
      startIndex - 1,
      endIndex
    );
    this.changeDetector.detectChanges();
  }

  private creerFiltresInitiaux(): FiltresOffres {
    return {
      texte: '',
      statut: '',
      departement: '',
      lieu: ''
    };
  }

  private valeursUniques(champ: 'departement' | 'lieu'): string[] {
    const valeurs = this.offres
      .map(offre => offre[champ] ?? '')
      .filter(Boolean);

    return [...new Set(valeurs)].sort((a, b) =>
      a.localeCompare(b, 'fr-FR')
    );
  }

  private offreKey(offre: Offre, index: number): number | string {
    return offre.id ?? `${offre.titre}-${index}`;
  }

  private normaliser(value: string): string {
    return value
      .trim()
      .toLocaleLowerCase('fr-FR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}
