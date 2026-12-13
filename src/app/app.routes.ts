import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { RoleGuard } from './core/guards/role.guard';

import {
  ADMIN_ROLES,
  GESTION_RISQUE_ROLES,
  GESTION_RISQUE_ROLES_PLUS_CI,
  AUDIT_ROLES,
  PROJET_CARTOGRAPHIE_ROLES,
  CIRCUIT_VALIDATION_ROLES,
  VALIDATION_GLOBALE_ROLES,
  CONTROLE_INTERNE_ROLES,
  RAPPORT_CI_ROLES,
  SUIVI_RECOMMANDATIONS_CI_ROLES
} from './core/constants/roles';
// Réexportées pour les fichiers qui les importaient depuis ici.
export {
  GESTION_RISQUE_ROLES,
  GESTION_RISQUE_ROLES_PLUS_CI,
  AUDIT_ROLES,
  PROJET_CARTOGRAPHIE_ROLES,
  CIRCUIT_VALIDATION_ROLES,
  VALIDATION_GLOBALE_ROLES,
  CONTROLE_INTERNE_ROLES,
  RAPPORT_CI_ROLES,
  SUIVI_RECOMMANDATIONS_CI_ROLES
};

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./modules/auth/auth.module').then(m => m.AuthModule)
  },
  {
    path: 'dashboard',
    canActivate: [AuthGuard],
    loadComponent: () => import('./modules/dashboard/dashboard.component').then(c => c.DashboardComponent)
  },
  {
    // INStaD n° 7 : Plan de Travail Annuel relatif aux risques, ouvert à tous les profils
    path: 'pta',
    canActivate: [AuthGuard],
    loadComponent: () => import('./modules/pta/pta.component').then(c => c.PtaComponent)
  },
  {
    path: 'me',
    canActivate: [AuthGuard],
    loadComponent: () => import('./modules/me/me.component').then(c => c.MeComponent)
  },
  {
    path: 'ministeres',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/ministeres/ministeres.module').then(m => m.MinisteresModule)
  },
  {
    path: 'unite-administrative',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/unite-administrative/unite-administrative.module').then(m => m.UniteAdministrativeModule)
  },
  {
    path: 'unite-administrative/type-unite',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/type-unite/type-unite.module').then(m => m.TypeUniteModule)
  },
  {
    path: 'processus',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES },
    loadChildren: () => import('./modules/processus/processus.module').then(m => m.ProcessusModule)
  },
  {
    // INStaD n° 3 : répertoire des processus et synoptique des risques par structure
    path: 'repertoire-processus',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/repertoire-processus/repertoire-processus.component').then(c => c.RepertoireProcessusComponent)
  },
  {
    path: 'plans-cartographie',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: PROJET_CARTOGRAPHIE_ROLES },
    loadComponent: () => import('./modules/plans-cartographie/pages/plans-cartographie-list/plans-cartographie-list.component').then(c => c.PlansCartographieListComponent)
  },
  {
    // IGF 2.3 : circuit Manager Risque -> CCI -> DG des processus,
    // évaluations et plans de mitigation
    path: 'circuit-validation',
    pathMatch: 'full',
    redirectTo: 'circuit-validation/processus'
  },
  {
    // :type = processus | evaluations | plans (sous-menu Registre › Validation)
    path: 'circuit-validation/:type',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CIRCUIT_VALIDATION_ROLES },
    loadComponent: () => import('./modules/circuit-validation/pages/circuit-validation-boite/circuit-validation-boite.component').then(c => c.CircuitValidationBoiteComponent)
  },
  {
    // IGF 2.3 : consolidation CCI -> validation globale DG -> SGM / CMMR
    path: 'validation-globale',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: VALIDATION_GLOBALE_ROLES },
    loadComponent: () => import('./modules/circuit-validation/pages/validation-globale/validation-globale.component').then(c => c.ValidationGlobaleComponent)
  },
  {
    path: 'cartographie-risques',
    canActivate: [AuthGuard, RoleGuard],
    // Le Contrôleur Interne n'a accès qu'à "Cartographie définitive" : la
    // restriction fine par sous-route est faite dans
    // cartographie-risques-routing.module.ts (guard par route enfant).
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/cartographie-risques/cartographie-risques.module').then(m => m.CartographieRisquesModule)
  },
  {
    path: 'risques',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES },
    loadChildren: () => import('./modules/risques/risques.module').then(m => m.RisquesModule)
  },
  {
    path: 'evaluations',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/evaluations/evaluations.module').then(m => m.EvaluationsModule)
  },
  {
    path: 'matrices',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/matrices/matrices.module').then(m => m.MatricesModule)
  },
  {
    path: 'indicateurs',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/indicateurs/indicateurs.module').then(m => m.IndicateursModule)
  },
  {
    // DGI : référentiel des catégories de risques
    path: 'categories-risques',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./modules/parametrage/pages/categories-risques/categories-risques.component').then(c => c.CategoriesRisquesComponent)
  },
  {
    path: 'categories-risques/nouveau',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./modules/parametrage/pages/categorie-risque-form/categorie-risque-form.component').then(c => c.CategorieRisqueFormComponent)
  },
  {
    path: 'categories-risques/:code/modifier',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./modules/parametrage/pages/categorie-risque-form/categorie-risque-form.component').then(c => c.CategorieRisqueFormComponent)
  },
  {
    // IGF 1.4 : vue transversale des preuves de mise en œuvre
    path: 'preuves-indicateurs',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/preuves-indicateurs/preuves-indicateurs.component').then(c => c.PreuvesIndicateursComponent)
  },
  {
    // DGI : import de données existantes (processus, risques, plans, actions)
    path: 'import-donnees',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION'] },
    loadComponent: () => import('./modules/import-donnees/import-donnees.component').then(c => c.ImportDonneesComponent)
  },
  {
    // DGI : journal de sécurité (habilitations, connexions, données personnelles)
    path: 'journal-securite',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./modules/parametrage/pages/journal-securite/journal-securite.component').then(c => c.JournalSecuriteComponent)
  },
  {
    // DGI : délais de session, alertes et relances
    path: 'parametres-systeme',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./modules/parametrage/pages/parametres-systeme/parametres-systeme.component').then(c => c.ParametresSystemeComponent)
  },
  {
    path: 'unites-mesure',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/unites-mesure/unites-mesure.module').then(m => m.UnitesMesureModule)
  },
  {
    path: 'suivi-risques',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-risques-list/suivi-risques-list.component').then(c => c.SuiviRisquesListComponent)
  },
  {
    path: 'suivi-risques/recommandations-ci',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: SUIVI_RECOMMANDATIONS_CI_ROLES },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-recommandations-ci/suivi-recommandations-ci.component').then(c => c.SuiviRecommandationsCiComponent)
  },
  {
    path: 'suivi-risques/recommandations-ci/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: SUIVI_RECOMMANDATIONS_CI_ROLES },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-recommandations-ci-detail/suivi-recommandations-ci-detail.component').then(c => c.SuiviRecommandationsCiDetailComponent)
  },
  {
    path: 'suivi-risques/recommandations-audit',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-recommandations-audit/suivi-recommandations-audit.component').then(c => c.SuiviRecommandationsAuditComponent)
  },
  {
    // INStaD n° 4 : campagnes semestrielles d'actualisation de la cartographie
    path: 'campagnes-actualisation',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/campagnes-actualisation/campagnes-list.component').then(c => c.CampagnesListComponent)
  },
  {
    path: 'campagnes-actualisation/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/campagnes-actualisation/campagne-detail.component').then(c => c.CampagneDetailComponent)
  },
  {
    // INStaD n° 9 : recommandations des autres périmètres de contrôle
    // (audit externe, IGFR, IGF, Cour des comptes, PTF) — un écran par source
    path: 'suivi-risques/recommandations/:source',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-recommandations-externes/suivi-recommandations-externes.component').then(c => c.SuiviRecommandationsExternesComponent)
  },
  {
    // Page de détail dédiée au suivi d'un risque (distincte de /risques/:code
    // qui est la fiche de formalisation) : doit rester APRÈS les routes
    // littérales ci-dessus (recommandations-ci/-audit), sans quoi ':code'
    // les intercepterait en premier.
    path: 'suivi-risques/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadComponent: () => import('./modules/suivi-risques/pages/suivi-risques-detail/suivi-risques-detail.component').then(c => c.SuiviRisquesDetailComponent)
  },
  {
    path: 'plans-mitigation',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/plans-mitigation/plans-mitigation.module').then(m => m.PlansMitigationModule)
  },
  {
    path: 'actions',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: GESTION_RISQUE_ROLES_PLUS_CI },
    loadChildren: () => import('./modules/actions/actions.module').then(m => m.ActionsModule)
  },
  {
    path: 'agents',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/agents/agents.module').then(m => m.AgentsModule)
  },
  {
    path: 'agents/affectations',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () => import('./modules/affectations/affectations.module').then(m => m.AffectationsModule)
  },
  {
    path: 'profils',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ADMIN_ROLES },
    loadChildren: () =>
      import('./modules/profils/profils.module').then(m => m.ProfilsModule)
  },
  {
    // Alertes : action attendue non faite au-delà du délai (72 h par défaut)
    path: 'alertes',
    canActivate: [AuthGuard],
    data: { categorie: 'ALERTE' },
    loadChildren: () => import('./modules/alertes/alertes.module').then(m => m.AlertesModule)
  },
  {
    // Notifications : actions faites par d'autres profils et qui vous concernent
    path: 'notifications',
    canActivate: [AuthGuard],
    data: { categorie: 'NOTIFICATION' },
    loadChildren: () => import('./modules/notifications/notifications.routes').then(m => m.NOTIFICATIONS_ROUTES)
  },
  {
    path: 'plans-audit',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: AUDIT_ROLES },
    loadComponent: () => import('./modules/plans-audit/pages/plan-audit-list/plan-audit-list.component').then(c => c.PlanAuditListComponent)
  },
  {
    path: 'plans-audit/new',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: AUDIT_ROLES },
    loadComponent: () => import('./modules/plans-audit/pages/plan-audit-form/plan-audit-form.component').then(c => c.PlanAuditFormComponent)
  },
  {
    path: 'plans-audit/:code/edit',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: AUDIT_ROLES },
    loadComponent: () => import('./modules/plans-audit/pages/plan-audit-form/plan-audit-form.component').then(c => c.PlanAuditFormComponent)
  },
  {
    // Fiche du plan d'audit (consultation)
    path: 'plans-audit/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: AUDIT_ROLES },
    loadComponent: () => import('./modules/plans-audit/pages/plan-audit-detail/plan-audit-detail.component').then(c => c.PlanAuditDetailComponent)
  },
  {
    path: 'controle-interne/controles-second-niveau',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/controle-second-niveau-list/controle-second-niveau-list.component').then(c => c.ControleSecondNiveauListComponent)
  },
  {
    path: 'controle-interne/controles-second-niveau/nouveau',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/controle-second-niveau-form/controle-second-niveau-form.component').then(c => c.ControleSecondNiveauFormComponent)
  },
  {
    path: 'controle-interne/controles-second-niveau/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/controle-second-niveau-detail/controle-second-niveau-detail.component').then(c => c.ControleSecondNiveauDetailComponent)
  },
  {
    path: 'controle-interne/controles-second-niveau/:code/edit',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/controle-second-niveau-form/controle-second-niveau-form.component').then(c => c.ControleSecondNiveauFormComponent)
  },
  {
    path: 'controle-interne/rapports',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/rapport-list/rapport-list.component').then(c => c.RapportListComponent)
  },
  {
    path: 'controle-interne/rapports/nouveau',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/rapport-form/rapport-form.component').then(c => c.RapportFormComponent)
  },
  {
    path: 'controle-interne/rapports/:code',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/rapport-detail/rapport-detail.component').then(c => c.RapportDetailComponent)
  },
  {
    path: 'controle-interne/rapports/:code/historique-avis',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/rapport-historique-avis/rapport-historique-avis.component').then(c => c.RapportHistoriqueAvisComponent)
  },
  {
    path: 'controle-interne/transmission',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: CONTROLE_INTERNE_ROLES },
    loadComponent: () => import('./modules/controle-interne/pages/transmission-list/transmission-list.component').then(c => c.TransmissionListComponent)
  },
  {
    path: 'rapport-ci',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: RAPPORT_CI_ROLES },
    loadComponent: () => import('./modules/rapport-ci/pages/rapport-ci-list/rapport-ci-list.component').then(c => c.RapportCiListComponent)
  },
  {
    path: 'ministere',
    redirectTo: '/ministeres',
    pathMatch: 'full'
  },
  {
    path: 'ministère',
    redirectTo: '/ministeres',
    pathMatch: 'full'
  },
  { path: '', redirectTo: '/auth/login', pathMatch: 'full' },
  { path: '**', redirectTo: '/auth/login' },
];
