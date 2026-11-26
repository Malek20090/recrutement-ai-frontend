import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Subject,
  finalize,
  of
} from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged
} from 'rxjs/operators';

import { EntretienService } from '../../../core/services/entretien.service';
import {
  Entretien,
  EntretienStats,
  StatutEntretien
} from '../../../shared/models/entretien.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PlanifierEntretien } from '../planifier-entretien/planifier-entretien';

type Vue = 'grille' | 'liste';

interface OngletStatut {
  value: StatutEntretien | '';
  label: string;
}

@Component({
  selector: 'app-entretien-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    StatCard,
    PlanifierEntretien
  ],
  templateUrl: './entretien-list.html',
  styleUrl: './entretien-list.css'
})
export class EntretienList implements OnInit {
  private readonly entretienService = inject(EntretienService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  entretiens: Entretien[] = [];
  stats: EntretienStats | null = null;

  texteRecherche = '';
  statutChoisi: StatutEntretien | '' = '';
  typeChoisi = '';
  dateChoisie = '';
  tri = 'recentes';
  vue: Vue = 'liste';

  page = 0;
  pageSize = 10;
  totalItems = 0;
  totalPages = 1;

  chargement = false;
  chargementInitial = true;
  erreur = false;

  modalOuvert = false;
  entretienEnEdition: Entretien | null = null;

  actionMenuOuvertId: number | null = null;

  readonly onglets: OngletStatut[] = [
    { value: '', label: 'Tous' },
    { value: 'A_VENIR', label: 'À venir' },
    { value: 'TERMINE', label: 'Terminés' },
    { value: 'ANNULE', label: 'Annulés' }
  ];

  private readonly rechercheSubject = new Subject<string>();

  constructor() {
    this.rechercheSubject
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe(() => {
        this.page = 0;
        this.charger();
      });
  }

  ngOnInit(): void {
    this.chargerStats();
    this.charger();
  }

  private chargerStats(): void {
    this.entretienService.getStats()
      .pipe(catchError(() => of(null)))
      .subscribe(stats => {
        this.stats = stats;
        this.changeDetector.detectChanges();
      });
  }

  charger(): void {
    this.chargement = true;
    this.erreur = false;

    this.entretienService.rechercher({
      search: this.texteRecherche.trim() || undefined,
      statut: this.statutChoisi || undefined,
      type: this.typeChoisi || undefined,
      date: this.dateChoisie || undefined,
      tri: this.tri,
      page: this.page,
      size: this.pageSize
    })
      .pipe(
        catchError(() => {
          this.erreur = true;
          return of(null);
        }),
        finalize(() => {
          this.chargement = false;
          this.chargementInitial = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(resultat => {
        if (!resultat) {
          this.entretiens = [];
          this.totalItems = 0;
          this.totalPages = 1;
          return;
        }

        this.entretiens = resultat.content;
        this.totalItems = resultat.totalElements;
        this.totalPages = resultat.totalPages;
        this.page = resultat.page;
      });
  }

  surChangementRecherche(): void {
    this.rechercheSubject.next(this.texteRecherche);
  }

  surChangementFiltre(): void {
    this.page = 0;
    this.charger();
  }

  changerOnglet(statut: StatutEntretien | ''): void {
    this.statutChoisi = statut;
    this.surChangementFiltre();
  }

  reinitialiserFiltres(): void {
    this.texteRecherche = '';
    this.statutChoisi = '';
    this.typeChoisi = '';
    this.dateChoisie = '';
    this.tri = 'recentes';
    this.page = 0;
    this.charger();
  }

  changerVue(vue: Vue): void {
    this.vue = vue;
  }

  allerPage(numero: number): void {
    if (numero < 0 || numero >= this.totalPages) {
      return;
    }
    this.page = numero;
    this.charger();
  }

  changerTaillePage(): void {
    this.page = 0;
    this.charger();
  }

  get startIndex(): number {
    return this.totalItems === 0 ? 0 : this.page * this.pageSize + 1;
  }

  get endIndex(): number {
    return Math.min((this.page + 1) * this.pageSize, this.totalItems);
  }

  get pagesAffichees(): number[] {
    const pages: number[] = [];
    const debut = Math.max(0, this.page - 2);
    const fin = Math.min(this.totalPages - 1, debut + 4);

    for (let index = debut; index <= fin; index += 1) {
      pages.push(index);
    }

    return pages;
  }

  ouvrirPlanification(): void {
    this.entretienEnEdition = null;
    this.modalOuvert = true;
  }

  modifierEntretien(entretien: Entretien): void {
    this.actionMenuOuvertId = null;
    this.entretienEnEdition = entretien;
    this.modalOuvert = true;
  }

  fermerModal(): void {
    this.modalOuvert = false;
  }

  surEntretienEnregistre(): void {
    this.modalOuvert = false;
    this.chargerStats();
    this.charger();
  }

  toggleActionMenu(id: number): void {
    this.actionMenuOuvertId = this.actionMenuOuvertId === id ? null : id;
  }

  changerStatut(entretien: Entretien, statut: StatutEntretien): void {
    this.actionMenuOuvertId = null;

    this.entretienService.modifierStatut(entretien.id, statut)
      .subscribe(() => {
        this.chargerStats();
        this.charger();
      });
  }

  supprimer(entretien: Entretien): void {
    this.actionMenuOuvertId = null;

    const confirmation = confirm(`Supprimer l'entretien avec ${entretien.candidatNom} ?`);
    if (!confirmation) {
      return;
    }

    this.entretienService.supprimer(entretien.id).subscribe(() => {
      this.chargerStats();
      this.charger();
    });
  }

  statutLabel(statut: StatutEntretien): string {
    const labels: Record<StatutEntretien, string> = {
      A_VENIR: 'À venir',
      TERMINE: 'Terminé',
      ANNULE: 'Annulé'
    };
    return labels[statut] ?? statut;
  }

  statutClass(statut: StatutEntretien): string {
    return statut.toLocaleLowerCase('fr-FR').replace('_', '-');
  }

  typeLabel(type: string): string {
    return type === 'VISIOCONFERENCE' ? 'Visioconférence' : 'Présentiel';
  }

  formaterDate(date: string): string {
    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return date;
    }
    return valeur.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  readonly trackByEntretien = (index: number, entretien: Entretien): number => entretien.id ?? index;
}
