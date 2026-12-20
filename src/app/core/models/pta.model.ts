import { EtatPerformance, ModePoidsActions } from './action.model';

/** Plan de Travail Annuel relatif aux risques (canevas INStaD n° 7) */
export interface PtaResponse {
  annee: number;
  codeMinistere: string;
  sigleMinistere?: string;
  nomMinistere?: string;
  codeUnite?: string | null;
  unites: PtaUnite[];
  /** En milliers de FCFA */
  montantTotal: number;
  nombreActions: number;
  /** Risques acceptables ou non évalués, écartés du PTAR */
  nombreRisquesExclus: number;
}

/** Couleurs des niveaux de risque retenus au PTAR */
export const STYLE_NIVEAU_PTA: Record<number, string> = {
  3: 'bg-red-50 text-red-700 ring-red-200',
  2: 'bg-orange-50 text-orange-700 ring-orange-200'
};

export interface PtaUnite { code: string; libelle: string; processus: PtaProcessus[]; }
export interface PtaProcessus { code: string; libelle: string; finalite?: string; risques: PtaRisque[]; }

export interface PtaRisque {
  numero: string;
  code: string;
  libelle: string;
  rangPriorite?: number;
  niveau?: string;
  modePoidsActions: ModePoidsActions;
  sommePoids: number;
  poidsValides: boolean;
  actions: PtaAction[];
}

export interface PtaAction {
  code: string;
  libelle: string;
  codeBudgetaire?: string;
  montantProgramme?: number;
  dateDebut?: string;
  dateFin?: string;
  poids?: number;
  prevuT1?: number;
  prevuT2?: number;
  prevuT3?: number;
  prevuT4?: number;
  uaResponsable?: string;
  responsable?: string;
  indicateurs: string[];
  valeurPrevue?: number;
  valeurRealisee?: number;
  ppg?: number;
  etatPerformance?: EtatPerformance;
  libelleEtatPerformance?: string;
  modeExecution?: string;
  commentaireEcart?: string;
}

/** Ministères et UA pour lesquels l'utilisateur peut générer un PTAR */
export interface PtaPerimetre {
  code: string;
  sigle?: string;
  nom?: string;
  unites: { code: string; libelle: string }[];
}

export interface PtaCriteres {
  codeMinistere: string;
  codeUnite?: string | null;
  annee: number;
}
