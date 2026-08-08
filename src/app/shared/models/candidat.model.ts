export type StatutCandidat =
  | 'NOUVELLE'
  | 'PRESELECTIONNEE'
  | 'ENTRETIEN'
  | 'ACCEPTEE'
  | 'REFUSEE';

export interface Candidat {
  id?: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  posteSouhaite?: string;
  statut?: StatutCandidat;
  scoreIa?: number;
  source?: string;
  dateAjout?: string;
  avatarUrl?: string;
  cvUrl?: string;
}
