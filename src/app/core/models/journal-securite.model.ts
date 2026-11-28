/** DGI : journal de sécurité (habilitations, connexions, données personnelles) */
export type TypeEvenementSecurite =
  | 'CONNEXION_REUSSIE' | 'CONNEXION_ECHOUEE'
  | 'COMPTE_CREE' | 'ROLE_MODIFIE' | 'PROFIL_MODIFIE' | 'UNITE_MODIFIEE' | 'MINISTERE_MODIFIE'
  | 'COMPTE_SUSPENDU' | 'COMPTE_REACTIVE' | 'COMPTE_REVOQUE' | 'COMPTE_SUPPRIME' | 'MOT_DE_PASSE_REINITIALISE'
  | 'DONNEES_PERSONNELLES_CONSULTEES' | 'DONNEES_PERSONNELLES_MODIFIEES' | 'DONNEES_PERSONNELLES_EXPORTEES';

export interface JournalSecuriteEntree {
  id: string;
  date: string;
  type: TypeEvenementSecurite;
  matriculeAuteur?: string;
  matriculeCible?: string;
  codeMinistere?: string;
  details?: string;
  adresseIp?: string;
}

export interface PageResultat<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const LIBELLES_EVENEMENT_SECURITE: Record<TypeEvenementSecurite, string> = {
  CONNEXION_REUSSIE: 'Connexion réussie',
  CONNEXION_ECHOUEE: 'Échec de connexion',
  COMPTE_CREE: 'Compte créé',
  ROLE_MODIFIE: 'Rôle modifié',
  PROFIL_MODIFIE: 'Profil modifié',
  UNITE_MODIFIEE: 'Unité modifiée',
  MINISTERE_MODIFIE: 'Ministère modifié',
  COMPTE_SUSPENDU: 'Compte suspendu',
  COMPTE_REACTIVE: 'Compte réactivé',
  COMPTE_REVOQUE: 'Compte révoqué',
  COMPTE_SUPPRIME: 'Compte supprimé',
  MOT_DE_PASSE_REINITIALISE: 'Mot de passe réinitialisé',
  DONNEES_PERSONNELLES_CONSULTEES: 'Données personnelles consultées',
  DONNEES_PERSONNELLES_MODIFIEES: 'Données personnelles modifiées',
  DONNEES_PERSONNELLES_EXPORTEES: 'Données personnelles exportées'
};

export const GROUPES_EVENEMENT_SECURITE: { libelle: string; types: TypeEvenementSecurite[] }[] = [
  { libelle: 'Habilitations', types: ['COMPTE_CREE', 'ROLE_MODIFIE', 'PROFIL_MODIFIE', 'UNITE_MODIFIEE', 'MINISTERE_MODIFIE', 'COMPTE_SUSPENDU', 'COMPTE_REACTIVE', 'COMPTE_REVOQUE', 'COMPTE_SUPPRIME', 'MOT_DE_PASSE_REINITIALISE'] },
  { libelle: 'Connexions', types: ['CONNEXION_REUSSIE', 'CONNEXION_ECHOUEE'] },
  { libelle: 'Données personnelles', types: ['DONNEES_PERSONNELLES_CONSULTEES', 'DONNEES_PERSONNELLES_MODIFIEES', 'DONNEES_PERSONNELLES_EXPORTEES'] }
];
