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
  CandidatService
} from '../../../core/services/candidat.service';

import {
  Candidat
} from '../../../shared/models/candidat.model';

@Component({
  selector: 'app-candidat-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './candidat-form.html',
  styleUrl: './candidat-form.css'
})
export class CandidatForm implements OnInit {

  candidat: Candidat = {
    nom: '',
    prenom: '',
    email: '',
    telephone: ''
  };

  idCandidat: number | null = null;

  modeModification = false;

  chargement = false;

  enregistrement = false;

  message = '';

  constructor(
    private candidatService: CandidatService,
    private route: ActivatedRoute,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {
      this.idCandidat = Number(id);
      this.modeModification = true;
      this.chargerCandidat();
    }
  }

  chargerCandidat(): void {
    if (this.idCandidat === null) {
      return;
    }

    this.chargement = true;
    this.message = '';

    this.candidatService
      .getById(this.idCandidat)
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: data => {
          this.candidat = data;
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            'Impossible de charger ce candidat';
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
      this.idCandidat !== null
    ) {
      this.modifier();
    } else {
      this.ajouter();
    }
  }

  private ajouter(): void {
    this.candidatService
      .ajouter(this.candidat)
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(
            ['/candidats'],
            {
              state: {
                notification:
                  'Candidat ajouté avec succès'
              }
            }
          );
        },
        error: erreur => {
          console.error(erreur);

          this.message =
            "Erreur lors de l'ajout du candidat";
        }
      });
  }

  private modifier(): void {
    if (this.idCandidat === null) {
      this.enregistrement = false;
      return;
    }

    this.candidatService
      .modifier(
        this.idCandidat,
        this.candidat
      )
      .pipe(
        finalize(() => {
          this.enregistrement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(
            ['/candidats'],
            {
              state: {
                notification:
                  'Candidat modifié avec succès'
              }
            }
          );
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
      this.candidat.nom.trim() &&
      this.candidat.prenom.trim() &&
      this.candidat.email.trim() &&
      this.candidat.telephone.trim()
    );
  }
}
