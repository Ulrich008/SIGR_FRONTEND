import { StatutSuiviRecommandation } from './suivi-recommandation.model';

export enum TypeRisque {
  STRATEGIQUE_PILOTAGE = 'STRATEGIQUE_PILOTAGE',
  OPERATIONNEL = 'OPERATIONNEL',
  FINANCIER = 'FINANCIER',
  RESSOURCES_HUMAINES = 'RESSOURCES_HUMAINES',
  ETHIQUE_DEONTOLOGIE_FRAUDE = 'ETHIQUE_DEONTOLOGIE_FRAUDE',
  JURIDIQUE = 'JURIDIQUE',
  INFORMATIQUE = 'INFORMATIQUE',
  IMAGE_REPUTATION = 'IMAGE_REPUTATION',
  GESTION_CONNAISSANCE = 'GESTION_CONNAISSANCE',
  EXTERNE = 'EXTERNE'
}

export enum StatutRisque {
  ACTIF = 'ACTIF',
  EN_COURS = 'EN_COURS',
  MAITRISE = 'MAITRISE',
  CLOTURE = 'CLOTURE',
  SUPPRIME = 'SUPPRIME'
}

export enum StrategieRisque {
  TRAITER = 'TRAITER',
  TRANSFERER = 'TRANSFERER',
  TOLERER = 'TOLERER',
  TERMINER = 'TERMINER'
}

export enum AvisRisque {
  VALIDE = 'VALIDE',
  DIFFERE = 'DIFFERE',
  REJETE = 'REJETE',
  EN_ATTENTE = 'EN_ATTENTE'
}

// Circuit de validation : Formalisation (Correspondant) -> Manager Risque
// -> CCI -> Responsable (visa) -> CCI -> CMMR -> Validée/Rejetée. Manager
// Risque et CCI ne font que relayer (action "Transmettre") ; seuls
// Responsable et CMMR rendent un avis (Valider/Différer/Rejeter). Un
// différé revient toujours à Manager Risque, qui relaie ensuite au
// Correspondant pour correction.
/**
 * Circuit de validation d'un risque (observation IGF 2.3) :
 * Manager Risque (FORMALISATION) → CCI (pré-validation) → Responsable
 * Risque / DG (RESPONSABLE) → VALIDEE. Différer ou rejeter ramène en
 * FORMALISATION chez le Manager Risque.
 */
export enum EtapeValidation {
  FORMALISATION = 'FORMALISATION',
  CCI = 'CCI',
  RESPONSABLE = 'RESPONSABLE',
  VALIDEE = 'VALIDEE',
  // Ancien circuit : n'apparaissent plus que dans l'historique
  /** @deprecated */ MANAGER_RISQUE = 'MANAGER_RISQUE',
  /** @deprecated */ CCI_VERS_RESPONSABLE = 'CCI_VERS_RESPONSABLE',
  /** @deprecated */ CCI_VERS_CMMR = 'CCI_VERS_CMMR',
  /** @deprecated */ CMMR = 'CMMR',
  /** @deprecated */ REJETEE = 'REJETEE'
}

export interface AvisRisqueRequest {
  avis: AvisRisque;
  motif?: string;
}

/** Mode de calcul des scores de maîtrise (observation IGF 1.2) */
export type ModeCalculMaitrise = 'LINEAIRE' | 'PONDERE';

export interface RisqueRequest {
  code?: string;
  libelle: string;
  /** @deprecated une seule finalité : utiliser finalites */
  finalite?: string;
  /** DGI : finalités du processus menacées par ce risque (au moins une) */
  finalites: string[];
  /** DGI : nature du risque */
  description?: string;
  /** DGI : facteurs déclencheurs */
  facteursDeclencheurs?: string[];
  /** DGI : catégorie de risques paramétrable */
  codeCategorie: string;
  causeProbable?: string[];
  consequenceProbable?: string[];
  bonnesPratiques?: string[];
  /** IGF 1.2 : LINEAIRE (défaut) ou PONDERE */
  modeCalculMaitrise?: ModeCalculMaitrise;
  /** Poids (%) par bonne pratique préfixée, requis en mode PONDERE */
  poidsBonnesPratiques?: Record<string, number>;
  strategieRisque?: StrategieRisque;
  dateIdentification: string; // ISO date string
  codeProcessus: string;
  codeCartographie?: string;
  /** @deprecated remplacé par codeCategorie */
  typeRisque?: TypeRisque;
  avis?: AvisRisque;
  motif?: string;
  transmis?: boolean;
}

export interface RisqueResponse {
  id: string;
  code: string;
  libelle: string;
  finalite?: string;
  /** DGI */
  finalites?: string[];
  description?: string;
  facteursDeclencheurs?: string[];
  codeCategorie?: string;
  libelleCategorie?: string;
  /** Cartographie définitive : validé par le SGM (CMMR) dans le bloc global */
  definitif?: boolean;
  dateValidationDefinitive?: string;
  codeValidationGlobale?: string;
  causeProbable?: string[];
  consequenceProbable?: string[];
  bonnesPratiques?: string[];
  modeCalculMaitrise?: ModeCalculMaitrise;
  poidsBonnesPratiques?: Record<string, number>;
  statut: StatutRisque;
  strategieRisque?: StrategieRisque;
  dateIdentification: string; // ISO date string
  codeProcessus: string;
  nomProcessus: string;
  idCartographie: string;
  /** Criticité de la dernière évaluation (absente si le risque n'est pas évalué) */
  scoreInherent?: number;
  scoreResiduel?: number;
  rangPriorite?: number;
  typeRisque: TypeRisque;
  avis?: AvisRisque;
  motif?: string;
  transmis?: boolean;
  etapeValidation?: EtapeValidation;
  emetteurAvisMatricule?: string;
  emetteurAvisNomComplet?: string;
  emetteurAvisCodeProfil?: string;
  emetteurAvisLibelleProfil?: string;
  /** Vrai si le risque a au moins une évaluation liée (condition pour être transmis). */
  evalue: boolean;
  statutSuivi?: StatutSuiviRecommandation;
  decisionSuivi?: string;
  dateDecisionSuivi?: string;
}

/**
 * Une entrée de l'historique des avis de validation d'un risque (Transmis,
 * Validé, Différé, Rejeté), reconstituée côté backend depuis les révisions
 * Envers — avis/motif ne gardent normalement que la dernière décision sur
 * RisqueResponse, ceci couvre tous les allers-retours passés dans le circuit.
 */
export interface AvisHistoriqueResponse {
  date: string; // ISO date-time string
  avis?: AvisRisque;
  motif?: string;
  etapeValidation?: EtapeValidation;
  matriculeAuteur?: string;
  nomAuteur?: string;
}