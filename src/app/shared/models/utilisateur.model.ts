export type RoleUtilisateur =
  | 'ADMIN'
  | 'RECRUTEUR'
  | 'MANAGER'
  | 'CANDIDAT';

export interface Utilisateur {
  id?: number;
  nom: string;
  prenom: string;
  email: string;
  motDePasse?: string;
  role: RoleUtilisateur;
  actif: boolean;
  dateCreation?: string | null;
  derniereActivite?: string | null;
  telephone?: string;
  entrepriseId?: number | null;
}

export interface LoginRequest {
  email: string;
  motDePasse: string;
}

export interface LoginResponse {
  utilisateur: Utilisateur;
  token?: string;
  refreshToken?: string;
}
