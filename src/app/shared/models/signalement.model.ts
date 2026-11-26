/**
 * Fonctionnalité ajoutée : "Signaler un problème". Persistance réelle côté
 * backend (GET/POST /api/signalements) — pas de suppression exposée : un
 * signalement reste tel quel une fois envoyé.
 */
export type CategorieSignalement =
  | 'BUG'
  | 'CONTENU_INAPPROPRIE'
  | 'PROBLEME_TECHNIQUE'
  | 'SUGGESTION'
  | 'AUTRE';

export type StatutSignalement = 'NOUVEAU' | 'EN_COURS' | 'RESOLU';

export interface Signalement {
  id?: number;
  categorie: CategorieSignalement;
  sujet: string;
  description: string;
  pageConcernee?: string | null;
  statut?: StatutSignalement;
  dateCreation?: string | null;
}

export interface SignalementPayload {
  categorie: CategorieSignalement;
  sujet: string;
  description: string;
  pageConcernee?: string | null;
}
