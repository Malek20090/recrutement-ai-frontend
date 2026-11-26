import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { AdminStatisticsService } from '../../../core/services/admin-statistics.service';
import {
  ActivitePoint,
  Evolution,
  FunnelEtape,
  Insight,
  PresetPeriode,
  RepartitionItem,
  StatistiquesDashboard,
  StatistiquesKpi,
  TopOffre,
  TopRecruteur
} from '../../../shared/models/admin-statistics.model';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';

interface PointCoord {
  x: number;
  y: number;
  valeur: number;
  label: string;
}

interface SerieEvolution {
  cle: 'candidatures' | 'entretiens' | 'embauches';
  label: string;
  couleur: string;
  points: PointCoord[];
  ligne: string;
  aire: string;
}

interface SegmentDonut {
  cle: string;
  libelle: string;
  valeur: number;
  pourcentage: number;
  dashArray: string;
  dashOffset: number;
  couleur: string;
}

interface Tooltip {
  x: number;
  y: number;
  titre: string;
  lignes: string[];
}

const CHART_LARGEUR = 600;
const CHART_HAUTEUR = 200;
const CHART_MARGE = 12;

const DONUT_RAYON = 60;
const DONUT_CIRCONFERENCE = 2 * Math.PI * DONUT_RAYON;

const COULEURS_STATUT: Record<string, string> = {
  NOUVELLE: 'var(--primary)',
  PRESELECTIONNEE: 'var(--info)',
  ENTRETIEN: 'var(--warning)',
  ACCEPTEE: 'var(--success)',
  REFUSEE: 'var(--danger)'
};

/**
 * Admin > Statistiques globales.
 *
 * Toutes les valeurs affichées proviennent de StatisticsController /
 * StatisticsService côté Spring Boot (un seul appel réseau, filtré par la
 * plage de dates sélectionnée) — cette page ne fait qu'afficher et mettre en
 * forme, elle ne calcule jamais de statistique elle-même. Aucune donnée
 * fictive : quand une section n'a pas de données pour la période, elle
 * affiche un état vide plutôt qu'un exemple inventé.
 */
