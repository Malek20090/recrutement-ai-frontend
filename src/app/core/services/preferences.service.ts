import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type LanguePreferee = 'fr' | 'en' | 'ar';
export type FormatDatePreferee = 'JJ/MM/AAAA' | 'MM/JJ/AAAA' | 'AAAA-MM-JJ';
export type OuvertureDetails = 'drawer' | 'page';
export type PageParDefaut = 'dashboard' | 'utilisateurs' | 'recruteurs' | 'statistiques';

export interface UserPreferences {
  langue: LanguePreferee;
  taillePage: number;
  formatDate: FormatDatePreferee;
  ouvertureDetails: OuvertureDetails;
  fuseauHoraire: string;
  pageParDefaut: PageParDefaut;
  infobulles: boolean;
  confirmerActionsSensibles: boolean;
}

const STORAGE_KEY = 'recrutement-ia-preferences-utilisateur';

const PREFERENCES_PAR_DEFAUT: UserPreferences = {
  langue: 'fr',
  taillePage: 20,
  formatDate: 'JJ/MM/AAAA',
  ouvertureDetails: 'page',
  fuseauHoraire: 'Africa/Tunis',
  pageParDefaut: 'dashboard',
  infobulles: true,
  confirmerActionsSensibles: true
};

export const LANGUES_DISPONIBLES: ReadonlyArray<{ id: LanguePreferee; label: string }> = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'English' },
  { id: 'ar', label: 'العربية' }
];

export const FORMATS_DATE_DISPONIBLES: ReadonlyArray<{ id: FormatDatePreferee; label: string }> = [
  { id: 'JJ/MM/AAAA', label: 'JJ/MM/AAAA' },
  { id: 'MM/JJ/AAAA', label: 'MM/JJ/AAAA' },
  { id: 'AAAA-MM-JJ', label: 'AAAA-MM-JJ' }
];

export const FUSEAUX_DISPONIBLES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'Africa/Tunis', label: '(GMT+01:00) Tunis' },
  { id: 'Europe/Paris', label: '(GMT+01:00) Paris' },
  { id: 'Europe/London', label: '(GMT+00:00) Londres' },
  { id: 'America/New_York', label: '(GMT-05:00) New York' }
];

export const PAGES_PAR_DEFAUT_DISPONIBLES: ReadonlyArray<{ id: PageParDefaut; label: string; route: string }> = [
  { id: 'dashboard', label: 'Dashboard', route: '/admin/dashboard' },
  { id: 'utilisateurs', label: 'Utilisateurs', route: '/admin/utilisateurs' },
  { id: 'recruteurs', label: 'Recruteurs', route: '/admin/recruteurs' },
  { id: 'statistiques', label: 'Statistiques', route: '/admin/statistiques' }
];

export const TAILLES_PAGE_DISPONIBLES: readonly number[] = [10, 20, 50, 100];

/**
 * Préférences générales de l'utilisateur (Admin > Paramètres > Préférences).
 * Suit exactement le même pattern que ThemeService / UiPreferencesService :
 * signal + persistance localStorage + une méthode `chargerPreferencesSauvegardees()`
 * appelée une fois au démarrage depuis App (voir app.ts).
 *
 * Portée honnête (voir NE PAS FAIRE de la demande) :
 * - `langue` est un réglage préparatoire : aucune traduction réelle n'existe
 *   encore dans l'application (pas de librairie i18n), donc changer cette
 *   valeur ne traduit pas l'interface — seule la préférence est enregistrée
 *   pour un futur système de traduction.
 * - `taillePage` est réellement consommée par les listes Candidats,
 *   Candidatures, Offres, Recruteurs (admin) et Notifications comme taille
 *   de page par défaut (voir `tailleAdaptee()`).
 * - `formatDate` / `fuseauHoraire` sont réellement appliqués via
 *   `formaterDate()`, utilisé par la page Notifications et par l'aperçu
 *   dynamique de cette page — implémentés avec l'API Intl native (aucune
 *   librairie de dates n'existe dans le projet).
 * - `ouvertureDetails` est réellement consommée par la liste Offres (seule
 *   liste disposant aujourd'hui d'une vraie page de détail + d'un panneau
 *   latéral fonctionnel) ; la valeur reste disponible pour les autres
 *   listes le jour où elles auront une page de détail.
 * - `pageParDefaut` est réellement appliquée par AuthService.routeParDefaut()
 *   pour le rôle ADMIN après connexion.
 */
@Injectable({
  providedIn: 'root'
})
export class PreferencesService {
  private readonly document = inject(DOCUMENT);

  private readonly preferencesSignal = signal<UserPreferences>({ ...PREFERENCES_PAR_DEFAUT });
  readonly preferences = this.preferencesSignal.asReadonly();

  readonly langue = computed(() => this.preferencesSignal().langue);
  readonly taillePage = computed(() => this.preferencesSignal().taillePage);
  readonly formatDate = computed(() => this.preferencesSignal().formatDate);
  readonly ouvertureDetails = computed(() => this.preferencesSignal().ouvertureDetails);
  readonly fuseauHoraire = computed(() => this.preferencesSignal().fuseauHoraire);
  readonly pageParDefaut = computed(() => this.preferencesSignal().pageParDefaut);
  readonly infobulles = computed(() => this.preferencesSignal().infobulles);
  readonly confirmerActionsSensibles = computed(() => this.preferencesSignal().confirmerActionsSensibles);

