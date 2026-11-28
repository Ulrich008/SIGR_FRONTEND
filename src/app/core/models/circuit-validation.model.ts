import { AvisRisque, EtapeValidation } from './risque.model';

/**
 * Circuit de validation (IGF 2.3) commun aux processus, évaluations et
 * plans de mitigation : Manager Risque -> CCI (pré-validation) -> DG
 * (Responsable Risque, validation) -> Validé. Différer / Rejeter renvoie
 * en formulation chez le Manager Risque.
 */
export interface EtatValidationFields {
  etapeValidation?: EtapeValidation;
  avisValidation?: AvisRisque;
  motifValidation?: string;
  emetteurAvis?: string;
  dateDerniereEtape?: string;
}

export type TypeElementCircuit = 'PROCESSUS' | 'RISQUE' | 'EVALUATION' | 'PLAN_MITIGATION';

export const LIBELLES_TYPE_ELEMENT: Record<TypeElementCircuit, string> = {
  PROCESSUS: 'Processus',
  RISQUE: 'Risque',
  EVALUATION: 'Évaluation',
  PLAN_MITIGATION: 'Plan de mitigation'
};

export function libelleEtapeValidation(etape?: EtapeValidation | string, avis?: AvisRisque | string): string {
  switch (etape ?? 'FORMALISATION') {
    case 'CCI': return 'Pré-validation CCI';
    case 'RESPONSABLE': return 'Validation DG';
    case 'VALIDEE': return 'Validé';
    case 'FORMALISATION':
      if (avis === 'DIFFERE') return 'Différé — à corriger';
      if (avis === 'REJETE') return 'Rejeté — à corriger';
      return 'En formulation';
    default: return String(etape);
  }
}

export function classeEtapeValidation(etape?: EtapeValidation | string, avis?: AvisRisque | string): string {
  switch (etape ?? 'FORMALISATION') {
    case 'CCI': return 'bg-amber-100 text-amber-700';
    case 'RESPONSABLE': return 'bg-blue-100 text-blue-700';
    case 'VALIDEE': return 'bg-emerald-100 text-emerald-700';
    default:
      return avis === 'DIFFERE' || avis === 'REJETE'
        ? 'bg-red-100 text-red-700'
        : 'bg-slate-100 text-slate-700';
  }
}

// ================= VALIDATION GLOBALE (CCI -> DG -> SGM / CMMR) =================

export type EtapeBloc = 'CONSOLIDATION' | 'DG' | 'CMMR' | 'VALIDEE';

export interface CompteurElement {
  type: TypeElementCircuit;
  libelleType: string;
  total: number;
  valides: number;
}

export interface ElementBloquant {
  type: TypeElementCircuit;
  code: string;
  libelle: string;
  /** Étape actuelle, ou NON_EVALUE pour un risque sans évaluation */
  etape: string;
}

export interface EtatConsolidation {
  compteurs: CompteurElement[];
  elementsBloquants: ElementBloquant[];
  complet: boolean;
}

export interface ValidationGlobaleResponse {
  id: string;
  code: string;
  libelle: string;
  annee: number;
  codeMinistere: string;
  nomMinistere?: string;
  etape: EtapeBloc;
  avis?: AvisRisque;
  motif?: string;
  emetteurAvis?: string;
  dateDerniereEtape?: string;
  dateCreation?: string;
  nbProcessus?: number;
  nbRisques?: number;
  nbEvaluations?: number;
  nbPlans?: number;
  consolidation?: EtatConsolidation;
}

export interface ValidationGlobaleRequest {
  libelle?: string;
  annee?: number;
  codeMinistere?: string;
}

export function libelleEtapeBloc(etape?: EtapeBloc): string {
  switch (etape) {
    case 'CONSOLIDATION': return 'Consolidation CCI';
    case 'DG': return 'Validation globale DG';
    case 'CMMR': return 'Validation finale SGM (CMMR)';
    case 'VALIDEE': return 'Validation finale obtenue';
    default: return '—';
  }
}
