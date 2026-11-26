import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  inject
} from '@angular/core';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';

type EtatQrAuthScan =
  | 'chargement'
  | 'confirmation'
  | 'approuve'
  | 'refuse'
  | 'erreur';

/**
 * Page ouverte sur l'appareil qui SCANNE le QR Code (deja connecte). L'URL
 * encodee dans le QR Code pointe ici avec ?sessionId=...&token=....
 */
@Component({
  selector: 'app-qr-auth-scan',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './qr-auth-scan.html',
  styleUrl: './qr-auth-scan.css'
})
export class QrAuthScan implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  etat: EtatQrAuthScan = 'chargement';
  erreur: string | null = null;
  chargementAction = false;

  private sessionId: string | null = null;
  private token: string | null = null;

  ngOnInit(): void {
    this.sessionId = this.route.snapshot.queryParamMap.get('sessionId');
    this.token = this.route.snapshot.queryParamMap.get('token');

    if (!this.sessionId || !this.token) {
      this.etat = 'erreur';
      this.erreur = 'Ce lien QR Code est invalide ou incomplet.';
      return;
    }

    if (!this.authService.estConnecte()) {
      void this.router.navigate(['/login'], {
        queryParams: { retour: this.router.url }
      });
      return;
    }

    this.etat = 'confirmation';
  }

  approuver(): void {
    if (!this.sessionId || !this.token || this.chargementAction) {
      return;
    }

    this.chargementAction = true;

    this.authService.approveQrSession(this.sessionId, this.token)
      .pipe(finalize(() => {
        this.chargementAction = false;
      }))
      .subscribe({
        next: () => {
          this.etat = 'approuve';
        },
        error: () => {
          this.etat = 'erreur';
          this.erreur = "Impossible d'approuver cette connexion (session expiree ou invalide).";
        }
      });
  }

  refuser(): void {
    if (!this.sessionId || this.chargementAction) {
      return;
    }

    this.chargementAction = true;

    this.authService.rejectQrSession(this.sessionId)
      .pipe(finalize(() => {
        this.chargementAction = false;
      }))
      .subscribe({
        next: () => {
          this.etat = 'refuse';
        },
        error: () => {
          this.etat = 'refuse';
        }
      });
  }
}
