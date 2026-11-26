export interface EvaluationCandidat {
  id: number;
  candidatId: number;
  evaluateurNom: string | null;
  competencesTechniques: number;
  communication: number;
  experience: number;
  motivation: number;
  adequationPoste: number;
  moyenne: number;
  commentaire: string | null;
  dateCreation: string;
}

export interface EvaluationCandidatRequest {
  competencesTechniques: number;
  communication: number;
  experience: number;
  motivation: number;
  adequationPoste: number;
  commentaire: string;
}
