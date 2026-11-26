/**
 * Modèles pour les 3 fonctionnalités "intelligentes" de la page
 * Admin > Recruteurs : alertes intelligentes, classement des recruteurs,
 * détection d'activité inhabituelle. Reflètent exactement les DTO exposés
 * par AdminInsightsController côté backend — aucune donnée n'est calculée
 * côté frontend, uniquement affichée.
 */

export type NiveauAlerte = 'INFO' | 'ATTENTION' | 'IMPORTANT' | 'CRITIQUE';

export interface SmartAlert {
  id: string;
  type: string;
  niveau: NiveauAlerte;
  icone: string;
  titre: string;
  explication: string;
  recruteurId: number | null;
  recruteurNom: string | null;
  entrepriseId: number | null;
  entrepriseNom: string | null;
  date: string;
  donnees: Record<string, unknown> | null;
}

export interface SmartAlertsResponse {
  alertes: SmartAlert[];
  genereLe: string;
}

export type PeriodeClassement = '7j' | '30d' | '3mois' | '6mois';

export interface RecruiterRankingEntry {
  rang: number;
  recruteurId: number;
  nom: string;
  initiales: string;
  entrepriseId: number | null;
  entrepriseNom: string | null;
  score: number;
  evolutionPourcent: number | null;
  details: Record<string, unknown> | null;
}

export interface RecruiterRankingResponse {
  periode: PeriodeClassement;
  classement: RecruiterRankingEntry[];
}

export interface SecurityAnomaly {
  id: string;
  type: string;
  niveau: NiveauAlerte;
  utilisateurId: number | null;
  utilisateurNom: string | null;
  description: string;
  date: string;
  donnees: Record<string, unknown> | null;
}

export interface SecurityAnomaliesResponse {
  anomalies: SecurityAnomaly[];
  genereLe: string;
}

export type PeriodeActivite = '30j' | '3mois' | '6mois';

export interface ActivityTrendPoint {
  label: string;
  connexions: number;
  candidaturesRecues: number;
  entretiens: number;
  decisions: number;
}

export interface ActivityTrendResponse {
  periode: PeriodeActivite;
  points: ActivityTrendPoint[];
}
