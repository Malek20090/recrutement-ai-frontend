import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { OffreService } from '../../../core/services/offre.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { PreferencesService } from '../../../core/services/preferences.service';
import { Offre, StatutOffre } from '../../../shared/components/models/offre.model';
import { Candidature } from '../../../shared/models/candidature.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { environment } from '../../../../environments/environment';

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

interface CategorieAgregat {
  nom: string;
  nombre: number;
  pourcentage: number;
  couleur: string;
}

interface PointCourbe {
  x: number;
  y: number;
  label: string;
  valeur: number;
}

const COULEURS_STATUT: Record<StatutOffre, string> = {
  ACTIVE: '#10B981',
  BROUILLON: '#F59E0B',
  INACTIVE: '#EF4444'
};

const COULEURS_DEPARTEMENTS = ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6', '#94A3B8'];

@Component({
  selector: 'app-offre-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    StatCard,
    PageHeader
  ],
  templateUrl: './offre-list.html',
  styleUrl: './offre-list.css'
})
export class OffreList implements OnInit {

  offres: Offre[] = [];
  offresFiltrees: Offre[] = [];
  offresPage: Offre[] = [];
  candidatures: Candidature[] = [];

  filtres: FiltresOffres = this.creerFiltresInitiaux();
  vue: 'liste' | 'grille' = 'liste';
  tri: 'recentes' | 'salaire' = 'recentes';

  message = '';
  chargement = false;
  actionMenuOpenId: number | string | null = null;

