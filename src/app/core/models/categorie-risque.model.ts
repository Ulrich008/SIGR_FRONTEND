/** DGI : catégorie de risques paramétrable (risques sectoriels) */
export interface CategorieRisqueRequest {
  code?: string;
  libelle: string;
  description?: string;
  actif?: boolean;
  /** Super administrateur uniquement : vide = catégorie commune */
  codeMinistere?: string | null;
  codeUniteSuivi?: string | null;
}

export interface CategorieRisqueResponse {
  code: string;
  libelle: string;
  description?: string;
  actif: boolean;
  codeMinistere?: string;
  libelleMinistere?: string;
  codeUniteSuivi?: string;
  libelleUniteSuivi?: string;
  nbRisques: number;
}
