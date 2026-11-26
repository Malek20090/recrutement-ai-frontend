export type NotificationType =
  | 'CANDIDATURE'
  | 'CANDIDAT'
  | 'ENTRETIEN'
  | 'OFFRE'
  | 'IA'
  | 'SYSTEME'
  | 'ALERTE';

export type NotificationPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export interface Notification {
  id: number;
  title: string;
  message: string | null;
  type: NotificationType;
  priority: NotificationPriority;
  read: boolean;
  createdAt: string;

  candidatId?: number | null;
  candidatureId?: number | null;
  offreId?: number | null;
  entretienId?: number | null;

  actionUrl?: string | null;
  aiGenerated?: boolean;
}

export interface PageResultNotifications {
  content: Notification[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/**
 * Fonctionnalité ajoutée (Phase 4 : préférences) — quelles catégories de
 * notifications génèrent réellement une notification pour l'utilisateur
 * connecté. Un compte n'ayant jamais modifié ses préférences reçoit toutes
 * les catégories (voir NotificationService#obtenirPreferences côté backend).
 */
export interface NotificationPreferences {
  candidature: boolean;
  candidat: boolean;
  entretien: boolean;
  offre: boolean;
  ia: boolean;
  systeme: boolean;
  alerte: boolean;
}

export interface RechercheNotifications {
  search?: string;
  type?: NotificationType | '';
  /** Valeur unique ("URGENT") ou liste séparée par des virgules
   * ("IMPORTANT,URGENT") pour le filtre "Prioritaires". */
  priority?: string;
  read?: boolean;
  /** "recentes" (défaut), "anciennes" ou "priorite" — voir NotificationService#trier côté backend. */
  tri?: 'recentes' | 'anciennes' | 'priorite';
  page?: number;
  size?: number;
}
