export enum StatutAction {
  EN_COURS = 'EN_COURS',
  TERMINEE = 'TERMINEE',
  EN_RETARD = 'EN_RETARD',
  ANNULEE = 'ANNULEE'
}

export interface ActionRequest {
  libelles: string[];
  dateDebut: string;
  dateFin: string;
  statut: StatutAction;
  /** Facultatif : le plan est généré à partir des actions */
  codePlan?: string;
  codeRisque: string;
  bonnePratique: string;
  matriculeResponsable: string;
  /** Budget prévu en FCFA (IGF 1.5) */
  coutEstimatif?: number;
  /** Code budgétaire de l'action (colonne du PTAR) */
  codeBudget?: string;
  /** Rubrique « Coût » (INStaD n° 6) */
  sourceFinancement?: string;
  ligneBudgetaire?: string;
  /** Budget inscrit au Plan de Travail Annuel */
  inscritPta?: boolean;

  // ---- Programmation PTAR ----
  /** Pondération des actions du risque */
  modePoidsActions?: ModePoidsActions;
  /** Poids (%) de l'action en mode pondéré */
  poids?: number | null;
  /** Mode pondéré : poids des autres actions du risque, par code */
  poidsAutresActions?: Record<string, number>;
  tauxPrevuT1?: number | null;
  tauxPrevuT2?: number | null;
  tauxPrevuT3?: number | null;
  tauxPrevuT4?: number | null;
  modeExecution?: ModeExecution | null;
  /** Valeur réalisée (%) */
  valeurRealisee?: number | null;
  commentaireEcart?: string | null;
}

export interface ActionResponse {
  code: string;
  libelles: string[];
  dateDebut: string;
  dateFin: string;
  statut: StatutAction;
  codePlan?: string;
  codeRisque: string;
  bonnePratique: string;
  matriculeResponsable: string;
  nomResponsable: string;
  coutEstimatif?: number;
  codeBudget?: string;
  sourceFinancement?: string;
  ligneBudgetaire?: string;
  inscritPta?: boolean;
  /** coutEstimatif > 0 */
  incidenceFinanciere?: boolean;

  // ---- Programmation PTAR ----
  modePoidsActions?: ModePoidsActions;
  poids?: number | null;
  /** Poids retenu : saisi (pondéré) ou 100 / n (linéaire) */
  poidsEffectif?: number | null;
  tauxPrevuT1?: number | null;
  tauxPrevuT2?: number | null;
  tauxPrevuT3?: number | null;
  tauxPrevuT4?: number | null;
  modeExecution?: ModeExecution | null;
  /** Somme des taux prévus des trimestres */
  valeurPrevue?: number;
  valeurRealisee?: number | null;
  /** Performance physique globale = réalisé / prévu */
  ppg?: number | null;
  etatPerformance?: EtatPerformance | null;
  libelleEtatPerformance?: string | null;
  commentaireEcart?: string | null;
}

export type ModePoidsActions = 'LINEAIRE' | 'PONDERE';
export type ModeExecution = 'DIRECT' | 'INDIRECT';
export type EtatPerformance = 'ATTEINT' | 'NON_ATTEINT' | 'EN_COURS';

export const LIBELLE_MODE_EXECUTION: Record<ModeExecution, string> = {
  DIRECT: 'Direct',
  INDIRECT: 'Indirect'
};

/** Badge de la PPG : vert atteint, rouge non atteint, bleu en cours */
export const STYLE_ETAT_PERFORMANCE: Record<EtatPerformance, string> = {
  ATTEINT: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  NON_ATTEINT: 'bg-red-50 text-red-700 ring-red-200',
  EN_COURS: 'bg-sky-50 text-sky-700 ring-sky-200'
};

/** Pondération actuelle des actions (non annulées) d'un risque */
export interface PonderationActions {
  modePoidsActions: ModePoidsActions;
  actions: { code: string; libelle: string; poids: number | null }[];
}
