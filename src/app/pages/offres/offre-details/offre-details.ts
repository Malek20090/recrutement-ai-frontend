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
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import {
  OffreService
} from '../../../core/services/offre.service';
import {
  CandidatureService
} from '../../../core/services/candidature.service';

import {
  Offre
} from '../../../shared/components/models/offre.model';
import {
  Candidature,
  StatutCandidature
} from '../../../shared/models/candidature.model';
import { environment } from '../../../../environments/environment';

const STATUT_LABELS: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

@Component({
  selector: 'app-offre-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './offre-details.html',
  styleUrl: './offre-details.css'
})
export class OffreDetails implements OnInit {

  offre: Offre | null = null;
  candidatures: Candidature[] = [];

  chargement = false;
  introuvable = false;
  message = '';

  readonly statuts: StatutCandidature[] = [
    'NOUVELLE', 'PRESELECTIONNEE', 'ENTRETIEN', 'ACCEPTEE', 'REFUSEE'
  ];

  statutEnCoursId: number | null = null;

  constructor(
    private offreService: OffreService,
    private candidatureService: CandidatureService,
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
      this.introuvable = true;
      return;
    }

    this.chargement = true;
    this.message = '';

    forkJoin({
      offre: this.offreService.getById(id).pipe(catchError(() => of(null))),
      candidatures: this.candidatureService.getByOffre(id).pipe(catchError(() => of([] as Candidature[])))
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ offre, candidatures }) => {
        if (!offre) {
          this.introuvable = true;
          return;
        }

        this.offre = offre;
        this.candidatures = candidatures;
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

  changerStatutCandidature(candidature: Candidature, statut: StatutCandidature): void {
    if (typeof candidature.id !== 'number') {
      return;
    }

    this.statutEnCoursId = candidature.id;

    this.candidatureService.modifierStatut(candidature.id, statut)
      .pipe(
        finalize(() => {
          this.statutEnCoursId = null;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe({
        next: resultat => {
          this.candidatures = this.candidatures.map(item =>
            item.id === candidature.id ? resultat : item
          );
        },
        error: erreur => {
          console.error(erreur);
          this.message = 'Erreur lors de la mise à jour du statut';
        }
      });
  }

  statutLabel(statut: StatutCandidature): string {
    return STATUT_LABELS[statut] ?? statut;
  }

  statutClass(statut: StatutCandidature): string {
    return statut.toLocaleLowerCase('fr-FR');
  }

  formaterSalaire(): string {
    if (!this.offre) {
      return 'Salaire non précisé';
    }

    if (this.offre.salaireMin && this.offre.salaireMax) {
      return `${this.offre.salaireMin.toLocaleString('fr-FR')} – ${this.offre.salaireMax.toLocaleString('fr-FR')} TND/an`;
    }

    return this.offre.salaire?.trim() ? `${this.offre.salaire} TND/an` : 'Salaire non précisé';
  }

  labelModeTravail(mode: string | null | undefined): string {
    const labels: Record<string, string> = {
      SUR_SITE: 'Sur site',
      HYBRIDE: 'Hybride',
      REMOTE: 'Télétravail'
    };
    return mode ? (labels[mode] ?? mode) : '';
  }

  initiale(nom: string): string {
    return nom?.trim()?.[0]?.toLocaleUpperCase('fr-FR') ?? '?';
  }

  private readonly logosEnEchec = new Set<string>();

  logoDisponible(nom: string): boolean {
    return nom?.trim().length >= 3 && !this.logosEnEchec.has(nom);
  }

  logoEchoue(nom: string): void {
    this.logosEnEchec.add(nom);
  }

  logoAffiche(): string | null {
    if (!this.offre) {
      return null;
    }

    const logoUploade = this.offre.entrepriseInfo?.logoUrl;
    if (logoUploade) {
      return logoUploade.startsWith('http') || logoUploade.startsWith('data:')
        ? logoUploade
        : `${environment.apiBaseUrl.replace(/\/api$/, '')}${logoUploade}`;
    }

    return this.logoDisponible(this.offre.entreprise) ? this.logoClearbit(this.offre.entreprise) : null;
  }

  private logoClearbit(nom: string): string {
    const sansAccents = nom.trim().toLocaleLowerCase('fr-FR').normalize('NFD');
    let domaine = '';

    for (const caractere of sansAccents) {
      const code = caractere.charCodeAt(0);
      const estMarqueCombinatoire = code >= 0x0300 && code <= 0x036f;

      if (!estMarqueCombinatoire && /[a-z0-9]/.test(caractere)) {
        domaine += caractere;
      }
    }

    return `https://logo.clearbit.com/${domaine}.com?size=80`;
  }

  get candidaturesEnCours(): number {
    return this.candidatures.filter(
      candidature => candidature.statut !== 'ACCEPTEE' && candidature.statut !== 'REFUSEE'
    ).length;
  }
}
