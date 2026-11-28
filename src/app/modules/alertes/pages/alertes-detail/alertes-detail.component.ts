import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { NotificationResponse, TypeNotification } from '../../../../core/models/notification.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  standalone: true,
  selector: 'app-alertes-detail',
  imports: [CommonModule, RouterModule, MainLayoutComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './alertes-detail.component.html'
})
export class AlertesDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  notification: NotificationResponse | null = null;
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];

  constructor(
    private notificationService: NotificationService,
    private authService: AuthService,
    private menuService: MenuService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/alertes']);
      return;
    }
    this.loadNotification(id);
  }

  loadNotification(id: string): void {
    this.loading = true;
    this.error = null;
    this.notificationService.getById(id).subscribe({
      next: (notification) => {
        this.notification = notification;
        this.loading = false;
        this.cdr.detectChanges();

        // Marquage automatique comme lue à l'ouverture du détail.
        if (!notification.lu) {
          this.notificationService.markAsRead(id).subscribe({
            next: (updated) => {
              this.notification = updated;
              this.cdr.detectChanges();
            }
          });
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger cette notification';
        this.cdr.detectChanges();
      }
    });
  }

  /** Lien vers l'élément concerné (risque ou indicateur), selon le type de notification. */
  get lienElement(): string[] | null {
    if (!this.notification || !this.notification.codeElement) return null;
    if (this.estUnRisque(this.notification.type)) {
      return ['/risques', this.notification.codeElement];
    }
    if (this.notification.type.startsWith('ACTION_')) {
      return ['/actions', this.notification.codeElement];
    }
    // IGF 2.3 — circuit étendu et validation globale
    const type = this.notification.type;
    if (type.startsWith('PROCESSUS_')) return ['/processus', this.notification.codeElement];
    if (type.startsWith('EVALUATION_')) return ['/evaluations', this.notification.codeElement];
    if (type.startsWith('PLAN_MITIGATION_')) return ['/plans-mitigation', this.notification.codeElement];
    if (type.startsWith('BLOC_')) return ['/validation-globale'];
    if (type === 'RECOMMANDATION_CI_ECHUE') return ['/controle-interne/rapports', this.notification.codeElement];
    return ['/indicateurs', this.notification.codeElement];
  }

  private estUnRisque(type: TypeNotification): boolean {
    return type === 'RISQUE_SANS_MITIGATION'
      || type === 'RISQUE_SANS_ACTIONS_EN_COURS'
      || type === 'RISQUE_EN_ATTENTE_VALIDATION'
      || type === 'RISQUE_EN_ATTENTE_TRANSMISSION'
      || type === 'RISQUE_DECISION_VALIDATION';
  }

  getSeveriteBadgeClass(severite: string): string {
    switch (severite) {
      case 'CRITIQUE': return 'bg-red-100 text-red-700';
      case 'HAUTE':    return 'bg-orange-100 text-orange-700';
      case 'MOYENNE':  return 'bg-yellow-100 text-yellow-700';
      case 'FAIBLE':   return 'bg-blue-100 text-blue-700';
      default:         return 'bg-slate-100 text-slate-600';
    }
  }

  getSeveriteIcon(severite: string): string {
    switch (severite) {
      case 'CRITIQUE': return '🔴';
      case 'HAUTE':    return '🟠';
      case 'MOYENNE':  return '🟡';
      case 'FAIBLE':   return '🔵';
      default:         return '⚪';
    }
  }

  getTypeLabel(type: TypeNotification | string): string {
    switch (type) {
      case 'RISQUE_SANS_MITIGATION':        return 'Risque sans plan de mitigation';
      case 'RISQUE_SANS_ACTIONS_EN_COURS':  return 'Risque sans actions en cours';
      case 'INDICATEUR_SEUIL_DEPASSE':      return 'Seuil dépassé';
      case 'INDICATEUR_ECHEANCE_PROCHE':    return 'Échéance proche';
      case 'RISQUE_EN_ATTENTE_VALIDATION':  return 'En attente de validation';
      case 'RISQUE_EN_ATTENTE_TRANSMISSION': return 'À corriger et retransmettre';
      case 'RISQUE_DECISION_VALIDATION':    return 'Décision de validation';
      case 'ACTION_ECHEANCE_PROCHE':        return 'Échéance d\'action proche';
      case 'ACTION_EN_RETARD':              return 'Action en retard';
      case 'ACTION_ESCALADE':               return 'Escalade : retard persistant';
      case 'RECOMMANDATION_CI_ECHUE':       return 'Recommandations CI échues';
      case 'ACTION_FINANCIERE_HORS_PTA':    return 'Action financière hors PTA';
      case 'PROCESSUS_EN_ATTENTE_VALIDATION':       return 'Processus en attente de validation';
      case 'PROCESSUS_DECISION_VALIDATION':         return 'Décision sur un processus';
      case 'EVALUATION_EN_ATTENTE_VALIDATION':      return 'Évaluation en attente de validation';
      case 'EVALUATION_DECISION_VALIDATION':        return 'Décision sur une évaluation';
      case 'PLAN_MITIGATION_EN_ATTENTE_VALIDATION': return 'Plan de mitigation en attente de validation';
      case 'PLAN_MITIGATION_DECISION_VALIDATION':   return 'Décision sur un plan de mitigation';
      case 'BLOC_EN_ATTENTE_VALIDATION':            return 'Cartographie consolidée à valider';
      case 'BLOC_DECISION_VALIDATION':              return 'Décision sur la cartographie consolidée';
      default:                               return type;
    }
  }

  retour(): void {
    this.router.navigate(['/alertes']);
  }
}
