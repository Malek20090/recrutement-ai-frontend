export type StatutOffre = 'ACTIVE' | 'BROUILLON' | 'INACTIVE';

export type ModeTravail = 'SUR_SITE' | 'HYBRIDE' | 'REMOTE';

export type NiveauMatch = 'EXCELLENT' | 'TRES_BON' | 'BON' | 'PARTIEL' | 'FAIBLE';

export interface EntrepriseInfo {
  id?: number;
  nom: string;
  logoUrl?: string | null;
  secteur?: string | null;
  siteWeb?: string | null;
  localisation?: string | null;
  description?: string | null;
  taille?: string | null;
  anneeCreation?: number | null;
  contactNom?: string | null;
  contactEmail?: string | null;
  contactTelephone?: string | null;
  contactPoste?: string | null;
}

export interface LangueRequise {
  langue: string;
  niveauMin: string;
}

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

  // Champs enrichis (renvoyés par GET /api/offres/{id})
  entrepriseInfo?: EntrepriseInfo;
  salaireMin?: number | null;
  salaireMax?: number | null;
  modeTravail?: ModeTravail | null;
  niveauExperience?: string | null;
  experienceMinAnnees?: number | null;
  niveauEtudes?: string | null;
  responsabilites?: string[];
  prerequis?: string[];
  competencesObligatoires?: string[];
  competencesSouhaitees?: string[];
  languesRequises?: LangueRequise[];
  avantages?: string[];
  dateExpiration?: string | null;
  reference?: string | null;
  nombreCandidatures?: number;
}

export interface MatchResult {
  score: number;
  level: NiveauMatch;
  skillsScore: number;
  experienceScore: number;
  educationScore: number;
  languageScore: number;
  locationScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}
