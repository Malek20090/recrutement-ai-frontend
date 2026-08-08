import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
  selector: 'app-offre-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './offre-form.html',
  styleUrl: './offre-form.css'
})
export class OffreForm implements OnInit {

  offre: Offre = {
    titre: '',
    entreprise: '',
    lieu: '',
    salaire: '',
    description: ''
  };

  idOffre: number | null = null;

  modeModification = false;

  chargement = false;

  enregistrement = false;

  message = '';

  constructor(
    private offreService: OffreService,
    private route: ActivatedRoute,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {
      this.idOffre = Number(id);
      this.modeModification = true;
      this.chargerOffre();
    }
  }

  chargerOffre(): void {
    if (this.idOffre === null) {
      return;
    }

    this.chargement = true;
    this.message = '';

    this.offreService
      .getById(this.idOffre)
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

  enregistrer(): void {
    if (!this.formulaireValide()) {
      this.message =
        'Veuillez remplir correctement tous les champs';
      return;
    }

    this.enregistrement = true;
    this.message = '';

    if (
      this.modeModification &&
      this.idOffre !== null
    ) {
      this.modifier();
    } else {
      this.ajouter();
    }
  }

  private ajouter(): void {
    this.offreService
      .ajouter(this.offre)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/offres']);
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            "Erreur lors de l'ajout de l'offre";
        }
      });
  }

  private modifier(): void {
    if (this.idOffre === null) {
      this.enregistrement = false;
      return;
    }

    this.offreService
      .modifier(
        this.idOffre,
        this.offre
      )
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/offres']);
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            'Erreur lors de la modification';
        }
      });
  }

  private formulaireValide(): boolean {
    return Boolean(
      this.offre.titre.trim() &&
      this.offre.entreprise.trim() &&
      this.offre.lieu.trim() &&
      this.offre.salaire.trim() &&
      this.offre.description.trim()
    );
  }
}
