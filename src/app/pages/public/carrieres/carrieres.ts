import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { PublicCarrieresService } from '../../../core/services/public-carrieres.service';
import {
  PublicEntreprise,
  PublicOffre
} from '../../../shared/models/public-carrieres.model';
import { environment } from '../../../../environments/environment';

/**
 * Fonctionnalité ajoutée : page publique "Carrières", accessible sans
 * connexion (comme une vraie page carrières d'entreprise). Elle n'affiche
 * que ce que PublicCarrieresService renvoie côté backend (entreprise
 * active + ses offres actives) — rien n'est inventé. Le bouton "Postuler"
 * s'adapte à l'état de connexion : un candidat connecté est envoyé vers la
 * fiche offre authentifiée pour postuler réellement, tout autre visiteur
 * est invité à créer un compte candidat.
 */
@Component({
  selector: 'app-carrieres',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './carrieres.html',
  styleUrl: './carrieres.css'
})
export class Carrieres implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly publicCarrieresService = inject(PublicCarrieresService);
  private readonly authService = inject(AuthService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  entreprise: PublicEntreprise | null = null;
  offres: PublicOffre[] = [];

  chargement = true;
  erreur: string | null = null;
  entrepriseId: number | null = null;

  readonly estConnecte = this.authService.estConnecte;
  readonly role = this.authService.role;

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('entrepriseId');
    const id = idParam ? Number(idParam) : NaN;

    if (!idParam || Number.isNaN(id)) {
      this.erreur = 'Cette page carrières est introuvable.';
      this.chargement = false;
      return;
    }

    this.entrepriseId = id;
    this.charger(id);
  }

  private charger(entrepriseId: number): void {
    this.chargement = true;
    this.erreur = null;

    forkJoin({
      entreprise: this.publicCarrieresService.getEntreprise(entrepriseId).pipe(
        catchError(() => of(null))
      ),
      offres: this.publicCarrieresService.getOffres(entrepriseId).pipe(
        catchError(() => of([] as PublicOffre[]))
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ entreprise, offres }) => {
        if (!entreprise) {
          this.erreur = "Cette page carrières n'est pas disponible.";
          return;
        }

        this.entreprise = entreprise;
        this.offres = offres;
      });
  }

  logoUrlComplete(logoUrl: string | null): string | null {
    if (!logoUrl) {
      return null;
    }

    return logoUrl.startsWith('http') || logoUrl.startsWith('data:')
      ? logoUrl
      : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUrl}`;
  }

  initiale(nom: string | undefined): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  salaireAffiche(offre: PublicOffre): string | null {
    if (offre.salaireMin && offre.salaireMax) {
      return `${this.formatMontant(offre.salaireMin)} – ${this.formatMontant(offre.salaireMax)}`;
    }

    if (offre.salaireMin) {
      return `À partir de ${this.formatMontant(offre.salaireMin)}`;
    }

    if (offre.salaireMax) {
      return `Jusqu'à ${this.formatMontant(offre.salaireMax)}`;
    }

    return null;
  }

  private formatMontant(valeur: number): string {
    return `${Math.round(valeur).toLocaleString('fr-FR')} DT`;
  }

  formatDate(value: string | null): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  /**
   * Un candidat connecté est envoyé vers la fiche offre authentifiée, où il
   * peut réellement postuler. Tout autre visiteur (non connecté, ou connecté
   * avec un autre rôle) est invité à créer un compte candidat.
   */
  peutPostulerDirectement(): boolean {
    return this.estConnecte() && this.role() === 'CANDIDAT';
  }

  readonly trackByOffre = (index: number, offre: PublicOffre): number => offre.id ?? index;
}
