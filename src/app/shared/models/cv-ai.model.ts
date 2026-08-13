import { NiveauFormation, NiveauLangue, TypeContrat } from './cv-profil.model';

export interface DetectedPersonalInfo {
  titreProfessionnel: string | null;
  localisation: string | null;
  telephone: string | null;
  email: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
}

export interface DetectedExperience {
  poste: string;
  entreprise: string;
  lieu: string | null;
  typeContrat: TypeContrat | null;
  dateDebutMois: string | null;
  dateDebutAnnee: string | null;
  dateFinMois: string | null;
  dateFinAnnee: string | null;
  enCours: boolean | null;
  missions: string[];
  technologies: string[];
  correspondExistante: boolean;
}

export interface DetectedEducation {
  diplome: string;
  etablissement: string;
  domaine: string | null;
  niveau: NiveauFormation | null;
  dateDebutMois: string | null;
  dateDebutAnnee: string | null;
  dateFinMois: string | null;
  dateFinAnnee: string | null;
  enCours: boolean | null;
  description: string | null;
}

export interface DetectedSkill {
  nom: string;
  categorie: 'technique' | 'humaine';
  niveau: number | null;
}

export interface DetectedProject {
  titre: string;
  description: string | null;
  lien: string | null;
  technologies: string[];
  dateMois: string | null;
  dateAnnee: string | null;
}

export interface DetectedLanguage {
  langue: string;
  niveau: NiveauLangue;
  niveauLabel: string | null;
}

export interface DetectedCertification {
  nom: string;
  organisme: string | null;
  annee: string | null;
}

export interface DetectedLink {
  type: 'linkedin' | 'github' | 'portfolio' | 'autre';
  url: string;
}

export interface DetectedCVData {
  personalInfo: DetectedPersonalInfo | null;
  summary: string | null;
  experiences: DetectedExperience[];
  education: DetectedEducation[];
  technicalSkills: DetectedSkill[];
  softSkills: DetectedSkill[];
  projects: DetectedProject[];
  languages: DetectedLanguage[];
  certifications: DetectedCertification[];
  links: DetectedLink[];
}

export type ChatRole = 'user' | 'assistant';

export interface ChatTurn {
  role: ChatRole;
  content: string;
}

export interface CvAiAnalyzeResponse {
  detectedData: DetectedCVData;
  warnings: string[];
  suggestions: string[];
  message: string;
  itemsDetectedCount: number;
}

export interface CvAiRewriteResponse {
  original: string;
  suggestion: string;
}

export interface CvAiBulletsResponse {
  bullets: string[];
}

export interface CvAiSummaryResponse {
  suggestions: string[];
}

export function detectedDataVide(): DetectedCVData {
  return {
    personalInfo: null,
    summary: null,
    experiences: [],
    education: [],
    technicalSkills: [],
    softSkills: [],
    projects: [],
    languages: [],
    certifications: [],
    links: []
  };
}

/** Client-side selection/edit state for one detected item, keyed by category + index in the chat message. */
export interface DetectedItemState {
  selectionnee: boolean;
  enEdition: boolean;
}

export type CategorieDetectee =
  | 'experience'
  | 'education'
  | 'technicalSkill'
  | 'softSkill'
  | 'project'
  | 'language'
  | 'certification';

export interface ChatMessageAssistant {
  role: 'assistant';
  texte: string;
  donnees?: DetectedCVData;
  itemsDetectedCount?: number;
  warnings?: string[];
  suggestions?: string[];
  etats?: Record<string, DetectedItemState>;
  appliquee?: boolean;
}

export interface ChatMessageUser {
  role: 'user';
  texte: string;
}

export type ChatMessage = ChatMessageUser | ChatMessageAssistant;
