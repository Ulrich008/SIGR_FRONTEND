/** Partage d'une évaluation avec une autre structure (transfert de tout ou partie du risque) */
export type StatutPartage = 'EN_ATTENTE' | 'ACCEPTE' | 'REFUSE' | 'ANNULE' | 'TRANSMIS';
export type TypeTransfert = 'GLOBAL' | 'PARTIEL';

/**
 * Destinataire : une structure du système (codeUniteDestinataire) ou une
 * structure extérieure saisie librement (structureExterne), l'un ou l'autre.
 */
export interface PartageEvaluationRequest {
  codeUniteDestinataire?: string | null;
  structureExterne?: string | null;
  typeTransfert: TypeTransfert;
  /** Transfert partiel : bonnes pratiques inexistantes transférées */
  pratiques?: string[];
  echeance?: string | null;
  message?: string | null;
}

/** Bonne pratique inexistante candidate au transfert partiel */
export interface PratiqueTransferable {
  libelle: string;
  transferee: boolean;
  transfereeA?: string;
}

export interface PiecePartage {
  id: string;
  codePartage: string;
  nomFichier: string;
  typeMime: string;
  taille: number;
}

export interface ReponsePartageRequest {
  accepte: boolean;
  commentaire?: string | null;
}

export interface StructurePartage {
  code: string;
  libelle: string;
  codeMinistere?: string;
  sigleMinistere?: string;
}

export interface PartageEvaluationResponse {
  code: string;
  statut: StatutPartage;
  libelleStatut: string;
  codeEvaluation: string;
  codeRisque?: string;
  libelleRisque?: string;
  libelleProcessus?: string;
  scoreInherent?: number;
  scoreResiduel?: number;
  strategie?: string;
  codeUniteOrigine: string;
  libelleUniteOrigine: string;
  sigleMinistereOrigine?: string;
  codeUniteDestinataire?: string;
  libelleUniteDestinataire: string;
  sigleMinistereDestinataire?: string;
  /** Destinataire hors du système */
  externe: boolean;
  typeTransfert: TypeTransfert;
  libelleTypeTransfert: string;
  pratiquesTransferees: string[];
  pieces: PiecePartage[];
  echeance?: string;
  message?: string;
  partagePar: string;
  nomPartagePar?: string;
  datePartage: string;
  reponduPar?: string;
  nomReponduPar?: string;
  dateReponse?: string;
  commentaireReponse?: string;
  peutRepondre: boolean;
  peutAnnuler: boolean;
}

/** Couleurs du badge de statut */
export const STYLE_STATUT_PARTAGE: Record<StatutPartage, string> = {
  EN_ATTENTE: 'bg-sky-50 text-sky-700 ring-sky-200',
  ACCEPTE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REFUSE: 'bg-red-50 text-red-700 ring-red-200',
  ANNULE: 'bg-slate-100 text-slate-600 ring-slate-200',
  TRANSMIS: 'bg-indigo-50 text-indigo-700 ring-indigo-200'
};

/** Pièces justificatives acceptées (mêmes formats que les preuves d'indicateurs) */
export const EXTENSIONS_PIECES = ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx', 'xls', 'xlsx'];
export const PIECES_MAX = 5;
export const TAILLE_PIECE_MAX = 5 * 1024 * 1024;
