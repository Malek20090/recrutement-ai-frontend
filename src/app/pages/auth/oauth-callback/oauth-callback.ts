import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';

/**
 * Page de retour du flux OAuth2 (Google / Facebook). Le backend redirige le
 * navigateur ici avec soit `?code=...` (succes : code opaque a echanger
 * contre une vraie session), soit `?error=...` (echec cote fournisseur ou
 * cote backend).
 */
@Component({
  selector: 'app-oauth-callback',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink
  ],
  templateUrl: './oauth-callback.html',
  styleUrl: './oauth-callback.css'
})
export class OauthCallback implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  chargement = true;
  erreur: string | null = null;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const code = params.get('code');
    const erreurFournisseur = params.get('error');

    if (erreurFournisseur) {
      this.chargement = false;
      this.erreur = 'La connexion a ete annulee ou refusee par le fournisseur.';
      return;
    }

    if (!code) {
      this.chargement = false;
      this.erreur = 'Code de connexion manquant. Veuillez reessayer depuis la page de connexion.';
      return;
    }

    this.authService.exchangeOAuthCode(code)
      .pipe(finalize(() => {
        this.chargement = false;
      }))
      .subscribe({
        next: session => {
          void this.router.navigateByUrl(
            this.authService.routeParDefaut(session.utilisateur.role)
          );
        },
        error: () => {
          this.erreur = 'Impossible de finaliser la connexion. Veuillez reessayer.';
        }
      });
  }
}
