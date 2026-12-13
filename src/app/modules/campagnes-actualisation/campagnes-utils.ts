import { CampagneActualisationResponse } from '../../core/models/campagne-actualisation.model';

export function formatDateFr(d?: string | null): string {
  if (!d) return '—';
  return new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('fr-FR');
}

export function tailleFichier(octets?: number): string {
  if (!octets) return '';
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / 1024 / 1024).toFixed(1)} Mo`;
}

/** Texte et couleur de l'échéance d'une campagne en cours */
export function echeanceCampagne(c: CampagneActualisationResponse): { texte: string; classe: string } | null {
  if (c.statut !== 'EN_COURS' || c.joursRestants === null || c.joursRestants === undefined) return null;
  const j = c.joursRestants;
  if (j < 0) return { texte: `Échéance dépassée de ${-j} j`, classe: 'bg-red-50 text-red-700 ring-red-200' };
  if (j === 0) return { texte: 'Échéance aujourd\'hui', classe: 'bg-amber-50 text-amber-700 ring-amber-200' };
  return { texte: `${j} j restant${j > 1 ? 's' : ''}`, classe: j <= 7 ? 'bg-amber-50 text-amber-700 ring-amber-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200' };
}

export function telechargerBlob(blob: Blob, nom: string): void {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}