@Component({
  selector: 'app-admin-statistiques',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LoadingSpinner, EmptyState],
  templateUrl: './admin-statistiques.html',
  styleUrl: './admin-statistiques.css'
})
export class AdminStatistiques implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly statisticsService = inject(AdminStatisticsService);
  private readonly cdr = inject(ChangeDetectorRef);

  chargement = true;
  erreur = false;
  data: StatistiquesDashboard | null = null;

  presetActif: PresetPeriode = '30j';
  dateDebut = '';
  dateFin = '';

  readonly presets: Array<{ id: PresetPeriode; label: string }> = [
    { id: '7j', label: '7 jours' },
    { id: '30j', label: '30 jours' },
    { id: '3mois', label: '3 mois' },
    { id: '6mois', label: '6 mois' },
    { id: 'annee', label: 'Cette année' },
    { id: 'personnalise', label: 'Personnalisé' }
  ];

  seriesEvolution: SerieEvolution[] = [];
  lignesGrilleY: number[] = [40, 100, 160];

  donutSegments: SegmentDonut[] = [];
  donutTotal = 0;
  readonly donutRayon = DONUT_RAYON;
  readonly donutCirconference = DONUT_CIRCONFERENCE;

  tooltip: Tooltip | null = null;

  readonly chartLargeur = CHART_LARGEUR;
  readonly chartHauteur = CHART_HAUTEUR;

  get prenomUtilisateur(): string {
    return this.authService.utilisateur()?.prenom?.trim() || '';
  }

  ngOnInit(): void {
    this.appliquerPreset('30j');
  }

  // =========================== Chargement ===========================

  appliquerPreset(preset: PresetPeriode): void {
    this.presetActif = preset;

    if (preset === 'personnalise') {
      if (!this.dateDebut || !this.dateFin) {
        const fin = new Date();
        const debut = new Date();
        debut.setDate(debut.getDate() - 29);
        this.dateFin = this.versIso(fin);
        this.dateDebut = this.versIso(debut);
      }
      this.chargerDonnees();
      return;
    }

    const fin = new Date();
    const debut = new Date();

    switch (preset) {
      case '7j':
        debut.setDate(debut.getDate() - 6);
        break;
      case '3mois':
        debut.setMonth(debut.getMonth() - 3);
        break;
      case '6mois':
        debut.setMonth(debut.getMonth() - 6);
        break;
      case 'annee':
        debut.setMonth(0);
        debut.setDate(1);
        break;
      case '30j':
      default:
        debut.setDate(debut.getDate() - 29);
        break;
    }

    this.dateDebut = this.versIso(debut);
    this.dateFin = this.versIso(fin);
    this.chargerDonnees();
  }

  onDateManuelleChange(): void {
    if (!this.dateDebut || !this.dateFin) {
      return;
    }
    this.presetActif = 'personnalise';
    this.chargerDonnees();
  }

  reessayer(): void {
    this.chargerDonnees();
  }

  private chargerDonnees(): void {
    this.chargement = true;
    this.erreur = false;
    this.cdr.detectChanges();

    this.statisticsService.getDashboard(this.dateDebut, this.dateFin).subscribe({
      next: reponse => {
        this.data = reponse;
        this.genererEvolution(reponse.evolution);
        this.genererDonut(reponse.repartitionCandidatures);
        this.chargement = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.data = null;
        this.chargement = false;
        this.erreur = true;
        this.cdr.detectChanges();
      }
    });
  }

  private versIso(date: Date): string {
    const annee = date.getFullYear();
    const mois = `${date.getMonth() + 1}`.padStart(2, '0');
    const jour = `${date.getDate()}`.padStart(2, '0');
    return `${annee}-${mois}-${jour}`;
  }

  // =========================== Graphique d'évolution ===========================

  private genererEvolution(evolution: Evolution): void {
    const points = evolution.points ?? [];
    const max = Math.max(
      1,
      ...points.map(p => p.candidatures),
      ...points.map(p => p.entretiens),
      ...points.map(p => p.embauches)
    );
    const n = points.length;
    const stepX = n > 1 ? (CHART_LARGEUR - CHART_MARGE * 2) / (n - 1) : 0;

    const construireSerie = (
      cle: SerieEvolution['cle'],
      label: string,
      couleur: string,
      valeurs: number[]
    ): SerieEvolution => {
      const coords: PointCoord[] = valeurs.map((valeur, index) => ({
        x: CHART_MARGE + index * stepX,
        y: CHART_MARGE + (CHART_HAUTEUR - CHART_MARGE * 2) * (1 - valeur / max),
        valeur,
        label: points[index]?.label ?? ''
      }));

      const ligne = coords
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');

      const premier = coords[0];
      const dernier = coords[coords.length - 1];
      const aire = premier && dernier
        ? `${ligne} L${dernier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} ` +
          `L${premier.x.toFixed(1)},${(CHART_HAUTEUR - CHART_MARGE).toFixed(1)} Z`
        : '';

      return { cle, label, couleur, points: coords, ligne, aire };
    };

    this.seriesEvolution = [
      construireSerie('candidatures', 'Candidatures', 'var(--primary)', points.map(p => p.candidatures)),
      construireSerie('entretiens', 'Entretiens', 'var(--info)', points.map(p => p.entretiens)),
      construireSerie('embauches', 'Embauches', 'var(--success)', points.map(p => p.embauches))
    ];
  }

  // =========================== Donut candidatures ===========================

  private genererDonut(repartition: RepartitionItem[]): void {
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

  // =========================== Sparklines KPI ===========================

  sparklinePoints(valeurs: number[]): string {
    if (!valeurs || valeurs.length === 0) {
      return '';
    }
    const max = Math.max(1, ...valeurs);
    const n = valeurs.length;
    const stepX = n > 1 ? 56 / (n - 1) : 0;
    return valeurs
      .map((valeur, index) => `${(index * stepX).toFixed(1)},${(20 - (valeur / max) * 18).toFixed(1)}`)
      .join(' ');
  }

  formaterVariation(kpi: StatistiquesKpi): string {
    if (kpi.variationPct === null) {
      return kpi.valeur > 0 ? 'Nouveau' : '—';
    }
    const signe = kpi.variationPct > 0 ? '+' : '';
    return `${signe}${kpi.variationPct}%`;
  }

  // =========================== Activité plateforme (barres) ===========================

  maxActivite(activite: ActivitePoint[]): number {
    return Math.max(1, ...activite.map(a => a.connexions), ...activite.map(a => a.actions));
  }

  // =========================== Funnel ===========================

  largeurFunnel(etape: FunnelEtape): number {
    return Math.max(8, etape.pourcentageDuTotal);
  }

  // =========================== Barres horizontales génériques ===========================

  maxValeur(items: RepartitionItem[] | TopOffre[] | TopRecruteur[]): number {
    if (items.length === 0) {
      return 1;
    }
    const valeurs = (items as Array<{ valeur?: number; candidatures?: number; total?: number }>).map(
      item => item.valeur ?? item.candidatures ?? item.total ?? 0
    );
    return Math.max(1, ...valeurs);
  }

  // =========================== Tooltips ===========================

  afficherTooltip(event: MouseEvent, titre: string, lignes: string[]): void {
    this.tooltip = { x: event.clientX + 14, y: event.clientY + 14, titre, lignes };
  }

  masquerTooltip(): void {
    this.tooltip = null;
  }

  // =========================== Export CSV ===========================

  exporterCsv(): void {
    if (!this.data) {
      return;
    }

    const echapper = (valeur: string | number): string => `"${String(valeur).replace(/"/g, '""')}"`;
    const lignes: string[][] = [];

    lignes.push(['Statistiques globales', `${this.data.meta.from} → ${this.data.meta.to}`]);
    lignes.push([]);
    lignes.push(['Indicateur', 'Valeur', 'Variation']);
    lignes.push(['Candidats', String(this.data.kpis.candidats.valeur), this.formaterVariation(this.data.kpis.candidats)]);
    lignes.push(['Offres', String(this.data.kpis.offres.valeur), this.formaterVariation(this.data.kpis.offres)]);
    lignes.push(['Recruteurs', String(this.data.kpis.recruteurs.valeur), this.formaterVariation(this.data.kpis.recruteurs)]);
    lignes.push(['Entretiens', String(this.data.kpis.entretiens.valeur), this.formaterVariation(this.data.kpis.entretiens)]);
    lignes.push(['Embauches', String(this.data.kpis.embauches.valeur), this.formaterVariation(this.data.kpis.embauches)]);
    lignes.push([]);

    lignes.push(['Entonnoir de conversion']);
    lignes.push(['Étape', 'Valeur', '% du total']);
    this.data.funnel.forEach(etape => lignes.push([etape.libelle, String(etape.valeur), `${etape.pourcentageDuTotal}%`]));
    lignes.push([]);

    lignes.push(['Top 5 offres', 'Candidatures']);
    this.data.topOffres.forEach(offre => lignes.push([offre.titre ?? `Offre #${offre.id}`, String(offre.candidatures)]));
    lignes.push([]);

    lignes.push(['Top 5 recruteurs', 'Entretiens organisés', 'Candidatures traitées']);
    this.data.topRecruteurs.forEach(recruteur =>
      lignes.push([recruteur.nom, String(recruteur.entretiensOrganises), String(recruteur.candidaturesTraitees)])
    );

    const contenu = lignes.map(ligne => ligne.map(echapper).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `statistiques-${this.dateDebut}-au-${this.dateFin}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
  }

  trackByCle(_index: number, item: { cle: string }): string {
    return item.cle;
  }

  trackByLabel(_index: number, item: { label: string }): string {
    return item.label;
  }
}
