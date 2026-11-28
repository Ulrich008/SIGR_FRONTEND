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
  /** Budget inscrit au Plan de Travail Annuel */
  inscritPta?: boolean;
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
  inscritPta?: boolean;
  /** coutEstimatif > 0 */
  incidenceFinanciere?: boolean;
}
