import { EtatValidationFields } from './circuit-validation.model';
import { EtapeValidation } from './risque.model';

/** Fréquence de l'opération évaluée */
export type FrequenceOperation = 'MENSUELLE' | 'TRIMESTRIELLE' | 'SEMESTRIELLE' | 'ANNUELLE';

export const FREQUENCE_OPERATION_OPTIONS: { value: FrequenceOperation; label: string }[] = [
  { value: 'MENSUELLE', label: 'Mensuelle' },
  { value: 'TRIMESTRIELLE', label: 'Trimestrielle' },
  { value: 'SEMESTRIELLE', label: 'Semestrielle' },
  { value: 'ANNUELLE', label: 'Annuelle' }
];

export function libelleFrequenceOperation(frequence?: string | null): string {
  return FREQUENCE_OPERATION_OPTIONS.find(f => f.value === frequence)?.label ?? '—';
}

export interface EvaluationRequest {
  impactInherent: number;
  probabiliteInherente: number;
  protection: number;
  prevention: number;

  controleExistants?: string;
  controleInexistants?: string;
  dejaSurvenu?: boolean;

  dateDebut?: string;
  dateFin?: string;

  frequence: FrequenceOperation;

  recommandation?: string;

  codeRisque: string;
  matriculeAgent?: string;
}

export interface EvaluationResponse extends EtatValidationFields {
  id: string;
  code: string;

  impactInherent: number;
  probabiliteInherente: number;
  scoreInherent: number;

  protection: number;
  prevention: number;

  controleExistants?: string;
  controleInexistants?: string;
  dejaSurvenu?: boolean;

  impactResiduel: number;
  probabiliteResiduelle: number;
  scoreResiduel: number;

  rangPriorite: number;
  libellePriorite?: string;

  strategieRisque?: string;
  strategieRisqueDescription?: string;

  dateDebut?: string;
  dateFin?: string;

  frequence?: FrequenceOperation;

  recommandation?: string;

  codeRisque: string;
  libelleRisque: string;
  idRisque: string;

  /** État du risque parent, pour verrouiller l'édition tant qu'il est transmis et hors Formalisation. */
  risqueTransmis?: boolean;
  risqueEtapeValidation?: EtapeValidation;

  matriculeAgent?: string;
  nomAgent?: string;
}
