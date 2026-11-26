/**
 * Modèles du tableau de bord candidat "Statistiques" / "Tableaux de bord".
 * Reflètent exactement CandidatStatistiquesDtos côté backend
 * (CandidatStatistiquesController, CandidatStatistiquesService) : aucune
 * donnée n'est calculée côté frontend, tout est déjà agrégé par Spring Boot
 * à partir des candidatures, alertes et signalements réels du candidat
 * connecté.
 */

export interface CandidatKpis {
  totalCandidatures: number;
  candidaturesEnCours: number;
  entretiensObtenus: number;
  tauxReponse: number;
  scoreMoyen: number | null;
}

export interface RepartitionStatut {
  cle: string;
  libelle: string;
  valeur: number;
  pourcentage: number;
}

export interface EvolutionPoint {
  label: string;
  dateIso: string;
  candidatures: number;
}

export interface TopEntreprise {
  nom: string;
  candidatures: number;
}

export type TypeActivite = 'CANDIDATURE' | 'ALERTE' | 'SIGNALEMENT';

export interface Activite {
  type: TypeActivite;
  texte: string;
  dateIso: string;
}

export interface CandidatDashboard {
  kpis: CandidatKpis;
  repartitionParStatut: RepartitionStatut[];
  evolution: EvolutionPoint[];
  topEntreprises: TopEntreprise[];
  activiteRecente: Activite[];
  alertesActives: number;
  signalementsEnCours: number;
  offresDisponibles: number;
}
