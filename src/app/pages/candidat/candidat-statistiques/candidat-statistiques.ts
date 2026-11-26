import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { CandidatStatistiquesService } from '../../../core/services/candidat-statistiques.service';
import {
  CandidatDashboard,
  EvolutionPoint,
  RepartitionStatut,
  TopEntreprise
} from '../../../shared/models/candidat-statistiques.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';

interface BarreStatut extends RepartitionStatut {
  couleur: string;
  hauteurPct: number;
}

interface PointCourbe {
  x: number;
  y: number;
  valeur: number;
  label: string;
}

interface BarreEntreprise extends TopEntreprise {
  largeurPct: number;
}

const COULEURS_STATUT: Record<string, string> = {
  NOUVELLE: 'var(--primary)',
  PRESELECTIONNEE: 'var(--info)',
  ENTRETIEN: 'var(--warning)',
  ACCEPTEE: 'var(--success)',
  REFUSEE: 'var(--danger)'
};

const CHART_LARGEUR = 600;
const CHART_HAUTEUR = 180;
const CHART_MARGE = 12;

/**
 * Candidat > Statistiques. Un seul appel réseau
 * (CandidatStatistiquesService.getDashboard) : cette page ne fait
 * qu'afficher et mettre en forme les données déjà agrégées côté Spring
 * Boot, elle ne calcule jamais de statistique elle-même. Quand le candidat
 * n'a encore aucune candidature, la page affiche un état vide honnête
 * plutôt qu'un exemple inventé.
 */
@Component({
  selector: 'app-candidat-statistiques',
  standalone: true,
  imports: [CommonModule, PageHeader, StatCard, EmptyState, LoadingSpinner],
  templateUrl: './candidat-statistiques.html',
  styleUrl: './candidat-statistiques.css'
})
export class CandidatStatistiques implements OnInit {
  private readonly statistiquesService = inject(CandidatStatistiquesService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  chargement = true;
  erreur = false;
  data: CandidatDashboard | null = null;

  barresStatut: BarreStatut[] = [];
  courbeEvolution = '';
  aireEvolution = '';
  pointsEvolution: PointCourbe[] = [];
  maxEvolution = 1;
  barresEntreprises: BarreEntreprise[] = [];

  readonly chartLargeur = CHART_LARGEUR;
  readonly chartHauteur = CHART_HAUTEUR;

  tooltip: { x: number; y: number; titre: string; valeur: string } | null = null;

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
          this.genererBarresStatut(data.repartitionParStatut);
          this.genererEvolution(data.evolution);
          this.genererBarresEntreprises(data.topEntreprises);
        }
      });
  }

  private genererBarresStatut(repartition: RepartitionStatut[]): void {
    const max = Math.max(1, ...repartition.map(item => item.valeur));

    this.barresStatut = repartition.map(item => ({
      ...item,
      couleur: COULEURS_STATUT[item.cle] ?? 'var(--text-secondary)',
      hauteurPct: Math.max(2, (item.valeur / max) * 100)
    }));
  }

  private genererEvolution(evolution: EvolutionPoint[]): void {
    const max = Math.max(1, ...evolution.map(point => point.candidatures));
    this.maxEvolution = max;

    const n = evolution.length;
    const stepX = n > 1 ? (CHART_LARGEUR - CHART_MARGE * 2) / (n - 1) : 0;

    this.pointsEvolution = evolution.map((point, index) => ({
      x: CHART_MARGE + index * stepX,
      y: CHART_MARGE + (CHART_HAUTEUR - CHART_MARGE * 2) * (1 - point.candidatures / max),
      valeur: point.candidatures,
      label: point.label
    }));

    this.courbeEvolution = this.pointsEvolution
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const premier = this.pointsEvolution[0];
    const dernier = this.pointsEvolution[this.pointsEvolution.length - 1];

    this.aireEvolution = premier && dernier
      ? `${this.courbeEvolution} L${dernier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} ` +
        `L${premier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} Z`
      : '';
  }

  private genererBarresEntreprises(topEntreprises: TopEntreprise[]): void {
    const max = Math.max(1, ...topEntreprises.map(item => item.candidatures));

    this.barresEntreprises = topEntreprises.map(item => ({
      ...item,
      largeurPct: Math.max(4, (item.candidatures / max) * 100)
    }));
  }

  afficherTooltip(point: PointCourbe): void {
    this.tooltip = {
      x: point.x,
      y: point.y,
      titre: point.label,
      valeur: `${point.valeur} candidature${point.valeur > 1 ? 's' : ''}`
    };
  }

  masquerTooltip(): void {
    this.tooltip = null;
  }

  get aucuneCandidature(): boolean {
    return !this.data || this.data.kpis.totalCandidatures === 0;
  }

  scoreAffiche(score: number | null): string {
    return score === null ? '—' : `${score}%`;
  }

  trackByCle(_index: number, item: { cle: string }): string {
    return item.cle;
  }

  trackByNom(_index: number, item: { nom: string }): string {
    return item.nom;
  }
}
