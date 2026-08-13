import {
  Candidat,
  StatutCandidat
} from './candidat.model';
import { Offre } from '../components/models/offre.model';

export type StatutCandidature = StatutCandidat;

export interface Candidature {
  id?: number | string;
  candidat?: Candidat;
  candidatId?: number;
  candidatNom: string;
  candidatEmail: string;
  avatarUrl?: string;
  offre?: Offre;
  offreId?: number;
  offreTitre: string;
  statut: StatutCandidature;
  date: string | null;
  score: number | null;
  source: string;
  message?: string | null;
}
