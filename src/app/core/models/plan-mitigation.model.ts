import { EtatValidationFields } from './circuit-validation.model';
export enum StatutPlanMitigation {
  EN_COURS = 'EN_COURS',
  PLANIFIE = 'PLANIFIE',
  TERMINE = 'TERMINE',
  CLOTURE = 'CLOTURE'
}

export interface PlanMitigationRequest {
  description?: string;
  libelle?: string;
  dateCreation: string;
  codesRisques: string[];
}

/** Génération automatique : on choisit, rien n'est saisi */
export interface GenerationPlanMitigationRequest {
  codeUnite?: string;
  codesProcessus: string[];
  codesActions: string[];
  codesIndicateurs: string[];
}

export interface PlanMitigationResponse extends EtatValidationFields {
  id: string;
  code: string;
  description?: string;
  libelle?: string;
  dateCreation: string;
  statut: StatutPlanMitigation;
  codesRisques: string[];
  libellesRisques: string[];
  /** Processus des risques couverts */
  codesProcessus?: string[];
  libellesProcessus?: string[];
  /** Unités administratives de ces processus */
  codesUnites?: string[];
  libellesUnites?: string[];
  /** Rubrique « Coût » consolidée (INStaD n° 6) */
  coutTotal?: number;
  coutInscritPta?: number;
  nbActionsIncidenceFinanciere?: number;
  lignesCout?: LigneCoutPlan[];
}

/** Action à incidence financière d'un plan de mitigation */
export interface LigneCoutPlan {
  codeAction: string;
  libelleAction: string;
  montant: number;
  sourceFinancement?: string;
  ligneBudgetaire?: string;
  responsable?: string;
  echeance?: string;
  inscritPta?: boolean;
}
