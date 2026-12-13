import { Routes } from '@angular/router';

/** Notifications : fil d'événements ; le détail réutilise la fiche commune. */
export const NOTIFICATIONS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./notifications-list.component').then(c => c.NotificationsListComponent)
  },
  {
    path: ':id',
    loadComponent: () => import('../alertes/pages/alertes-detail/alertes-detail.component').then(c => c.AlertesDetailComponent)
  }
];
