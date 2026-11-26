export type StatutEntretien = 'A_VENIR' | 'TERMINE' | 'ANNULE';

export type TypeEntretien = 'VISIOCONFERENCE' | 'PRESENTIEL';

export interface Entretien {
  id: number;
  candidatureId: number;
  candidatId?: number;
  candidatNom: string;
  candidatEmail?: string;
  offreId?: number;
  offreTitre: string;
  entreprise?: string;
  typeContrat?: string;
  recruteurId?: number;
  recruteurNom?: string;
  dateEntretien: string;
  heureDebut?: string;
  heureFin?: string;
  type: TypeEntretien;
  lieuOuOutil?: string;
  statut: StatutEntretien;
  notes?: string;
}

export interface EntretienUpsert {
  candidatureId: number;
  recruteurId?: number | null;
  dateEntretien: string;
  heureDebut?: string;
  heureFin?: string;
  type: TypeEntretien;
  lieuOuOutil?: string;
  statut?: StatutEntretien;
  notes?: string;
}

export interface EntretienStats {
  total: number;
  entretiensAVenir: number;
  termines: number;
  annules: number;
  tauxParticipation: number;
}

export interface PageResultEntretiens {
  content: Entretien[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface RechercheEntretiens {
  search?: string;
  statut?: string;
  type?: string;
  date?: string;
  tri?: string;
  page?: number;
  size?: number;
}
