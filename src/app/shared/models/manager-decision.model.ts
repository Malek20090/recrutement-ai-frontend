/**
 * Fonctionnalité ajoutée : "Décisions manager". Reflète exactement
 * ManagerDecisionDtos côté backend (ManagerDecisionController/Service) : la
 * file d'attente, le contexte d'entretien et le score de matching viennent
 * tous de données réelles — cette page n'affiche que ce que le backend
 * calcule, elle ne décide et n'invente jamais rien elle-même.
 */

export type StatutDecision = 'ACCEPTEE' | 'REFUSEE';

export interface EntretienResume {
  id: number;
  dateEntretien: string | null;
  heureDebut: string | null;
  heureFin: string | null;
  type: string | null;
  lieuOuOutil: string | null;
  statut: string | null;
  notes: string | null;
}

export interface FileAttenteItem {
  candidatureId: number;
  candidatNom: string;
  candidatEmail: string | null;
  offreTitre: string;
  dateCandidature: string | null;
  score: number | null;
  entretiens: EntretienResume[];
}

export interface DecisionPayload {
  statut: StatutDecision;
  commentaire: string | null;
}

export interface DecisionHistorique {
  candidatureId: number;
  candidatNom: string;
  offreTitre: string;
  statut: string;
  commentaireManager: string | null;
  dateDecision: string | null;
}
