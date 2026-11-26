export interface Entreprise {
  id: number;
  nom: string;
  logoUrl?: string | null;
  secteur?: string | null;
  taille?: string | null;
  localisation?: string | null;
  active: boolean;
  verified: boolean;
  activeOffersCount: number;
  createdAt?: string | null;
}

export interface EntrepriseDetail extends Entreprise {
  siteWeb?: string | null;
  description?: string | null;
  anneeCreation?: number | null;
  employeeCount?: number | null;
  coverImageUrl?: string | null;
  technologies: string[];
  linkedinUrl?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  twitterUrl?: string | null;
  contactNom?: string | null;
  contactEmail?: string | null;
  contactTelephone?: string | null;
  contactPoste?: string | null;
  suivie: boolean;
}

export interface EntrepriseUpsert {
  nom: string;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  secteur?: string | null;
  siteWeb?: string | null;
  localisation?: string | null;
  description?: string | null;
  taille?: string | null;
  anneeCreation?: number | null;
  employeeCount?: number | null;
  technologies?: string[];
  linkedinUrl?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  twitterUrl?: string | null;
  contactNom?: string | null;
  contactEmail?: string | null;
  contactTelephone?: string | null;
  contactPoste?: string | null;
  active?: boolean;
}

export interface EntrepriseStats {
  total: number;
  actives: number;
  nouvellesCetteSemaine: number;
  secteursCount: number;
}

export interface SecteurStat {
  secteur: string;
  nombre: number;
}

export interface PageResult<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface EntrepriseOffre {
  id?: number;
  titre: string;
  description?: string;
  ville?: string;
  salaire?: number | null;
  salaireMin?: number | null;
  salaireMax?: number | null;
  datePublication?: string | null;
  typeContrat?: string | null;
  modeTravail?: string | null;
  competencesObligatoires: string[];
  statut?: string;
}

export interface RechercheEntreprises {
  search?: string;
  secteur?: string;
  taille?: string;
  localisation?: string;
  statut?: string;
  tri?: string;
  page?: number;
  size?: number;
}
