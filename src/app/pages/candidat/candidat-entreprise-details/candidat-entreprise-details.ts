import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { EntrepriseService } from '../../../core/services/entreprise.service';
import {
  EntrepriseDetail,
  EntrepriseOffre
} from '../../../shared/models/entreprise.model';

@Component({
  selector: 'app-candidat-entreprise-details',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './candidat-entreprise-details.html',
  styleUrl: './candidat-entreprise-details.css'
})
export class CandidatEntrepriseDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly entrepriseService = inject(EntrepriseService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  entreprise: EntrepriseDetail | null = null;
  offres: EntrepriseOffre[] = [];

  chargement = true;
  introuvable = false;
  suiviEnCours = false;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!id) {
      this.introuvable = true;
      this.chargement = false;
      return;
    }

    this.charger(id);
  }

  private charger(id: number): void {
    this.chargement = true;

    forkJoin({
      entreprise: this.entrepriseService.getById(id).pipe(catchError(() => of(null))),
      offres: this.entrepriseService.getOffres(id).pipe(catchError(() => of([] as EntrepriseOffre[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ entreprise, offres }) => {
        if (!entreprise) {
          this.introuvable = true;
          return;
        }

        this.entreprise = entreprise;
        this.offres = offres;
      });
  }

  toggleSuivre(): void {
    if (!this.entreprise || this.suiviEnCours) {
      return;
    }

    const id = this.entreprise.id;
    const etaitSuivie = this.entreprise.suivie;
    const action = etaitSuivie
      ? this.entrepriseService.neplusSuivre(id)
      : this.entrepriseService.suivre(id);

    this.suiviEnCours = true;
    this.entreprise.suivie = !etaitSuivie;

    action
      .pipe(
        finalize(() => {
          this.suiviEnCours = false;
          this.changeDetector.detectChanges();
        }),
        catchError(() => {
          if (this.entreprise) {
            this.entreprise.suivie = etaitSuivie;
          }
          return of(void 0);
        })
      )
      .subscribe();
  }

  allerOffres(): void {
    if (this.entreprise) {
      this.router.navigate(['/candidat/offres'], { queryParams: { entreprise: this.entreprise.nom } });
    }
  }

  logoUrl(): string | null {
    return this.entreprise ? this.entrepriseService.resoudreLogoUrl(this.entreprise.logoUrl) : null;
  }

  initiale(): string {
    return this.entreprise?.nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private logoEnEchec = false;

  logoDisponible(): boolean {
    return !!this.logoUrl() && !this.logoEnEchec;
  }

  logoEchoue(): void {
    this.logoEnEchec = true;
  }

  formaterSalaire(offre: EntrepriseOffre): string {
    if (offre.salaireMin && offre.salaireMax) {
      return `${offre.salaireMin.toLocaleString('fr-FR')} – ${offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return offre.salaire ? `${offre.salaire} TND/an` : 'Salaire non précisé';
  }

  labelModeTravail(mode: string | null | undefined): string {
    const labels: Record<string, string> = {
      SUR_SITE: 'Sur site',
      HYBRIDE: 'Hybride',
      REMOTE: 'Télétravail'
    };

    return mode ? (labels[mode] ?? mode) : '';
  }
}
