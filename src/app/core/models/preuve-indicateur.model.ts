/** Pièce justificative de mise en œuvre d'une action (observation IGF 1.4) */
export interface PreuveIndicateurResponse {
  id: string;
  nomFichier: string;
  typeMime: string;
  taille: number;
  description?: string;
  dateDepot: string;
  matriculeDeposant?: string;
  nomDeposant?: string;
}

/** Preuve avec son contexte, pour les vues transversales (écran Preuves, détail plan / action) */
export interface PreuveIndicateurDetail extends PreuveIndicateurResponse {
  codeIndicateur: string;
  libelleIndicateur?: string;
  codeProcessus?: string;
  libelleProcessus?: string;
  codePlan?: string;
  libellePlan?: string;
  codeAction?: string;
  libelleAction?: string;
}
