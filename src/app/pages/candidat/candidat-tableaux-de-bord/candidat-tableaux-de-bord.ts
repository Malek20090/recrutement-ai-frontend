import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { CandidatStatistiquesService } from '../../../core/services/candidat-statistiques.service';
import {
  Activite,
  CandidatDashboard,
  RepartitionStatut,
  TypeActivite
} from '../../../shared/models/candidat-statistiques.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';

interface SegmentDonut {
  cle: string;
  libelle: string;
  valeur: number;
  pourcentage: number;
  dashArray: string;
  dashOffset: number;
  couleur: string;
}

const COULEURS_STATUT: Record<string, string> = {
  NOUVELLE: 'var(--primary)',
  PRESELECTIONNEE: 'var(--info)',
  ENTRETIEN: 'var(--warning)',
  ACCEPTEE: 'var(--success)',
  REFUSEE: 'var(--danger)'
};

const ICONES_ACTIVITE: Record<TypeActivite, string> = {
  CANDIDATURE: '📨',
  ALERTE: '🔔',
  SIGNALEMENT: '🚩'
};

const DONUT_RAYON = 62;
const DONUT_CIRCONFERENCE = 2 * Math.PI * DONUT_RAYON;

/**
 * Candidat > Tableaux de bord. Vue opérationnelle qui combine les mêmes
 * données réelles que la page Statistiques (un seul appel réseau vers
 * CandidatStatistiquesService), présentées différemment : indicateurs
 * rapides, répartition en donut et fil d'activité récente réel (aucune
 * activité simulée).
 */
@Component({
  selector: 'app-candidat-tableaux-de-bord',
  standalone: true,
  imports: [CommonModule, RouterLink, PageHeader, StatCard, EmptyState, LoadingSpinner],
  templateUrl: './candidat-tableaux-de-bord.html',
  styleUrl: './candidat-tableaux-de-bord.css'
})
export class CandidatTableauxDeBord implements OnInit {
  private readonly statistiquesService = inject(CandidatStatistiquesService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  chargement = true;
  erreur = false;
  data: CandidatDashboard | null = null;

  donutSegments: SegmentDonut[] = [];
  donutTotal = 0;
  readonly donutRayon = DONUT_RAYON;
  readonly donutCirconference = DONUT_CIRCONFERENCE;

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.chargement = true;
    this.erreur = false;

    this.statistiquesService.getDashboard()
      .pipe(
        catchError(() => {
          this.erreur = true;
          return of(null);
        }),
        finalize(() => {
          this.chargement = false;
          this.changeDetector.detectChanges();
        })
      )
      .subscribe(data => {
        this.data = data;
        if (data) {
          this.genererDonut(data.repartitionParStatut);
        }
      });
  }

  private genererDonut(repartition: RepartitionStatut[]): void {
    const total = repartition.reduce((acc, item) => acc + item.valeur, 0);
    this.donutTotal = total;

    let accumulateur = 0;
    this.donutSegments = repartition
      .filter(item => item.valeur > 0)
      .map(item => {
        const longueur = (item.pourcentage / 100) * DONUT_CIRCONFERENCE;
        const segment: SegmentDonut = {
          cle: item.cle,
          libelle: item.libelle,
          valeur: item.valeur,
          pourcentage: item.pourcentage,
          dashArray: `${longueur.toFixed(2)} ${(DONUT_CIRCONFERENCE - longueur).toFixed(2)}`,
          dashOffset: -accumulateur,
          couleur: COULEURS_STATUT[item.cle] ?? 'var(--text-secondary)'
        };
        accumulateur += longueur;
        return segment;
      });
  }

  get aucuneActivite(): boolean {
    return !this.data || (this.data.kpis.totalCandidatures === 0 && this.data.alertesActives === 0 && this.data.signalementsEnCours === 0);
  }

  iconeActivite(type: TypeActivite): string {
    return ICONES_ACTIVITE[type] ?? '•';
  }

  dateRelative(dateIso: string): string {
    const date = new Date(dateIso);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const diffMs = Date.now() - date.getTime();
    const diffJours = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffJours <= 0) {
      return "Aujourd'hui";
    }
    if (diffJours === 1) {
      return 'Hier';
    }
    if (diffJours < 30) {
      return `Il y a ${diffJours} jours`;
    }

    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  trackByActivite(_index: number, activite: Activite): string {
    return `${activite.type}-${activite.dateIso}-${activite.texte}`;
  }

  trackByCle(_index: number, item: { cle: string }): string {
    return item.cle;
  }
}
