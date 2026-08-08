import {
  RoleUtilisateur,
  Utilisateur
} from '../../shared/models/utilisateur.model';

export type PublicRegisterRole = Extract<
  RoleUtilisateur,
  'CANDIDAT' | 'RECRUTEUR' | 'MANAGER'
>;

export interface RegisterRequest {
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  motDePasse: string;
  confirmationMotDePasse: string;
  role: PublicRegisterRole;
  accepteConditions: boolean;
  accepteConfidentialite: boolean;
  captchaToken: string;
}

export interface RegisterResponse {
  userId?: number;
  email?: string;
  role?: RoleUtilisateur;
  message?: string;
  emailVerificationRequired?: boolean;
  redirectUrl?: string;
  utilisateur?: Utilisateur;
  token?: string;
}
