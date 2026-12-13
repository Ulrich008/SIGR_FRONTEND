/** Ligne du répertoire des processus / synoptique des risques (INStaD n° 3) */
export interface RepertoireProcessusLigne {
  codeMinistere?: string;
  nomMinistere?: string;
  codeUaPrincipale?: string;
  libelleUaPrincipale?: string;
  processusPrincipal?: string;
  codeUaParent?: string;
  libelleUaParent?: string;
  processusManagement?: string;
  codeDirection?: string;
  libelleDirection?: string;
  codeProcessus?: string;
  libelleProcessus?: string;
  typeProcessus?: 'METIER' | 'SUPPORT' | 'PILOTAGE';
  pilote?: string;
  codeRisque?: string;
  libelleRisque?: string;
  scoreResiduel?: number;
  rangPriorite?: number;
  criticite?: string;
}
