import { CategorieNotification, TypeNotification } from '../models/notification.model';

/** Libellé d'un type de notification ou d'alerte (partagé liste / détail) */
export function libelleTypeNotification(type: TypeNotification | string): string {
  switch (type) {
    // ----- Notifications (événements)
    case 'RISQUE_EN_ATTENTE_VALIDATION':          return 'Risque transmis pour validation';
    case 'RISQUE_DECISION_VALIDATION':            return 'Décision sur un risque';
    case 'PROCESSUS_EN_ATTENTE_VALIDATION':       return 'Processus transmis pour validation';
    case 'PROCESSUS_DECISION_VALIDATION':         return 'Décision sur un processus';
    case 'EVALUATION_EN_ATTENTE_VALIDATION':      return 'Évaluation transmise pour validation';
    case 'EVALUATION_DECISION_VALIDATION':        return 'Décision sur une évaluation';
    case 'PLAN_MITIGATION_EN_ATTENTE_VALIDATION': return 'Plan de mitigation transmis pour validation';
    case 'PLAN_MITIGATION_DECISION_VALIDATION':   return 'Décision sur un plan de mitigation';
    case 'BLOC_EN_ATTENTE_VALIDATION':            return 'Cartographie consolidée transmise';
    case 'BLOC_DECISION_VALIDATION':              return 'Décision sur la cartographie consolidée';
    case 'PARTAGE_EVALUATION_RECU':               return 'Évaluation partagée avec votre structure';
    case 'PARTAGE_EVALUATION_REPONSE':            return 'Réponse à un partage d\'évaluation';
    case 'CAMPAGNE_LANCEE':                       return 'Campagne d\'actualisation lancée';
    case 'CAMPAGNE_CLOTUREE':                     return 'Campagne d\'actualisation clôturée';
    case 'CAMPAGNE_RELANCE':                      return 'Rappel : actualisation de la cartographie';
    case 'ACTION_ECHEANCE_PROCHE':                return 'Rappel : échéance d\'action proche';
    case 'INDICATEUR_ECHEANCE_PROCHE':            return 'Rappel : échéance d\'indicateur proche';
    // ----- Alertes (action attendue non faite au-delà du délai)
    case 'VALIDATION_EN_RETARD':                  return 'Validation en attente';
    case 'CORRECTION_EN_RETARD':                  return 'Correction en attente';
    case 'RISQUE_EN_ATTENTE_TRANSMISSION':        return 'Risque à corriger et retransmettre';
    case 'RISQUE_SANS_MITIGATION':                return 'Risque sans plan de mitigation';
    case 'RISQUE_SANS_ACTIONS_EN_COURS':          return 'Risque sans actions en cours';
    case 'INDICATEUR_SEUIL_DEPASSE':              return 'Seuil d\'indicateur dépassé';
    case 'ACTION_EN_RETARD':                      return 'Action en retard';
    case 'ACTION_ESCALADE':                       return 'Escalade : retard persistant';
    case 'ACTION_FINANCIERE_HORS_PTA':            return 'Action financière hors PTAR';
    case 'RECOMMANDATION_CI_ECHUE':               return 'Recommandations CI échues';
    case 'CAMPAGNE_A_LANCER':                     return 'Campagne d\'actualisation à lancer';
    case 'CAMPAGNE_ECHUE':                        return 'Campagne d\'actualisation échue';
    default:                                      return type;
  }
}

/** Textes propres à chaque catégorie (pages, en-tête, menu) */
export const CATEGORIES: Record<CategorieNotification, {
  base: string; menu: string; titre: string; surtitre: string; description: string; vide: string; unite: string;
}> = {
  ALERTE: {
    base: '/alertes',
    menu: 'Alertes',
    titre: 'Centre d\'alertes',
    surtitre: 'Actions en attente',
    description: 'Une action attendue de vous n\'a pas été faite dans le délai (72 h par défaut), ou un élément a besoin de votre intervention.',
    vide: 'Aucune alerte : rien n\'attend votre action au-delà du délai.',
    unite: 'alerte(s)'
  },
  NOTIFICATION: {
    base: '/notifications',
    menu: 'Notifications',
    titre: 'Centre de notifications',
    surtitre: 'Événements',
    description: 'Informations sur les actions faites par d\'autres profils et qui vous concernent (transmissions, avis, décisions).',
    vide: 'Aucune notification pour le moment.',
    unite: 'notification(s)'
  }
};

/** Lien vers l'élément concerné par une notification ou une alerte (null si aucun) */
export function lienNotification(n: { type: TypeNotification | string; codeElement?: string; titre?: string }): string[] | null {
  const type = n.type;
  const c = n.codeElement;
  if (type.startsWith('BLOC_')) return ['/validation-globale'];
  if (type === 'CAMPAGNE_A_LANCER') return ['/campagnes-actualisation'];
  if (type === 'PARTAGE_EVALUATION_RECU') return ['/evaluations', 'partages'];
  if (type === 'PARTAGE_EVALUATION_REPONSE') return ['/evaluations', 'partages', 'envoyes'];
  if (!c) return null;
  if (type === 'VALIDATION_EN_RETARD' || type === 'CORRECTION_EN_RETARD') {
    const t = n.titre || '';
    if (t.startsWith('Processus')) return ['/processus', c];
    if (t.startsWith('Risque')) return ['/risques', c];
    if (t.startsWith('Évaluation')) return ['/evaluations', c];
    if (t.startsWith('Plan')) return ['/plans-mitigation', c];
    return ['/validation-globale'];
  }
  if (type.startsWith('RISQUE_')) return ['/risques', c];
  if (type.startsWith('ACTION_')) return ['/actions', c];
  if (type.startsWith('PROCESSUS_')) return ['/processus', c];
  if (type.startsWith('EVALUATION_')) return ['/evaluations', c];
  if (type.startsWith('PLAN_MITIGATION_')) return ['/plans-mitigation', c];
  if (type.startsWith('CAMPAGNE_')) return ['/campagnes-actualisation', c];
  if (type === 'RECOMMANDATION_CI_ECHUE') return ['/controle-interne/rapports', c];
  return ['/indicateurs', c];
}

/** Durée écoulée lisible (« il y a 3 j », « il y a 5 h ») */
export function depuis(date: string | undefined): string {
  if (!date) return '';
  const ms = Date.now() - new Date(date).getTime();
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return 'il y a ' + Math.max(1, Math.floor(ms / 60_000)) + ' min';
  if (h < 48) return 'il y a ' + h + ' h';
  return 'il y a ' + Math.floor(h / 24) + ' j';
}
