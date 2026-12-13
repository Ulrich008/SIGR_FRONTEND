import { StatutSuiviRecommandation } from './suivi-recommandation.model';

/** INStaD n° 9 : recommandations issues d'autres périmètres de contrôle */
export type SourceRecommandation = 'AUDIT_EXTERNE' | 'IGFR' | 'IGF' | 'COUR_DES_COMPTES' | 'PTF';
export type PrioriteRecommandation = 'HAUTE' | 'MOYENNE' | 'FAIBLE';

export interface SourceRecommandationDef {
  source: SourceRecommandation;
  /** Segment d'URL : /suivi-risques/recommandations/<slug> */
  slug: string;
  libelle: string;
  /** Libellé long affiché en sous-titre */
  description: string;
  /** Type d'import Excel correspondant (/api/imports/<type>) */
  typeImport: 'RECO_AUDIT_EXTERNE' | 'RECO_IGFR' | 'RECO_IGF' | 'RECO_COUR_DES_COMPTES' | 'RECO_PTF';
  icone: string;
}

export const SOURCES_RECOMMANDATION: SourceRecommandationDef[] = [
  { source: 'AUDIT_EXTERNE', slug: 'audit-externe', libelle: 'Audit externe', icone: 'fas fa-user-tie',
    description: 'Recommandations formulées par les cabinets et auditeurs externes', typeImport: 'RECO_AUDIT_EXTERNE' },
  { source: 'IGFR', slug: 'igfr', libelle: 'IGFR', icone: 'fas fa-landmark',
    description: 'Recommandations de l\'Inspection Générale des Finances et des Régies', typeImport: 'RECO_IGFR' },
  { source: 'IGF', slug: 'igf', libelle: 'IGF', icone: 'fas fa-building-columns',
    description: 'Recommandations de l\'Inspection Générale des Finances', typeImport: 'RECO_IGF' },
  { source: 'COUR_DES_COMPTES', slug: 'cour-des-comptes', libelle: 'Cour des comptes', icone: 'fas fa-scale-balanced',
    description: 'Recommandations issues des rapports de la Cour des comptes', typeImport: 'RECO_COUR_DES_COMPTES' },
  { source: 'PTF', slug: 'ptf', libelle: 'PTF', icone: 'fas fa-handshake',
    description: 'Recommandations des Partenaires Techniques et Financiers', typeImport: 'RECO_PTF' }
];

export const PRIORITES_RECOMMANDATION: { value: PrioriteRecommandation; label: string }[] = [
  { value: 'HAUTE', label: 'Haute' },
  { value: 'MOYENNE', label: 'Moyenne' },
  { value: 'FAIBLE', label: 'Faible' }
];

export interface RecommandationExterneRequest {
  source: SourceRecommandation;
  reference?: string | null;
  mission: string;
  dateRapport?: string | null;
  constat?: string | null;
  recommandation: string;
  priorite: PrioriteRecommandation;
  codeUnite: string;
  responsable?: string | null;
  echeance?: string | null;
}

export interface SuiviRecommandationExterneRequest {
  statutSuivi: StatutSuiviRecommandation;
  commentaire?: string | null;
}

export interface RecommandationExterneResponse {
  code: string;
  source: SourceRecommandation;
  libelleSource: string;
  reference?: string;
  mission: string;
  dateRapport?: string;
  constat?: string;
  recommandation: string;
  priorite: PrioriteRecommandation;
  codeUnite: string;
  libelleUnite: string;
  responsable?: string;
  echeance?: string;
  enRetard: boolean;
  statutSuivi: StatutSuiviRecommandation;
  commentaireSuivi?: string;
  dateSuivi?: string;
  creePar?: string;
  dateCreation?: string;
}