  readonly statuts: StatutOption[] = [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'BROUILLON', label: 'En pause' },
    { value: 'INACTIVE', label: 'Fermée' }
  ];

  readonly onglets: Array<{ value: StatutOffre | ''; label: string }> = [
    { value: '', label: 'Toutes les offres' },
    { value: 'ACTIVE', label: 'Actives' },
    { value: 'BROUILLON', label: 'En pause' },
    { value: 'INACTIVE', label: 'Fermées' }
  ];

  readonly pageSizes = [5, 10, 20];

  page = 1;
  pageSize = 5;
  totalItems = 0;
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  /**
   * Panneau latéral de détail (Admin > Paramètres > Préférences >
   * Ouverture des détails). Offres est la seule liste disposant aujourd'hui
   * d'une vraie page de détail connectée à une route ET utilisable comme
   * panneau : voir voirDetail()/fermerDrawer() plus bas.
   */
  offreDrawerOuverte = false;
  offreSelectionnee: Offre | null = null;

  constructor(
    private offreService: OffreService,
    private candidatureService: CandidatureService,
    private preferencesService: PreferencesService,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {
    // Taille de page par défaut (Admin > Paramètres > Préférences), adaptée
    // aux options réellement proposées par le sélecteur de cette page.
    this.pageSize = this.preferencesService.tailleAdaptee(this.pageSizes);
  }

  ngOnInit(): void {
    this.chargerOffres();
  }

  chargerOffres(): void {
    this.chargement = true;
    this.message = '';

    forkJoin({
      offres: this.offreService.getAll().pipe(catchError(() => of([] as Offre[]))),
      candidatures: this.candidatureService.getAll().pipe(catchError(() => of([] as Candidature[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ offres, candidatures }) => {
        this.offres = offres;
        this.candidatures = candidatures;
        this.appliquerFiltres(false);
      });
  }

  changerOnglet(statut: StatutOffre | ''): void {
    this.filtres.statut = statut;
    this.appliquerFiltres();
  }

  changerVue(vue: 'liste' | 'grille'): void {
    this.vue = vue;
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

  /**
   * Ouvre le détail d'une offre en panneau latéral si la préférence
   * "Ouverture des détails" vaut "drawer", sinon navigue vers la page de
   * détail comme avant. Les données affichées dans le panneau sont celles
   * déjà chargées par cette liste (aucun appel réseau supplémentaire).
   */
  voirDetail(offre: Offre): void {
    if (offre.id === undefined) {
      return;
    }

    if (this.preferencesService.ouvertureDetails() === 'drawer') {
      this.offreSelectionnee = offre;
      this.offreDrawerOuverte = true;
      this.actionMenuOpenId = null;
      return;
    }

    void this.router.navigate(['/offres', offre.id]);
  }

  fermerDrawer(): void {
    this.offreDrawerOuverte = false;
    this.offreSelectionnee = null;
  }

  candidaturesPourOffre(offre: Offre): Candidature[] {
    return this.candidatures.filter(candidature => candidature.offreId === offre.id);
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

  get listeVisible(): boolean {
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

  estNouvelle(offre: Offre): boolean {
    if (!offre.datePublication) {
      return false;
    }

    const date = new Date(offre.datePublication);
    if (Number.isNaN(date.getTime())) {
      return false;
    }

    const jours = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
    return jours <= 7;
  }

  ilYA(date: string | null | undefined): string {
    if (!date) {
      return 'Date non disponible';
    }

    return this.preferencesService.formaterDate(date);
  }

  formaterSalaire(offre: Offre): string {
    if (offre.salaireMin && offre.salaireMax) {
      return `${offre.salaireMin.toLocaleString('fr-FR')} - ${offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return offre.salaire?.trim() ? offre.salaire : 'Salaire non précisé';
  }

  nombreCandidatures(offre: Offre): number {
    return offre.nombreCandidatures ?? offre.candidatures ?? 0;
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
        (offre.statut ?? 'ACTIVE') === this.filtres.statut;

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

    this.offresFiltrees.sort((a, b) => {
      if (this.tri === 'salaire') {
        return (b.salaireMax ?? (Number(b.salaire) || 0)) - (a.salaireMax ?? (Number(a.salaire) || 0));
      }

      const dateA = a.datePublication ? new Date(a.datePublication).getTime() : 0;
      const dateB = b.datePublication ? new Date(b.datePublication).getTime() : 0;
      return dateB - dateA;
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
    const decompose = value.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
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

  // --- Statistiques KPI ---

  get totalOffres(): number {
    return this.offres.length;
  }

  get totalActives(): number {
    return this.offres.filter(offre => (offre.statut ?? 'ACTIVE') === 'ACTIVE').length;
  }

  get totalEnPause(): number {
    return this.offres.filter(offre => offre.statut === 'BROUILLON').length;
  }

  get totalFermees(): number {
    return this.offres.filter(offre => offre.statut === 'INACTIVE').length;
  }

  get pourcentageActives(): number {
    return this.totalOffres ? Math.round((this.totalActives / this.totalOffres) * 100) : 0;
  }

  get pourcentageEnPause(): number {
    return this.totalOffres ? Math.round((this.totalEnPause / this.totalOffres) * 100) : 0;
  }

  get pourcentageFermees(): number {
    return this.totalOffres ? Math.round((this.totalFermees / this.totalOffres) * 100) : 0;
  }

  get nouvellesCeMois(): number {
    const maintenant = new Date();

    return this.offres.filter(offre => {
      if (!offre.datePublication) {
        return false;
      }
      const date = new Date(offre.datePublication);
      return !Number.isNaN(date.getTime()) &&
        date.getMonth() === maintenant.getMonth() &&
        date.getFullYear() === maintenant.getFullYear();
    }).length;
  }

  get totalCandidatures(): number {
    return this.candidatures.length;
  }

  get candidaturesCetteSemaine(): number {
    const seuil = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return this.candidatures.filter(candidature => {
      if (!candidature.date) {
        return false;
      }
      const date = new Date(candidature.date).getTime();
      return !Number.isNaN(date) && date >= seuil;
    }).length;
  }

  get variationCandidaturesSemaine(): number {
    const maintenant = Date.now();
    const uneSemaine = 7 * 24 * 60 * 60 * 1000;
    const seuilActuel = maintenant - uneSemaine;
    const seuilPrecedent = maintenant - 2 * uneSemaine;

    let semainePrecedente = 0;

    for (const candidature of this.candidatures) {
      if (!candidature.date) {
        continue;
      }
      const date = new Date(candidature.date).getTime();
      if (!Number.isNaN(date) && date >= seuilPrecedent && date < seuilActuel) {
        semainePrecedente += 1;
      }
    }

    if (semainePrecedente === 0) {
      return this.candidaturesCetteSemaine > 0 ? 100 : 0;
    }

    return Math.round(((this.candidaturesCetteSemaine - semainePrecedente) / semainePrecedente) * 100);
  }

  // --- Widgets latéraux ---

  get repartitionStatuts(): CategorieAgregat[] {
    const total = this.totalOffres || 1;

    return this.statuts.map(statut => {
      const nombre = this.offres.filter(offre => (offre.statut ?? 'ACTIVE') === statut.value).length;
      return {
        nom: statut.label,
        nombre,
        pourcentage: Math.round((nombre / total) * 100),
        couleur: COULEURS_STATUT[statut.value]
      };
    }).filter(categorie => categorie.nombre > 0);
  }

  readonly circonferenceDonut = 2 * Math.PI * 40;

  get segmentsDonut(): Array<CategorieAgregat & { dashOffset: number; dashLength: number; reste: number }> {
    let cumul = 0;

    return this.repartitionStatuts.map(categorie => {
      const longueur = (categorie.pourcentage / 100) * this.circonferenceDonut;
      const segment = {
        ...categorie,
        dashLength: longueur,
        reste: this.circonferenceDonut - longueur,
        dashOffset: this.circonferenceDonut - cumul
      };
      cumul += longueur;
      return segment;
    });
  }

  get topDepartements(): CategorieAgregat[] {
    const compteurs = new Map<string, number>();

    for (const offre of this.offres) {
      const departement = offre.departement || 'Autres';
      compteurs.set(departement, (compteurs.get(departement) ?? 0) + 1);
    }

    const total = this.offres.length || 1;

    return Array.from(compteurs.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([nom, nombre], index) => ({
        nom,
        nombre,
        pourcentage: Math.round((nombre / total) * 100),
        couleur: COULEURS_DEPARTEMENTS[index % COULEURS_DEPARTEMENTS.length]
      }));
  }

  get courbeCandidatures(): PointCourbe[] {
    const largeur = 260;
    const hauteur = 90;
    const jours: { label: string; valeur: number }[] = [];

    for (let decalage = 6; decalage >= 0; decalage -= 1) {
      const jour = new Date();
      jour.setHours(0, 0, 0, 0);
      jour.setDate(jour.getDate() - decalage);

      const label = jour.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
      const valeur = this.candidatures.filter(candidature => {
        if (!candidature.date) {
          return false;
        }
        const date = new Date(candidature.date);
        return !Number.isNaN(date.getTime()) &&
          date.getFullYear() === jour.getFullYear() &&
          date.getMonth() === jour.getMonth() &&
          date.getDate() === jour.getDate();
      }).length;

      jours.push({ label: this.capitaliser(label), valeur });
    }

    const max = Math.max(...jours.map(jour => jour.valeur), 1);
    const pas = largeur / (jours.length - 1);

    return jours.map((jour, index) => ({
      x: Math.round(index * pas),
      y: Math.round(hauteur - (jour.valeur / max) * (hauteur - 10) - 5),
      label: jour.label,
      valeur: jour.valeur
    }));
  }

  get courbePoints(): string {
    return this.courbeCandidatures.map(point => `${point.x},${point.y}`).join(' ');
  }

  get courbeAire(): string {
    const points = this.courbeCandidatures;
    if (!points.length) {
      return '';
    }
    const premier = points[0];
    const dernier = points[points.length - 1];
    return `${premier.x},90 ${this.courbePoints} ${dernier.x},90`;
  }

  private capitaliser(texte: string): string {
    return texte.charAt(0).toLocaleUpperCase('fr-FR') + texte.slice(1);
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private readonly logosEnEchec = new Set<string>();

  logoUrl(nom: string): string {
    const sansAccents = nom.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let domaine = '';

    for (const caractere of sansAccents) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire && /[a-z0-9]/.test(caractere)) {
        domaine += caractere;
      }
    }

    return `https://logo.clearbit.com/${domaine}.com?size=80`;
  }

  logoDisponible(nom: string): boolean {
    return nom.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }

  logoAffiche(offre: Offre): string | null {
    const logoUploade = offre.entrepriseInfo?.logoUrl;

    if (logoUploade) {
      return logoUploade.startsWith('http') || logoUploade.startsWith('data:')
        ? logoUploade
        : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUploade}`;
    }

    return this.logoDisponible(offre.entreprise) ? this.logoUrl(offre.entreprise) : null;
  }
}
