import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  finalize,
  forkJoin,
  of
} from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AuthService } from '../../../core/services/auth.service';
import { CandidatureService } from '../../../core/services/candidature.service';
import { OffreService } from '../../../core/services/offre.service';
import { Candidature, StatutCandidature } from '../../../shared/models/candidature.model';
import { Offre } from '../../../shared/components/models/offre.model';
import { StatCard } from '../../../shared/components/stat-card/stat-card';

const STATUT_LABELS: Record<StatutCandidature, string> = {
  NOUVELLE: 'Nouvelle',
  PRESELECTIONNEE: 'Présélectionnée',
  ENTRETIEN: 'Entretien',
  ACCEPTEE: 'Acceptée',
  REFUSEE: 'Refusée'
};

@Component({
  selector: 'app-candidat-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, StatCard],
  templateUrl: './candidat-dashboard.html',
  styleUrl: './candidat-dashboard.css'
})
export class CandidatDashboard implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly candidatureService = inject(CandidatureService);
  private readonly offreService = inject(OffreService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly utilisateur = this.authService.utilisateur;

  mesCandidatures: Candidature[] = [];
  offresActives: Offre[] = [];
  chargement = false;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;

    forkJoin({
      candidatures: this.candidatureService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as Candidature[]);
        })
      ),
      offres: this.offreService.getAll().pipe(
        catchError(erreur => {
          console.error(erreur);
          return of([] as Offre[]);
        })
      )
    })
      .pipe(
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(({ candidatures, offres }) => {
        const monEmail = (this.utilisateur()?.email ?? '').toLocaleLowerCase('fr-FR');

        this.mesCandidatures = candidatures.filter(
          candidature =>
            candidature.candidatEmail.toLocaleLowerCase('fr-FR') === monEmail
        );
        this.offresActives = offres.filter(offre => offre.statut === 'ACTIVE');
      });
  }

  get candidaturesEnCours(): number {
    return this.mesCandidatures.filter(
      candidature =>
        candidature.statut !== 'ACCEPTEE' &&
        candidature.statut !== 'REFUSEE'
    ).length;
  }

  get candidaturesEntretien(): number {
    return this.mesCandidatures.filter(
      candidature => candidature.statut === 'ENTRETIEN'
    ).length;
  }

  get candidaturesAcceptees(): number {
    return this.mesCandidatures.filter(
      candidature => candidature.statut === 'ACCEPTEE'
    ).length;
  }

  get candidaturesRecentes(): Candidature[] {
    return [...this.mesCandidatures]
      .sort((a, b) => this.dateTime(b.date) - this.dateTime(a.date))
      .slice(0, 5);
  }

  get offresRecommandees(): Offre[] {
    const postulees = new Set(
      this.mesCandidatures.map(candidature => candidature.offreTitre)
    );

    return this.offresActives
      .filter(offre => !postulees.has(offre.titre))
      .slice(0, 4);
  }

  get profilCompletion(): number {
    const utilisateur = this.utilisateur();

    if (!utilisateur) {
      return 0;
    }

    const champs = [
      Boolean(utilisateur.prenom?.trim()),
      Boolean(utilisateur.nom?.trim()),
      Boolean(utilisateur.telephone?.trim())
    ];

    const remplis = champs.filter(Boolean).length;

    return Math.round((remplis / champs.length) * 100);
  }

  get profilComplet(): boolean {
    return this.profilCompletion === 100;
  }

  get initiales(): string {
    const utilisateur = this.utilisateur();

    return utilisateur
      ? `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toLocaleUpperCase('fr-FR')
      : 'CD';
  }

  statutLabel(statut: StatutCandidature): string {
    return STATUT_LABELS[statut] ?? statut;
  }

  statutClass(statut: StatutCandidature): string {
    return statut.toLocaleLowerCase('fr-FR');
  }

  readonly trackByCandidature = (
    _index: number,
    candidature: Candidature
  ): number | string => candidature.id ?? candidature.offreTitre;

  readonly trackByOffre = (
    _index: number,
    offre: Offre
  ): number | string => offre.id ?? offre.titre;

  private dateTime(date: string | null): number {
    return date ? new Date(date).getTime() : 0;
  }
}
