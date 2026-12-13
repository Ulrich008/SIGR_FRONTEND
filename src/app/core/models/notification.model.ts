export type TypeNotification =
  | 'RISQUE_SANS_MITIGATION'
  | 'RISQUE_SANS_ACTIONS_EN_COURS'
  | 'INDICATEUR_SEUIL_DEPASSE'
  | 'INDICATEUR_ECHEANCE_PROCHE'
  | 'RISQUE_EN_ATTENTE_VALIDATION'
  | 'RISQUE_EN_ATTENTE_TRANSMISSION'
  | 'RISQUE_DECISION_VALIDATION'
  | 'ACTION_ECHEANCE_PROCHE'
  | 'ACTION_EN_RETARD'
  | 'ACTION_FINANCIERE_HORS_PTA'
  // IGF 2.3 — circuit étendu et validation globale
  | 'PROCESSUS_EN_ATTENTE_VALIDATION'
  | 'PROCESSUS_DECISION_VALIDATION'
  | 'EVALUATION_EN_ATTENTE_VALIDATION'
  | 'EVALUATION_DECISION_VALIDATION'
  | 'PLAN_MITIGATION_EN_ATTENTE_VALIDATION'
  | 'PLAN_MITIGATION_DECISION_VALIDATION'
  | 'BLOC_EN_ATTENTE_VALIDATION'
  | 'BLOC_DECISION_VALIDATION'
  // DGI — escalade et relances
  | 'ACTION_ESCALADE'
  | 'RECOMMANDATION_CI_ECHUE'
  // INStaD n° 4 — campagnes semestrielles d'actualisation de la cartographie
  | 'CAMPAGNE_A_LANCER'
  | 'CAMPAGNE_LANCEE'
  | 'CAMPAGNE_RELANCE'
  | 'CAMPAGNE_ECHUE'
  | 'CAMPAGNE_CLOTUREE'
  // Partage d'une évaluation avec une autre structure
  | 'PARTAGE_EVALUATION_RECU'
  | 'PARTAGE_EVALUATION_REPONSE'
  // Alertes : action attendue non faite au-delà du délai (72 h)
  | 'VALIDATION_EN_RETARD'
  | 'CORRECTION_EN_RETARD';

/** Notification = événement ; alerte = action attendue non faite au-delà du délai */
export type CategorieNotification = 'NOTIFICATION' | 'ALERTE';

export type SeveriteAlerte = 'CRITIQUE' | 'HAUTE' | 'MOYENNE' | 'FAIBLE';

export interface NotificationResponse {
  id: string;
  type: TypeNotification;
  categorie?: CategorieNotification;
  titre: string;
  description: string;
  codeElement: string;
  libelleElement: string;
  codeProcessus?: string;
  libelleProcessus?: string;
  severite: SeveriteAlerte;
  dateAlerte: string;
  lu: boolean;
  dateLecture?: string;
  /** Renseignés pour la consultation par ministère (super admin) */
  matriculeDestinataire?: string;
  nomDestinataire?: string;
  profilDestinataire?: string;
}
