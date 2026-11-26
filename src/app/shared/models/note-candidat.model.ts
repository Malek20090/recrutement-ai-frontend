export interface NoteCandidat {
  id: number;
  candidatId: number;
  auteurNom: string | null;
  contenu: string;
  dateCreation: string;
  dateModification: string | null;
}

export interface NoteCandidatRequest {
  contenu: string;
}
