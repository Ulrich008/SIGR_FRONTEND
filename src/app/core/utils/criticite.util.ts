/**
 * Hiérarchisation des risques (observation INStaD n° 2) : classement par
 * ordre décroissant du score de criticité résiduelle, puis inhérente.
 * Un élément non évalué (scores absents) est placé en fin de liste.
 */
export type TriListe = 'criticite' | 'date';

export interface AvecCriticite {
  scoreResiduel?: number | null;
  scoreInherent?: number | null;
}

export function comparerCriticite(a: AvecCriticite, b: AvecCriticite): number {
  const r = (b.scoreResiduel ?? -1) - (a.scoreResiduel ?? -1);
  if (r !== 0) return r;
  return (b.scoreInherent ?? -1) - (a.scoreInherent ?? -1);
}

/** Niveau de criticité d'après le rang de priorité (1 faible, 2 moyen, 3 critique) */
export function libelleCriticite(rangPriorite?: number | null): string {
  switch (rangPriorite) {
    case 3: return 'Critique';
    case 2: return 'Moyen';
    case 1: return 'Faible';
    default: return 'Non évalué';
  }
}

export function classeCriticite(rangPriorite?: number | null): string {
  switch (rangPriorite) {
    case 3: return 'bg-red-100 text-red-700';
    case 2: return 'bg-amber-100 text-amber-700';
    case 1: return 'bg-emerald-100 text-emerald-700';
    default: return 'bg-slate-100 text-slate-500';
  }
}
