import { CommonModule, DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  Output,
  ViewChild,
  inject
} from '@angular/core';

import { environment } from '../../../../environments/environment';

interface GrecaptchaApi {
  ready: (callback: () => void) => void;
  render: (
    container: HTMLElement,
    parameters: {
      sitekey: string;
      theme?: 'light' | 'dark';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaApi;
  }
}

const SCRIPT_ID = 'recaptcha-api-script';

/**
 * Widget reCAPTCHA v2 ("case a cocher") reutilisable. Charge dynamiquement
 * le script officiel Google, puis rend le widget via `grecaptcha.render`.
 * Les callbacks du script externe sont executees hors de la zone Angular,
 * donc systematiquement re-injectees via NgZone.run(...) pour garantir que
 * la detection de changement se declenche (meme lecon que le crash NG0100
 * rencontre avec le QR Code : un mutateur d'etat asynchrone hors-zone doit
 * etre resynchronise explicitement).
 *
 * Tant qu'aucune cle n'est configuree (environment.recaptchaSiteKey vide),
 * affiche une case a cocher de secours en mode "developpement" pour ne pas
 * bloquer completement l'inscription.
 */
@Component({
  selector: 'app-recaptcha',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './recaptcha.html',
  styleUrl: './recaptcha.css'
})
export class Recaptcha implements AfterViewInit, OnDestroy {
  @Input() theme: 'light' | 'dark' = 'dark';

  @Output() readonly verified = new EventEmitter<string>();
  @Output() readonly expired = new EventEmitter<void>();
  @Output() readonly errored = new EventEmitter<void>();

  @ViewChild('widgetContainer')
  private readonly widgetContainer?: ElementRef<HTMLDivElement>;

  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);

  private static scriptLoadingPromise: Promise<void> | null = null;
  private widgetId: number | null = null;
  private detruit = false;

  readonly siteKeyConfigured = Boolean(environment.recaptchaSiteKey);

  chargementEchoue = false;
  devModeValide = false;

  ngAfterViewInit(): void {
    if (!this.siteKeyConfigured) {
      return;
    }

    this.chargerScript()
      .then(() => this.afficherWidget())
      .catch(() => {
        this.zone.run(() => {
          this.chargementEchoue = true;
        });
      });
  }

  ngOnDestroy(): void {
    this.detruit = true;
  }

  /**
   * Case a cocher de secours, utilisee uniquement quand aucune cle
   * reCAPTCHA n'est configuree, pour ne pas bloquer entierement
   * l'inscription pendant que la vraie cle n'est pas encore disponible.
   */
  basculerModeDeveloppement(coche: boolean): void {
    this.devModeValide = coche;

    if (coche) {
      this.verified.emit('development-captcha-placeholder');
    } else {
      this.expired.emit();
    }
  }

  reinitialiser(): void {
    this.devModeValide = false;

    const win = this.document.defaultView;

    if (this.widgetId !== null && win?.grecaptcha) {
      win.grecaptcha.reset(this.widgetId);
    }
  }

  private chargerScript(): Promise<void> {
    const win = this.document.defaultView;

    if (win?.grecaptcha?.render) {
      return Promise.resolve();
    }

    if (Recaptcha.scriptLoadingPromise) {
      return Recaptcha.scriptLoadingPromise;
    }

    Recaptcha.scriptLoadingPromise = new Promise<void>((resolve, reject) => {
      const attendrePret = (): void => {
        const view = this.document.defaultView;

        if (view?.grecaptcha) {
          view.grecaptcha.ready(() => resolve());
        } else {
          reject(new Error('grecaptcha indisponible apres chargement du script.'));
        }
      };

      const existing = this.document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

      if (existing) {
        existing.addEventListener('load', attendrePret);
        existing.addEventListener('error', () => reject(new Error('Echec du chargement de reCAPTCHA.')));
        return;
      }

      const script = this.document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://www.google.com/recaptcha/api.js?hl=fr';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', attendrePret);
      script.addEventListener('error', () => reject(new Error('Echec du chargement de reCAPTCHA.')));
      this.document.head.appendChild(script);
    });

    return Recaptcha.scriptLoadingPromise;
  }

  private afficherWidget(): void {
    if (this.detruit) {
      return;
    }

    const win = this.document.defaultView;

    if (!win?.grecaptcha?.render || !this.widgetContainer?.nativeElement) {
      this.zone.run(() => {
        this.chargementEchoue = true;
      });
      return;
    }

    this.widgetId = win.grecaptcha.render(this.widgetContainer.nativeElement, {
      sitekey: environment.recaptchaSiteKey,
      theme: this.theme,
      callback: (token: string) => this.zone.run(() => this.verified.emit(token)),
      'expired-callback': () => this.zone.run(() => this.expired.emit()),
      'error-callback': () => this.zone.run(() => this.errored.emit())
    });
  }
}
