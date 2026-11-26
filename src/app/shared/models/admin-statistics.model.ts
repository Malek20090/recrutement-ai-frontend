/**
 * Modèles du tableau de bord "Statistiques globales" (Admin > Statistiques).
 * Reflètent exactement StatisticsDtos côté backend (StatisticsController,
 * StatisticsService) : aucune donnée n'est calculée côté frontend, tout est
 * déjà agrégé par Spring Boot à partir des données réelles.
 */

export interface StatistiquesKpi {
  valeur: number;
  variationPct: number | null;
  tendance: 'up' | 'down' | 'flat';
  sparkline: number[];
  secondaireValeur: number | null;
  secondaireLabel: string | null;
}

export interface StatistiquesKpis {
  candidats: StatistiquesKpi;
  offres: StatistiquesKpi;
  recruteurs: StatistiquesKpi;
  entretiens: StatistiquesKpi;
  embauches: StatistiquesKpi;
}

export type GranulariteEvolution = 'jour' | 'semaine' | 'mois';

export interface EvolutionPoint {
  label: string;
  dateIso: string;
  candidatures: number;
  entretiens: number;
  embauches: number;
}

export interface Evolution {
  granularite: GranulariteEvolution;
  points: EvolutionPoint[];
}

export interface RepartitionItem {
  id: number | null;
  cle: string;
  libelle: string;
  valeur: number;
  pourcentage: number;
}

export interface TopOffre {
  id: number;
  titre: string | null;
  entrepriseId: number | null;
  entrepriseNom: string | null;
  candidatures: number;
  statut: string | null;
}

export interface TopRecruteur {
  id: number;
  nom: string;
  initiales: string;
  entrepriseId: number | null;
  entrepriseNom: string | null;
  candidaturesTraitees: number;
  entretiensOrganises: number;
  total: number;
}

export interface FunnelEtape {
  cle: string;
  libelle: string;
  valeur: number;
  pourcentageDuTotal: number;
  pourcentageEtapePrecedente: number | null;
}

export interface ActivitePoint {
  label: string;
  connexions: number;
  actions: number;
}

export type NiveauInsight = 'INFO' | 'ATTENTION';

export interface Insight {
  type: string;
  icone: string;
  titre: string;
  texte: string;
  niveau: NiveauInsight;
}

export interface StatistiquesMeta {
  from: string;
  to: string;
  genereLe: string;
  avertissements: string[];
}

export interface StatistiquesDashboard {
  meta: StatistiquesMeta;
  kpis: StatistiquesKpis;
  evolution: Evolution;
  repartitionCandidatures: RepartitionItem[];
  repartitionTypeContrat: RepartitionItem[];
  topOffres: TopOffre[];
  topRecruteurs: TopRecruteur[];
  funnel: FunnelEtape[];
  activitePlateforme: ActivitePoint[];
  topEntreprises: RepartitionItem[];
  competencesTop: RepartitionItem[];
  insights: Insight[];
}

export type PresetPeriode = '7j' | '30j' | '3mois' | '6mois' | 'annee' | 'personnalise';
