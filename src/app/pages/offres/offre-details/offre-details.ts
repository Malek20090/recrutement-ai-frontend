import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';
import { finalize } from 'rxjs';

import {
  OffreService
} from '../../../core/services/offre.service';

import {
  Offre
} from '../../../shared/components/models/offre.model';

@Component({
  selector: 'app-offre-details',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink
  ],
  templateUrl: './offre-details.html',
  styleUrl: './offre-details.css'
})
export class OffreDetails implements OnInit {

  offre: Offre | null = null;

  chargement = false;

  message = '';

  constructor(
    private offreService: OffreService,
    private route: ActivatedRoute,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.chargerOffre();
  }

  chargerOffre(): void {
    const id = Number(
      this.route.snapshot.paramMap.get('id')
    );

    if (!id) {
      this.message = 'Offre introuvable';
      return;
    }

    this.chargement = true;
    this.message = '';

    this.offreService
      .getById(id)
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: data => {
          this.offre = data;
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            'Impossible de charger cette offre';
        }
      });
  }

  supprimer(): void {
    if (this.offre?.id === undefined) {
      return;
    }

    const confirmation = confirm(
      `Supprimer l'offre "${this.offre.titre}" ?`
    );

    if (!confirmation) {
      return;
    }

    this.offreService
      .supprimer(this.offre.id)
      .subscribe({
        next: () => {
          this.router.navigate(['/offres']);
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            'Erreur lors de la suppression';
        }
      });
  }
}
