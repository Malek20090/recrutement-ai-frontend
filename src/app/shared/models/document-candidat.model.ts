/**
 * Fonctionnalité ajoutée : "Documents" côté candidat. Le fichier binaire est
 * réellement uploadé et stocké sur disque côté backend (voir
 * DocumentCandidatService) — url pointe vers /uploads/documents/<fichier>,
 * servi statiquement.
 */
export type CategorieDocument = 'CV' | 'LETTRE_MOTIVATION' | 'DIPLOME' | 'CERTIFICAT' | 'AUTRE';

export interface DocumentCandidat {
  id: number;
  categorie: CategorieDocument;
  nomOriginal: string;
  url: string;
  typeMime: string | null;
  tailleOctets: number;
  dateAjout: string | null;
}
