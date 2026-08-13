export type TypeContrat = 'CDI' | 'CDD' | 'Stage' | 'Alternance' | 'Freelance' | 'Bénévolat';

export interface CvExperience {
  poste: string;
  entreprise: string;
  lieu: string;
  typeContrat: TypeContrat | '';
  dateDebutMois: string;
  dateDebutAnnee: string;
  dateFinMois: string;
  dateFinAnnee: string;
  enCours: boolean;
  description: string;
}

export type NiveauFormation =
  | 'Baccalauréat'
  | 'BTS/DUT'
  | 'Licence'
  | 'Master'
  | 'Ingénieur'
  | 'Doctorat'
  | 'Certification'
  | 'Autre';

export interface CvFormation {
  diplome: string;
  etablissement: string;
  domaine: string;
  niveau: NiveauFormation | '';
  dateDebutMois: string;
  dateDebutAnnee: string;
  dateFinMois: string;
  dateFinAnnee: string;
  enCours: boolean;
  description: string;
}

export interface CvCompetence {
  nom: string;
  niveau: number;
}

export interface CvProjet {
  titre: string;
  description: string;
  lien: string;
  technologies: string;
  dateMois: string;
  dateAnnee: string;
}

export interface CvCertification {
  nom: string;
  organisme: string;
  annee: string;
}

export type NiveauLangue = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'Natif';

export interface CvLangue {
  langue: string;
  niveau: NiveauLangue;
}

export const LABELS_NIVEAU_LANGUE: Record<NiveauLangue, string> = {
  A1: 'A1 - Débutant',
  A2: 'A2 - Élémentaire',
  B1: 'B1 - Intermédiaire',
  B2: 'B2 - Intermédiaire avancé',
  C1: 'C1 - Avancé',
  C2: 'C2 - Maîtrise',
  Natif: 'Langue maternelle'
};

export const POURCENTAGE_NIVEAU_LANGUE: Record<NiveauLangue, number> = {
  A1: 15,
  A2: 30,
  B1: 50,
  B2: 70,
  C1: 85,
  C2: 95,
  Natif: 100
};

export interface CvProfil {
  id?: number;
  prenom?: string;
  nom?: string;
  email?: string;
  telephone?: string;
  titreProfessionnel: string;
  localisation: string;
  dateNaissance: string | null;
  linkedin: string;
  github: string;
  aPropos: string;
  photoDataUrl: string | null;
  experiences: CvExperience[];
  formations: CvFormation[];
  competences: CvCompetence[];
  competencesHumaines: string[];
  projets: CvProjet[];
  langues: CvLangue[];
  interets: string[];
  certifications: CvCertification[];
  permisConduire: string;
  disponibilite: string;
}

export function creerCvVide(): CvProfil {
  return {
    titreProfessionnel: '',
    localisation: '',
    dateNaissance: null,
    linkedin: '',
    github: '',
    aPropos: '',
    photoDataUrl: null,
    experiences: [],
    formations: [],
    competences: [],
    competencesHumaines: [],
    projets: [],
    langues: [],
    interets: [],
    certifications: [],
    permisConduire: '',
    disponibilite: ''
  };
}
