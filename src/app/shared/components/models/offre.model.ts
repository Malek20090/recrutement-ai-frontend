export type StatutOffre = 'ACTIVE' | 'BROUILLON' | 'INACTIVE';

export interface Offre {
  id?: number;
  titre: string;
  entreprise: string;
  lieu: string;
  salaire: string;
  description: string;
  departement?: string;
  typeContrat?: string;
  candidatures?: number;
  statut?: StatutOffre;
  datePublication?: string | null;
}