  /** Appelé une fois au démarrage de l'application (voir App, comme ThemeService.loadSavedTheme()). */
  chargerPreferencesSauvegardees(): void {
    const stockees = this.lirePreferencesStockees();
    this.preferencesSignal.set(stockees);
    this.appliquerAttributs(stockees);
  }

  definirLangue(langue: LanguePreferee): void {
    this.mettreAJour({ langue });
  }

  definirTaillePage(taillePage: number): void {
    this.mettreAJour({ taillePage });
  }

  definirFormatDate(formatDate: FormatDatePreferee): void {
    this.mettreAJour({ formatDate });
  }

  definirOuvertureDetails(ouvertureDetails: OuvertureDetails): void {
    this.mettreAJour({ ouvertureDetails });
  }

  definirFuseauHoraire(fuseauHoraire: string): void {
    this.mettreAJour({ fuseauHoraire });
  }

  definirPageParDefaut(pageParDefaut: PageParDefaut): void {
    this.mettreAJour({ pageParDefaut });
  }

  definirInfobulles(infobulles: boolean): void {
    this.mettreAJour({ infobulles });
  }

  definirConfirmerActionsSensibles(confirmerActionsSensibles: boolean): void {
    this.mettreAJour({ confirmerActionsSensibles });
  }

  /** Restaure toutes les préférences générales à leur valeur par défaut. */
  reinitialiser(): void {
    this.preferencesSignal.set({ ...PREFERENCES_PAR_DEFAUT });
    this.appliquerAttributs(PREFERENCES_PAR_DEFAUT);
    this.storage?.removeItem(STORAGE_KEY);
  }

  /**
   * Parmi les tailles de page qu'une liste propose réellement dans son
   * propre sélecteur, retourne celle qui se rapproche le plus de la
   * préférence enregistrée (évite d'imposer une valeur absente du
   * sélecteur de cette liste, ex. 50 sur une liste qui ne propose que
   * [5, 10, 20]).
   */
  tailleAdaptee(optionsDisponibles: readonly number[]): number {
    const voulue = this.taillePage();

    if (optionsDisponibles.includes(voulue)) {
      return voulue;
    }

    return optionsDisponibles.reduce(
      (meilleure, option) =>
        Math.abs(option - voulue) < Math.abs(meilleure - voulue) ? option : meilleure,
      optionsDisponibles[0]
    );
  }

  /** Route admin correspondant à la page d'accueil par défaut choisie. */
  routePourPageParDefaut(): string {
    const trouvee = PAGES_PAR_DEFAUT_DISPONIBLES.find(page => page.id === this.pageParDefaut());
    return trouvee?.route ?? '/admin/dashboard';
  }

  /**
   * Formate une date selon le format et le fuseau horaire choisis.
   * Implémenté avec l'API Intl native du navigateur (aucune librairie de
   * dates — date-fns/dayjs/luxon — n'existe dans ce projet).
   */
  formaterDate(valeur: string | Date | null | undefined, options: { avecHeure?: boolean } = {}): string {
    if (!valeur) {
      return 'Date non disponible';
    }

    const date = typeof valeur === 'string' ? new Date(valeur) : valeur;

    if (Number.isNaN(date.getTime())) {
      return 'Date non disponible';
    }

    const fuseau = this.fuseauHoraire();
    const parties = new Intl.DateTimeFormat('fr-FR', {
      timeZone: fuseau,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).formatToParts(date);

    const jour = parties.find(partie => partie.type === 'day')?.value ?? '01';
    const mois = parties.find(partie => partie.type === 'month')?.value ?? '01';
    const annee = parties.find(partie => partie.type === 'year')?.value ?? '1970';

    let dateFormatee: string;
    switch (this.formatDate()) {
      case 'MM/JJ/AAAA':
        dateFormatee = `${mois}/${jour}/${annee}`;
        break;
      case 'AAAA-MM-JJ':
        dateFormatee = `${annee}-${mois}-${jour}`;
        break;
      default:
        dateFormatee = `${jour}/${mois}/${annee}`;
    }

    if (!options.avecHeure) {
      return dateFormatee;
    }

    const heure = new Intl.DateTimeFormat('fr-FR', {
      timeZone: fuseau,
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);

    return `${dateFormatee} ${heure}`;
  }

  /** Exemple dynamique affiché sous le sélecteur de format de date. */
  exempleFormatDate(): string {
    return this.formaterDate(new Date());
  }

  private mettreAJour(partiel: Partial<UserPreferences>): void {
    const suivantes: UserPreferences = { ...this.preferencesSignal(), ...partiel };
    this.preferencesSignal.set(suivantes);
    this.appliquerAttributs(suivantes);
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(suivantes));
  }

  private appliquerAttributs(preferences: UserPreferences): void {
    this.document.documentElement.setAttribute('data-infobulles', preferences.infobulles ? 'on' : 'off');
  }

  private lirePreferencesStockees(): UserPreferences {
    const brut = this.storage?.getItem(STORAGE_KEY);

    if (!brut) {
      return { ...PREFERENCES_PAR_DEFAUT };
    }

    try {
      const analysees = JSON.parse(brut) as Partial<UserPreferences>;
      return { ...PREFERENCES_PAR_DEFAUT, ...analysees };
    } catch {
      return { ...PREFERENCES_PAR_DEFAUT };
    }
  }

  private get storage(): Storage | null {
    return this.document.defaultView?.localStorage ?? null;
  }
}
