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

export interface CvFormation {
  diplome: string;
  etablissement: string;
  lieu: string;
  anneeDebut: string;
  anneeFin: string;
}

export type NiveauCompetence = 'Débutant' | 'Intermédiaire' | 'Avancé' | 'Expert';

export interface CvCompetence {
  nom: string;
  niveau: NiveauCompetence;
}

export interface CvProjet {
  titre: string;
  description: string;
  lien: string;
  technologies: string;
}

export type NiveauLangue = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'Natif';

export interface CvLangue {
  langue: string;
  niveau: NiveauLangue;
}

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
  projets: CvProjet[];
  langues: CvLangue[];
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
    projets: [],
    langues: []
  };
}
