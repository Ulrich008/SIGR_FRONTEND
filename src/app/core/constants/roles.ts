// Listes de rôles partagées par les routes (app.routes.ts) et le menu
// (MenuService). Ce fichier ne doit rien importer : il est placé à part pour
// éviter le cycle AuthService -> MenuService -> app.routes -> gardes ->
// AuthService, qui rendait un service « undefined » au rechargement à chaud.

export const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
// RESPONSABLE_RISQUES (lecture + visa, sans CRUD) et CORRESPONDANT_RISQUE
// (mêmes droits d'écriture que MANAGER_RISQUE mais cantonné à sa propre UA,
// voir le filtre Hibernate dédié) voient ces mêmes écrans que MANAGER_RISQUE ;
// la distinction lecture/écriture se fait au niveau des canWrite/@PreAuthorize,
// pas ici (ce tableau ne gouverne que la visibilité de la page).
export const GESTION_RISQUE_ROLES = ['SUPER_ADMIN', 'CMMR', 'CCI', 'PILOTE', 'MANAGER_RISQUE', 'RESPONSABLE_RISQUES', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION', 'AUDITEUR'];
// Mêmes modules que GESTION_RISQUE_ROLES, mais aussi accessibles (en lecture
// seule côté UI) au Contrôleur Interne — sans lui donner Formalisation du
// risque, volontairement absent de cette liste (voir Processus/Risques
// ci-dessous qui restent sur GESTION_RISQUE_ROLES). Exportée pour être
// réutilisée par cartographie-risques-routing.module.ts (restriction fine
// par sous-route : seule "Cartographie définitive" doit l'inclure).
export const GESTION_RISQUE_ROLES_PLUS_CI = [...GESTION_RISQUE_ROLES, 'CONTROLEUR_INTERNE'];
export const AUDIT_ROLES = ['SUPER_ADMIN', 'AUDITEUR', 'PILOTE', 'CCI', 'CMMR', 'CONTROLEUR_INTERNE', 'MANAGER_RISQUE', 'RESPONSABLE_RISQUES', 'CORRESPONDANT_RISQUE'];
export const PROJET_CARTOGRAPHIE_ROLES = ['SUPER_ADMIN', 'MANAGER_RISQUE', 'PILOTE', 'CCI', 'CMMR', 'RESPONSABLE_RISQUES', 'CORRESPONDANT_RISQUE'];
// IGF 2.3 — circuit de validation et validation globale
export const CIRCUIT_VALIDATION_ROLES = ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CCI', 'RESPONSABLE_RISQUES'];
export const VALIDATION_GLOBALE_ROLES = ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CCI', 'RESPONSABLE_RISQUES', 'CMMR'];
export const CONTROLE_INTERNE_ROLES = ['SUPER_ADMIN', 'CONTROLEUR_INTERNE'];
export const RAPPORT_CI_ROLES = ['SUPER_ADMIN', 'CCI', 'RESPONSABLE_RISQUES', 'CMMR'];
// "Suivi des recommandations" (menu transverse du document de référence) :
// seuls le Contrôleur Interne (statut d'avancement) et la CCI (décision)
// y ont accès — plus restreint que GESTION_RISQUE_ROLES_PLUS_CI.
export const SUIVI_RECOMMANDATIONS_CI_ROLES = ['SUPER_ADMIN', 'CONTROLEUR_INTERNE', 'CCI'];
