// src/app/core/services/menu.service.ts
import { Injectable } from '@angular/core';
import type { MenuItem } from '../../layout/sidebar/sidebar.component';
import {
  GESTION_RISQUE_ROLES,
  GESTION_RISQUE_ROLES_PLUS_CI,
  AUDIT_ROLES,
  PROJET_CARTOGRAPHIE_ROLES,
  CONTROLE_INTERNE_ROLES,
  RAPPORT_CI_ROLES,
  SUIVI_RECOMMANDATIONS_CI_ROLES,
  CIRCUIT_VALIDATION_ROLES,
  VALIDATION_GLOBALE_ROLES
} from '../constants/roles';

@Injectable({ providedIn: 'root' })
export class MenuService {
  readonly items: MenuItem[] = [
    { icon: 'fas fa-th',                   label: 'Tableau de bord', path: '/dashboard', roles: [...GESTION_RISQUE_ROLES_PLUS_CI, 'ADMIN'] },
    { icon: 'fas fa-triangle-exclamation', label: 'Alertes',        path: '/alertes',       roles: [...GESTION_RISQUE_ROLES_PLUS_CI, 'ADMIN'] },
    { icon: 'fas fa-bell',                 label: 'Notifications',   path: '/notifications', roles: [...GESTION_RISQUE_ROLES_PLUS_CI, 'ADMIN'] },
    {
      icon: 'fas fa-cogs',
      label: 'Configuration',
      roles: ['ADMIN', 'SUPER_ADMIN'],
      children: [
        { icon: 'fas fa-building', label: 'Structures', path: '/ministeres', roles: ['ADMIN', 'SUPER_ADMIN'] },
        {
          icon: 'fas fa-sitemap',
          label: 'Unités administratives',
          path: '/unite-administrative',
          roles: ['ADMIN', 'SUPER_ADMIN'],
          children: [
            { icon: 'fas fa-building', label: 'Unités administratives', path: '/unite-administrative', roles: ['ADMIN', 'SUPER_ADMIN'] },
            { icon: 'fas fa-tags', label: 'Types d\'unités', path: '/unite-administrative/type-unite', roles: ['ADMIN', 'SUPER_ADMIN'] }
          ]
        },
        {
          icon: 'fas fa-id-card',
          label: 'Profils',
          path: '/profils',
          roles: ['ADMIN', 'SUPER_ADMIN'],
          children: [
            {
              icon: 'fas fa-list-alt',
              label: 'Liste des profils',
              path: '/profils',
              roles: ['ADMIN', 'SUPER_ADMIN']
            }
          ]
        },
        {
          icon: 'fas fa-users',
          label: 'Agents',
          path: '/agents',
          roles: ['ADMIN', 'SUPER_ADMIN'],
          children: [
            { icon: 'fas fa-user', label: 'Liste des agents', path: '/agents', roles: ['ADMIN', 'SUPER_ADMIN'] },
            { icon: 'fas fa-user-tag', label: 'Affectations', path: '/agents/affectations', roles: ['ADMIN', 'SUPER_ADMIN'] }
          ]
        },
        { icon: 'fas fa-ruler', label: 'Unités de mesure', path: '/unites-mesure', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { icon: 'fas fa-tags', label: 'Catégories de risques', path: '/categories-risques', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { icon: 'fas fa-sliders', label: 'Paramètres système', path: '/parametres-systeme', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { icon: 'fas fa-shield-halved', label: 'Journal de sécurité', path: '/journal-securite', roles: ['ADMIN', 'SUPER_ADMIN'] }
      ]
    },
    {
      // Groupe 1 — Gestion des risques. Pas de rôles sur les groupes : un
      // groupe s'affiche dès qu'au moins un de ses enfants est autorisé.
      icon: 'fas fa-shield-alt',
      label: 'Gestion des risques',
      children: [
        {
          icon: 'fas fa-exclamation-triangle',
          label: 'Formulation du risque inhérent',
          children: [
            { icon: 'fas fa-chart-line', label: 'Processus/Mission', path: '/processus', roles: GESTION_RISQUE_ROLES },
            { icon: 'fas fa-sitemap', label: 'Répertoire des processus', path: '/repertoire-processus', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-exclamation-circle', label: 'Risques', path: '/risques', roles: GESTION_RISQUE_ROLES },
            { icon: 'fas fa-file-import', label: 'Import de données', path: '/import-donnees', roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION'] }
          ]
        },
        {
          icon: 'fas fa-clipboard-list',
          label: 'Évaluations',
          children: [
            { icon: 'fas fa-clipboard-check', label: 'Évaluer Risque', path: '/evaluations', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-share-nodes', label: 'Évaluations partagées', path: '/evaluations/partages', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-table', label: 'Cartographie des risques', path: '/matrices', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            // INStaD n° 4 : actualisation semestrielle déclenchée par la note du SGM
            { icon: 'fas fa-calendar-check', label: 'Campagnes d\'actualisation', path: '/campagnes-actualisation', roles: GESTION_RISQUE_ROLES_PLUS_CI }
          ]
        },
        {
          icon: 'fas fa-shield-halved',
          label: 'Mitigation',
          children: [
            { icon: 'fas fa-tasks', label: 'Actions', path: '/actions', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-chart-simple', label: 'Indicateurs', path: '/indicateurs', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-file-circle-check', label: 'Preuves des indicateurs', path: '/preuves-indicateurs', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-clipboard-list', label: 'Plans de mitigation', path: '/plans-mitigation', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            // INStaD n° 7 : tous les profils peuvent générer le PTAR
            { icon: 'fas fa-calendar-days', label: 'PTAR', path: '/pta' }
          ]
        },
        {
          icon: 'fas fa-clipboard-check',
          label: 'Audit',
          children: [
            { icon: 'fas fa-file-alt', label: 'Plan d\'audit', path: '/plans-audit', roles: AUDIT_ROLES }
          ]
        },
        {
          icon: 'fas fa-map',
          label: 'Registre des risques',
          children: [
            {
              icon: 'fas fa-list-check',
              label: 'Validation',
              children: [
                { icon: 'fas fa-diagram-project', label: 'Validation des processus', path: '/circuit-validation/processus', roles: CIRCUIT_VALIDATION_ROLES },
                // Les risques suivent leur propre écran (ex « Projet de registres »)
                { icon: 'fas fa-exclamation-circle', label: 'Validation des risques', path: '/plans-cartographie', roles: PROJET_CARTOGRAPHIE_ROLES },
                { icon: 'fas fa-clipboard-check', label: 'Validation des évaluations', path: '/circuit-validation/evaluations', roles: CIRCUIT_VALIDATION_ROLES },
                { icon: 'fas fa-clipboard-list', label: 'Validation des plans', path: '/circuit-validation/plans', roles: CIRCUIT_VALIDATION_ROLES }
              ]
            },
            { icon: 'fas fa-stamp', label: 'Validation globale du registre', path: '/validation-globale', roles: VALIDATION_GLOBALE_ROLES },
            { icon: 'fas fa-clock-rotate-left', label: 'Registres différés et rejetés', path: '/cartographie-risques/differees-rejetees', roles: GESTION_RISQUE_ROLES },
            { icon: 'fas fa-check-circle', label: 'Registres validés', path: '/cartographie-risques/validees', roles: GESTION_RISQUE_ROLES },
            // Seul sous-écran de Registres accessible au Contrôleur Interne
            // (voir cartographie-risques-routing.module.ts).
            { icon: 'fas fa-chart-area', label: 'Registres définitifs des risques', path: '/cartographie-risques', roles: GESTION_RISQUE_ROLES_PLUS_CI }
          ]
        }
      ]
    },
    {
      // Groupe 2 — Gestion du contrôle interne
      icon: 'fas fa-user-shield',
      label: 'Gestion du contrôle interne',
      children: [
        {
          icon: 'fas fa-magnifying-glass',
          label: 'Contrôle interne',
          children: [
            { icon: 'fas fa-magnifying-glass', label: 'Contrôle de second niveau', path: '/controle-interne/controles-second-niveau', roles: CONTROLE_INTERNE_ROLES },
            { icon: 'fas fa-file-lines', label: 'Elaborer Rapport', path: '/controle-interne/rapports', roles: CONTROLE_INTERNE_ROLES },
            { icon: 'fas fa-paper-plane', label: 'Transmission', path: '/controle-interne/transmission', roles: CONTROLE_INTERNE_ROLES }
          ]
        },
        { icon: 'fas fa-file-shield', label: 'Rapport CI', path: '/rapport-ci', roles: RAPPORT_CI_ROLES }
      ]
    },
    {
      // Groupe 3 — Suivi des recommandations
      icon: 'fas fa-chart-line',
      label: 'Suivi des recommandations',
      children: [
        { icon: 'fas fa-list-check', label: 'Suivi des actions de mitigation', path: '/suivi-risques', roles: GESTION_RISQUE_ROLES_PLUS_CI },
        {
          icon: 'fas fa-house-flag',
          label: 'Internes',
          children: [
            // Accès restreint au Contrôleur Interne (statut) et à la CCI (décision).
            { icon: 'fas fa-user-shield', label: 'Contrôle interne', path: '/suivi-risques/recommandations-ci', roles: SUIVI_RECOMMANDATIONS_CI_ROLES },
            { icon: 'fas fa-magnifying-glass-chart', label: 'Audit interne', path: '/suivi-risques/recommandations-audit', roles: GESTION_RISQUE_ROLES_PLUS_CI }
          ]
        },
        {
          // INStaD n° 9 : recommandations issues d'autres périmètres
          icon: 'fas fa-globe',
          label: 'Externes',
          children: [
            { icon: 'fas fa-scale-balanced', label: 'Cour des comptes', path: '/suivi-risques/recommandations/cour-des-comptes', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-building-columns', label: 'IGF', path: '/suivi-risques/recommandations/igf', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-landmark', label: 'IGFR', path: '/suivi-risques/recommandations/igfr', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-user-tie', label: 'Audit externe', path: '/suivi-risques/recommandations/audit-externe', roles: GESTION_RISQUE_ROLES_PLUS_CI },
            { icon: 'fas fa-handshake', label: 'PTF', path: '/suivi-risques/recommandations/ptf', roles: GESTION_RISQUE_ROLES_PLUS_CI }
          ]
        }
      ]
    },
  ];

  /**
   * Les items du menu sont un singleton partagé pour toute la durée de
   * vie de l'application (pas seulement d'une session) : l'état
   * "déplié" d'un menu, mis à jour directement sur ces objets par le
   * sidebar, survivrait donc à une déconnexion et s'afficherait tel
   * quel pour le prochain agent qui se connecte. À appeler à chaque
   * connexion/déconnexion pour repartir d'un menu replié.
   */
  resetExpandedState(): void {
    const reset = (items: MenuItem[]) => {
      for (const item of items) {
        item.expanded = false;
        if (item.children) {
          reset(item.children);
        }
      }
    };
    reset(this.items);
  }
}
