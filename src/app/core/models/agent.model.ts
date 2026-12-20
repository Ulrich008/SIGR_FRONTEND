export type Sexe = 'MASCULIN' | 'FEMININ';
export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'AGENT';

export interface AgentRequest {
  matricule: string;
  password: string;
  npi?: string;
  nom: string;
  prenoms: string;
  sexe: Sexe;
  role: Role;
  codeProfil: string;        // ← nouveau champ obligatoire
  dateNaissance: string;
  datePriseService: string;
  codeUnite: string;
  codeMinistere: string;     // ← nouveau champ pour multi-ministères
  email?: string;            // ← optionnel, sert aux notifications par email
  /** NPI déjà connu dans un autre ministère : CUMULER ou METTRE_FIN */
  choixNpiExistant?: 'CUMULER' | 'METTRE_FIN';
}

export interface AgentResponse {
  id: string;
  matricule: string;
  npi?: string;
  nom: string;
  prenoms: string;
  sexe: Sexe;
  role: Role;
  codeProfil?: string;       // ← retourné par le backend
  libelleProfil?: string;    // ← libellé du profil pour affichage
  enabled: boolean;
  dateNaissance: string;
  datePriseService: string;
  codeUnite: string;
  libelleUnite?: string;
  codeMinistere?: string;    // ← nouveau champ pour multi-ministères
  libelleMinistere?: string; // ← libellé du ministère pour affichage
  sigleMinistere?: string;   // ← sigle du ministère pour affichage compact (header)
  email?: string;            // ← optionnel, sert aux notifications par email
  /** DGI : compte révoqué définitivement (ne peut plus être réactivé) */
  revoque?: boolean;
  /** Motif de la dernière suspension ou révocation */
  motifStatut?: string;
  dateStatut?: string;
}