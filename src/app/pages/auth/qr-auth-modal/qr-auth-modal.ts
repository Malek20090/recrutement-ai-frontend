import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  inject
} from '@angular/core';
import { Subscription, finalize } from 'rxjs';
import * as QRCode from 'qrcode';

import { QrAuthSession } from '../../../core/models/qr-auth-session.model';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-qr-auth-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qr-auth-modal.html',
  styleUrl: './qr-auth-modal.css'
})
export class QrAuthModal implements OnInit, AfterViewInit, OnDestroy {
  @Output() readonly closeModal = new EventEmitter<void>();
  @Output() readonly authenticated = new EventEmitter<string>();
  @ViewChild('modalPanel') private readonly modalPanel?: ElementRef<HTMLElement>;

  private readonly authService = inject(AuthService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private statusTimer: ReturnType<typeof setInterval> | null = null;
  private statusSubscription?: Subscription;
  private exchangeToken: string | null = null;

  session: QrAuthSession | null = null;
  chargement = false;
  erreur: string | null = null;
  remainingSeconds = 0;
  qrImageDataUrl: string | null = null;

  private detruit = false;

  ngOnInit(): void {
    this.regenerer();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.modalPanel?.nativeElement.focus());
  }

  ngOnDestroy(): void {
    this.detruit = true;
    this.stopTimers();
    this.statusSubscription?.unsubscribe();
  }

  /**
   * Force la synchronisation immediate de la vue apres une mutation d'etat
   * declenchee de maniere asynchrone (reponse HTTP, resolution de promesse,
   * minuteur), afin d'eviter tout ExpressionChangedAfterItHasBeenCheckedError
   * (NG0100) provoque par un cycle de detection differe. Ignore l'appel si le
   * composant a deja ete detruit entre-temps (fermeture du modal pendant une
   * operation asynchrone en cours).
   */
  private synchroniserVue(): void {
    if (this.detruit) {
      return;
    }

    try {
      this.changeDetectorRef.detectChanges();
    } catch {
      // La vue a pu etre detruite entre le test ci-dessus et cet appel ;
      // rien d'autre a faire dans ce cas.
    }
  }

  @HostListener('document:keydown.escape')
  fermerAvecEscape(): void {
    this.fermer();
  }

  regenerer(): void {
    this.stopTimers();
    this.statusSubscription?.unsubscribe();
    this.chargement = true;
    this.erreur = null;
    this.session = null;
    this.qrImageDataUrl = null;
    this.exchangeToken = null;

    this.authService.createQrSession()
      .pipe(finalize(() => {
        this.chargement = false;
        this.synchroniserVue();
      }))
      .subscribe({
        next: session => {
          this.session = session;
          this.exchangeToken = this.extraireToken(session.qrCodeUrl);
          this.actualiserTempsRestant();
          this.startTimers();
          this.genererImageQr(session.qrCodeUrl);
        },
        error: () => {
          this.erreur = 'Session QR indisponible. Reessayez dans quelques instants.';
          this.synchroniserVue();
        }
      });
  }

  fermer(): void {
    this.closeModal.emit();
  }

  get statutLibelle(): string {
    if (!this.session) {
      return 'En attente';
    }

    switch (this.session.status) {
      case 'APPROVED':
        return 'Approuve, connexion...';
      case 'CONSUMED':
        return 'Connecte';
      case 'EXPIRED':
        return 'Expire';
      case 'REJECTED':
        return 'Refuse';
      default:
        return 'En attente de scan';
    }
  }

  get estTermine(): boolean {
    return Boolean(
      this.session &&
      (this.session.status === 'EXPIRED' || this.session.status === 'REJECTED')
    );
  }

  private startTimers(): void {
    this.countdownTimer = setInterval(() => {
      this.actualiserTempsRestant();
      this.synchroniserVue();
    }, 1000);
    this.statusTimer = setInterval(() => this.verifierStatut(), 2500);
  }

  private stopTimers(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }

    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
  }

  private verifierStatut(): void {
    if (!this.session || this.session.status !== 'PENDING') {
      return;
    }

    this.statusSubscription?.unsubscribe();
    this.statusSubscription = this.authService.getQrSessionStatus(this.session.sessionId)
      .subscribe({
        next: session => {
          if (!this.session) {
            return;
          }

          this.session = session;

          if (session.status === 'APPROVED') {
            this.stopTimers();
            this.echangerToken();
          }

          if (session.status === 'EXPIRED' || session.status === 'REJECTED') {
            this.stopTimers();
          }

          this.synchroniserVue();
        },
        error: () => {
          this.erreur = 'Impossible de suivre le statut QR pour le moment.';
          this.synchroniserVue();
        }
      });
  }

  private echangerToken(): void {
    if (!this.session || !this.exchangeToken) {
      this.erreur = 'Session QR invalide.';
      return;
    }

    this.chargement = true;

    this.authService.exchangeQrSession(this.session.sessionId, this.exchangeToken)
      .pipe(finalize(() => {
        this.chargement = false;
        this.synchroniserVue();
      }))
      .subscribe({
        next: () => {
          this.authenticated.emit(this.authService.routeParDefaut());
        },
        error: () => {
          this.erreur = 'Impossible de finaliser la connexion via QR Code.';
          this.synchroniserVue();
        }
      });
  }

  private actualiserTempsRestant(): void {
    if (!this.session) {
      this.remainingSeconds = 0;
      return;
    }

    const expiresAt = new Date(this.session.expiresAt).getTime();
    this.remainingSeconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));

    if (this.remainingSeconds === 0 && this.session.status === 'PENDING') {
      this.session = {
        ...this.session,
        status: 'EXPIRED'
      };
      this.stopTimers();
    }
  }

  private extraireToken(qrCodeUrl: string): string | null {
    try {
      return new URL(qrCodeUrl).searchParams.get('token');
    } catch {
      return null;
    }
  }

  /**
   * Retourne la fonction toDataURL de la librairie "qrcode", quelle que soit
   * la forme exacte prise par le module CommonJS une fois importe via
   * `import * as QRCode from 'qrcode'` (le bundler peut exposer les
   * fonctions directement sur l'espace de noms, ou seulement sous
   * `.default`, selon l'interop ESM/CommonJS utilisee). Sans ce filet,
   * un mauvais mapping fait planter silencieusement la generation du QR
   * Code (l'appel leve une TypeError avant meme que le .then/.catch ne
   * soit attache).
   */
  private resoudreToDataUrl(): typeof QRCode.toDataURL {
    const module = QRCode as unknown as {
      toDataURL?: typeof QRCode.toDataURL;
      default?: { toDataURL?: typeof QRCode.toDataURL };
    };

    const fn = module.toDataURL ?? module.default?.toDataURL;

    if (typeof fn !== 'function') {
      throw new Error('La fonction QRCode.toDataURL est introuvable.');
    }

    return fn;
  }

  private genererImageQr(qrCodeUrl: string): void {
    try {
      const toDataURL = this.resoudreToDataUrl();

      toDataURL(qrCodeUrl, { margin: 1, width: 240 })
        .then(dataUrl => {
          this.qrImageDataUrl = dataUrl;
          this.synchroniserVue();
        })
        .catch(() => {
          this.erreur = 'Impossible de generer l\'image du QR Code.';
          this.synchroniserVue();
        });
    } catch {
      this.erreur = 'Impossible de generer l\'image du QR Code.';
      this.synchroniserVue();
    }
  }
}
