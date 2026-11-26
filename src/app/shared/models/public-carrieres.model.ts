/**
 * Fonctionnalité ajoutée : page publique "Carrières" (sans authentification).
 * Reflète PublicCarrieresDtos côté backend (PublicCarrieresService /
 * PublicController) — volontairement plus restreint que EntrepriseDto /
 * Offre : aucune coordonnée de contact interne n'est exposée ici.
 */

export interface PublicEntreprise {
  id: number;
  nom: string;
  logoUrl: string | null;
  secteur: string | null;
  siteWeb: string | null;
  localisation: string | null;
  description: string | null;
  taille: string | null;
  anneeCreation: number | null;
  employeeCount: number | null;
  coverImageUrl: string | null;
  technologies: string[];
  linkedinUrl: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  twitterUrl: string | null;
  offresActivesCount: number;
}

export interface PublicOffre {
  id: number;
  titre: string;
  description: string | null;
  ville: string | null;
  typeContrat: string | null;
  modeTravail: string | null;
  niveauExperience: string | null;
  experienceMinAnnees: number | null;
  niveauEtudes: string | null;
  salaireMin: number | null;
  salaireMax: number | null;
  datePublication: string | null;
  reference: string | null;
}
