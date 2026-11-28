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
}
