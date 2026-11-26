import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Subject,
  finalize,
  forkJoin,
  of
} from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged
} from 'rxjs/operators';

import { EntrepriseService } from '../../../core/services/entreprise.service';
import {
  Entreprise,
  EntrepriseStats,
  SecteurStat
} from '../../../shared/models/entreprise.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';

const TAILLES = ['1 - 10 employés', '11 - 50 employés', '51 - 200 employés', '201 - 500 employés', '500+ employés'];

type Vue = 'grille' | 'liste';

@Component({
  selector: 'app-candidat-entreprises',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    StatCard,
    PageHeader
  ],
  templateUrl: './candidat-entreprises.html',
  styleUrl: './candidat-entreprises.css'
})
export class CandidatEntreprises implements OnInit {
  private readonly entrepriseService = inject(EntrepriseService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly tailles = TAILLES;

  entreprises: Entreprise[] = [];
  secteurs: SecteurStat[] = [];
  stats: EntrepriseStats | null = null;

  texteRecherche = '';
  secteurChoisi = '';
  tailleChoisie = '';
  statutChoisi = '';
  tri = 'recentes';
  vue: Vue = 'grille';

  page = 0;
  pageSize = 10;
  totalItems = 0;
  totalPages = 1;

  chargement = false;
  chargementInitial = true;
  erreur = false;

  private readonly rechercheSubject = new Subject<string>();

  constructor() {
    const vueSauvegardee = localStorage.getItem('entreprises-vue');
    if (vueSauvegardee === 'grille' || vueSauvegardee === 'liste') {
      this.vue = vueSauvegardee;
    }

    this.rechercheSubject
      .pipe(
        debounceTime(400),
        distinctUntilChanged()
      )
      .subscribe(() => {
        this.page = 0;
        this.charger();
      });
  }

  ngOnInit(): void {
    this.chargerStatsEtSecteurs();
    this.charger();
  }

  private chargerStatsEtSecteurs(): void {
    forkJoin({
      stats: this.entrepriseService.getStats().pipe(catchError(() => of(null))),
      secteurs: this.entrepriseService.getSecteurs().pipe(catchError(() => of([] as SecteurStat[])))
    }).subscribe(({ stats, secteurs }) => {
      this.stats = stats;
      this.secteurs = secteurs;
      this.changeDetector.detectChanges();
    });
  }

  charger(): void {
    this.chargement = true;
    this.erreur = false;

    this.entrepriseService.rechercher({
      search: this.texteRecherche.trim() || undefined,
      secteur: this.secteurChoisi || undefined,
      taille: this.tailleChoisie || undefined,
      statut: this.statutChoisi || undefined,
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
          this.entreprises = [];
          this.totalItems = 0;
          this.totalPages = 1;
          return;
        }

        this.entreprises = resultat.content;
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

  reinitialiserFiltres(): void {
    this.texteRecherche = '';
    this.secteurChoisi = '';
    this.tailleChoisie = '';
    this.statutChoisi = '';
    this.tri = 'recentes';
    this.page = 0;
    this.charger();
  }

  changerVue(vue: Vue): void {
    this.vue = vue;
    localStorage.setItem('entreprises-vue', vue);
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

  get filtresActifsCount(): number {
    return [this.secteurChoisi, this.tailleChoisie, this.statutChoisi].filter(Boolean).length;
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

  ilYA(date: string | null | undefined): string {
    if (!date) {
      return 'Date inconnue';
    }

    const valeur = new Date(date);
    if (Number.isNaN(valeur.getTime())) {
      return 'Date inconnue';
    }

    return valeur.toLocaleDateString('fr-FR');
  }

  logoUrl(entreprise: Entreprise): string | null {
    return this.entrepriseService.resoudreLogoUrl(entreprise.logoUrl);
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private readonly logosEnEchec = new Set<number>();

  logoEchoue(id: number): void {
    this.logosEnEchec.add(id);
  }

  logoDisponible(entreprise: Entreprise): boolean {
    return !!this.logoUrl(entreprise) && !this.logosEnEchec.has(entreprise.id);
  }

  readonly trackByEntreprise = (index: number, entreprise: Entreprise): number => entreprise.id ?? index;
}
