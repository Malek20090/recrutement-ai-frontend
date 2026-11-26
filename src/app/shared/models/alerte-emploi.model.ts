export type FrequenceAlerte = 'IMMEDIATE' | 'QUOTIDIENNE' | 'HEBDOMADAIRE';

export interface AlerteEmploi {
  id?: number;
  motCle: string | null;
  localisation: string | null;
  typeContrat: string | null;
  teletravail: boolean;
  frequence: FrequenceAlerte;
  dateCreation?: string | null;
}

export interface AlerteEmploiPayload {
  motCle: string | null;
  localisation: string | null;
  typeContrat: string | null;
  teletravail: boolean;
  frequence: FrequenceAlerte;
}
