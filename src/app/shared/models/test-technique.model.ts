/**
 * Fonctionnalité ajoutée : "Tests techniques" côté candidat. Reflète
 * exactement TestTechniqueDtos côté backend (TestTechniqueController,
 * TestTechniqueService) : le vrai quiz est servi et corrigé par le serveur —
 * l'index de la bonne réponse et l'explication n'arrivent au frontend
 * qu'après la soumission des réponses. Les badges, le classement et le
 * certificat PDF sont calculés/générés côté backend à partir de résultats
 * réellement enregistrés — jamais de donnée fictive côté Angular.
 */

export type CategorieTest = 'ANGULAR' | 'SPRING_BOOT' | 'SQL' | 'JAVASCRIPT' | 'GIT';

export type NiveauTest = 'DEBUTANT' | 'INTERMEDIAIRE' | 'AVANCE';

export interface NiveauInfo {
  niveau: NiveauTest;
  label: string;
  nombreQuestions: number;
}

export interface CategorieTestInfo {
  categorie: CategorieTest;
  label: string;
  nombreQuestions: number;
  meilleurScore: number | null;
  dernierScore: number | null;
  dernierePassage: string | null;
  certificatDisponible: boolean;
  niveaux: NiveauInfo[];
}

export interface QuestionQuiz {
  id: number;
  enonce: string;
  options: string[];
}

export interface DemarrerTestReponse {
  categorie: CategorieTest;
  niveau: NiveauTest;
  label: string;
  dureeSecondes: number;
  questions: QuestionQuiz[];
}

export interface ReponseSoumise {
  questionId: number;
  indexChoisi: number | null;
}

export interface SoumettreTestPayload {
  categorie: CategorieTest;
  niveau: NiveauTest;
  reponses: ReponseSoumise[];
}

export interface Correction {
  questionId: number;
  enonce: string;
  options: string[];
  indexChoisi: number | null;
  indexCorrect: number;
  correct: boolean;
  explication: string;
}

export interface ResultatTest {
  categorie: CategorieTest;
  niveau: NiveauTest;
  label: string;
  score: number;
  bonnesReponses: number;
  totalQuestions: number;
  reussite: boolean;
  certificatDisponible: boolean;
  corrections: Correction[];
}

export interface HistoriqueResultat {
  id: number;
  categorie: CategorieTest;
  niveau: NiveauTest;
  label: string;
  score: number;
  bonnesReponses: number;
  totalQuestions: number;
  datePassage: string | null;
}

export interface Badge {
  code: string;
  label: string;
  description: string;
  icone: string;
  obtenu: boolean;
}

export interface ClassementEntry {
  rang: number;
  label: string;
  score: number;
  vousMeme: boolean;
}
