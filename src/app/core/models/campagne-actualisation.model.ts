/** Campagnes semestrielles d'actualisation de la cartographie (INStaD n° 4) */
export type StatutCampagne = 'EN_COURS' | 'CLOTUREE';

export interface LigneCampagne {
  codeRisque: string;
  libelleRisque: string;
  codeProcessus?: string;
  libelleProcessus?: string;
  codeUnite?: string;
  libelleUnite?: string;
  proprietaire?: string;
  dateEvaluation?: string;
  scoreInherent?: number;
  scoreResiduel?: number;
  criticite: string;
  actualise: boolean;
}

export interface CampagneActualisationResponse {
  code: string;
  codeMinistere: string;
  nomMinistere: string;
  annee: number;
  semestre: number;
  libelle: string;
  dateLancement: string;
  dateLimite: string;
  instructions?: string;
  statut: StatutCampagne;
  noteReference?: string;
  noteNomFichier: string;
  noteTaille: number;
  lancePar?: string;
  dateCloture?: string;
  cloturePar?: string;
  nbRisques: number;
  nbActualises: number;
  tauxActualisation: number;
  joursRestants?: number | null;
  lignes?: LigneCampagne[] | null;
}

export interface SemestreCourant {
  annee: number;
  semestre: number;
  debut: string;
  fin: string;
  lancee: boolean;
  campagneEnCours: boolean;
}

export interface LancementCampagne {
  annee: number;
  semestre: number;
  dateLimite: string;
  instructions?: string;
  noteReference?: string;
  codeMinistere?: string;
  note: File;
}
