import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  OnDestroy,
  Output,
  ViewChild,
  inject
} from '@angular/core';
import { Subscription, finalize } from 'rxjs';

import { QrAuthSession } from '../../../core/models/qr-auth-session.model';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-qr-auth-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qr-auth-modal.html',
  styleUrl: './qr-auth-modal.css'
})
export class QrAuthModal implements AfterViewInit, OnDestroy {
  @Output() readonly closeModal = new EventEmitter<void>();
  @Output() readonly authenticated = new EventEmitter<string>();
  @ViewChild('modalPanel') private readonly modalPanel?: ElementRef<HTMLElement>;

  private readonly authService = inject(AuthService);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private statusTimer: ReturnType<typeof setInterval> | null = null;
  private statusSubscription?: Subscription;

  session: QrAuthSession | null = null;
  chargement = false;
  erreur: string | null = null;
  remainingSeconds = 0;
  qrCells: boolean[] = [];

  ngAfterViewInit(): void {
    setTimeout(() => this.modalPanel?.nativeElement.focus());
    this.regenerer();
  }

  ngOnDestroy(): void {
    this.stopTimers();
    this.statusSubscription?.unsubscribe();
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
    this.qrCells = [];

    this.authService.createQrSession()
      .pipe(finalize(() => {
        this.chargement = false;
      }))
      .subscribe({
        next: session => {
          this.session = session;
          this.qrCells = this.genererApercu(session.signedUrl ?? session.qrPayload ?? session.id);
          this.actualiserTempsRestant();
          this.startTimers();
        },
        error: () => {
          this.erreur = 'Session QR indisponible. Configurez POST /api/auth/qr/session cote backend.';
        }
      });
  }

  fermer(): void {
    this.closeModal.emit();
  }

  trackByIndex(index: number): number {
    return index;
  }

  get statutLibelle(): string {
    if (!this.session) {
      return 'En attente';
    }

    switch (this.session.status) {
      case 'SUCCESS':
        return 'Reussi';
      case 'EXPIRED':
        return 'Expire';
      case 'FAILED':
        return 'Echec';
      default:
        return 'En attente';
    }
  }

  get qrPayloadCourt(): string {
    const payload = this.session?.signedUrl ?? this.session?.qrPayload ?? this.session?.id ?? '';

    return payload.length > 74 ? `${payload.slice(0, 74)}...` : payload;
  }

  get peutScanner(): boolean {
    return Boolean(this.session?.signedUrl || this.session?.qrPayload);
  }

  private startTimers(): void {
    this.countdownTimer = setInterval(() => this.actualiserTempsRestant(), 1000);
    this.statusTimer = setInterval(() => this.verifierStatut(), 2800);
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
    this.statusSubscription = this.authService.getQrSessionStatus(this.session.id)
      .subscribe({
        next: status => {
          if (!this.session) {
            return;
          }

          this.session = {
            ...this.session,
            status: status.status
          };

          if (status.status === 'SUCCESS') {
            this.stopTimers();
            this.authenticated.emit(status.redirectUrl ?? '/login');
          }

          if (status.status === 'EXPIRED' || status.status === 'FAILED') {
            this.stopTimers();
          }
        },
        error: () => {
          this.erreur = 'Impossible de suivre le statut QR pour le moment.';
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

  private genererApercu(seed: string): boolean[] {
    const cells: boolean[] = [];
    let hash = 0;

    for (let index = 0; index < seed.length; index += 1) {
      hash = ((hash << 5) - hash + seed.charCodeAt(index)) | 0;
    }

    for (let index = 0; index < 144; index += 1) {
      const row = Math.floor(index / 12);
      const column = index % 12;
      const finder =
        (row < 4 && column < 4) ||
        (row < 4 && column > 7) ||
        (row > 7 && column < 4);

      cells.push(finder || ((hash + index * 17 + row * column) % 5 < 2));
    }

    return cells;
  }
}
