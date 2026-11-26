import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type Densite = 'compact' | 'normal' | 'confortable';

const STORAGE_KEY_DENSITE = 'recrutement-ia-densite';
const STORAGE_KEY_ANIMATIONS = 'recrutement-ia-animations';
const DEFAULT_DENSITE: Densite = 'normal';

/**
 * Préférences d'interface globales (page Admin > Paramètres, onglet
 * Apparence) : densité de l'interface et activation des animations. Suit
 * exactement le même pattern que ThemeService (attribut sur <html>,
 * persistance localStorage, application immédiate sans rechargement) pour
 * rester cohérent avec le système de thèmes déjà en place.
 *
 * Respecte `prefers-reduced-motion` : quand l'utilisateur n'a jamais choisi
 * explicitement d'activer les animations et que son système demande de les
 * réduire, elles démarrent désactivées.
 */
@Injectable({
  providedIn: 'root'
})
export class UiPreferencesService {
  private readonly document = inject(DOCUMENT);

  private readonly prefereMouvementReduit =
    this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  private readonly densiteSignal = signal<Densite>(DEFAULT_DENSITE);
  private readonly animationsSignal = signal<boolean>(true);

  readonly densite = this.densiteSignal.asReadonly();
  readonly animationsActivees = this.animationsSignal.asReadonly();

  /** Appelé une fois au démarrage de l'application (voir App, comme ThemeService.loadSavedTheme()). */
  chargerPreferencesSauvegardees(): void {
    const densite = this.lireDensiteStockee();
    const animations = this.lireAnimationsStockees();

    this.densiteSignal.set(densite);
    this.animationsSignal.set(animations);
    this.appliquerDensite(densite);
    this.appliquerAnimations(animations);
  }

  definirDensite(densite: Densite): void {
    this.densiteSignal.set(densite);
    this.appliquerDensite(densite);
    this.storage?.setItem(STORAGE_KEY_DENSITE, densite);
  }

  definirAnimations(activees: boolean): void {
    this.animationsSignal.set(activees);
    this.appliquerAnimations(activees);
    this.storage?.setItem(STORAGE_KEY_ANIMATIONS, String(activees));
  }

  /** Restaure la densité et les animations à leur valeur par défaut (voir "Restaurer les paramètres d'apparence"). */
  reinitialiser(): void {
    this.storage?.removeItem(STORAGE_KEY_DENSITE);
    this.storage?.removeItem(STORAGE_KEY_ANIMATIONS);
    this.densiteSignal.set(DEFAULT_DENSITE);
    this.animationsSignal.set(!this.prefereMouvementReduit);
    this.appliquerDensite(DEFAULT_DENSITE);
    this.appliquerAnimations(!this.prefereMouvementReduit);
  }

  private appliquerDensite(densite: Densite): void {
    this.document.documentElement.setAttribute('data-densite', densite);
  }

  private appliquerAnimations(activees: boolean): void {
    this.document.documentElement.setAttribute('data-animations', activees ? 'on' : 'off');
  }

  private lireDensiteStockee(): Densite {
    const valeur = this.storage?.getItem(STORAGE_KEY_DENSITE);
    return valeur === 'compact' || valeur === 'confortable' ? valeur : DEFAULT_DENSITE;
  }

  private lireAnimationsStockees(): boolean {
    const valeur = this.storage?.getItem(STORAGE_KEY_ANIMATIONS);
    if (valeur === 'true') {
      return true;
    }
    if (valeur === 'false') {
      return false;
    }
    return !this.prefereMouvementReduit;
  }

  private get storage(): Storage | null {
    return this.document.defaultView?.localStorage ?? null;
  }
}
