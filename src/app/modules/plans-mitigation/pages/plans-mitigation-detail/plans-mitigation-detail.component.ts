import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { PreuvesContexteComponent } from '../../../../shared/preuves-contexte/preuves-contexte.component';
import { CircuitValidationComponent } from '../../../../shared/circuit-validation/circuit-validation.component';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { PlanMitigationService } from '../../../../core/services/plan-mitigation.service';
import { ActionService } from '../../../../core/services/action.service';
import { IndicateurPerformanceService } from '../../../../core/services/indicateur-performance.service';
import { IndicateurPerformanceResponse } from '../../../../core/models/indicateur-performance.model';
import { PlanMitigationResponse } from '../../../../core/models/plan-mitigation.model';
import { ActionResponse } from '../../../../core/models/action.model';
import { AuthService } from '../../../../core/services/auth.service';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-plans-mitigation-detail',
  imports: [ChargementComponent, CommonModule, RouterModule, MainLayoutComponent, CircuitValidationComponent, PreuvesContexteComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './plans-mitigation-detail.component.html'
})
export class PlansMitigationDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  plan: PlanMitigationResponse | null = null;
  actions: ActionResponse[] = [];
  indicateurs: IndicateurPerformanceResponse[] = [];
  loadingIndicateurs = false;
  loading = false;
  loadingActions = false;
  error: string | null = null;
  menuItems: MenuItem[];

  constructor(
    private planMitigationService: PlanMitigationService,
    private actionService: ActionService,
    private indicateurService: IndicateurPerformanceService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.loadPlan();
  }

  loadPlan(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.router.navigate(['/plans-mitigation']);
      return;
    }

    this.loading = true;
    this.error = null;
    this.planMitigationService.getByCode(code).subscribe({
      next: (plan) => {
        this.plan = plan;
        this.loading = false;
        this.loadActions(code);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger le plan';
        this.cdr.detectChanges();
      }
    });
  }

  loadActions(planCode: string): void {
    this.loadingActions = true;
    this.actionService.getAll().subscribe({
      next: (allActions) => {
        this.actions = allActions.filter(a => a.codePlan === planCode);
        this.loadingActions = false;
        this.loadIndicateurs(planCode);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loadingActions = false;
        console.error('Erreur chargement actions:', err);
        this.loadIndicateurs(planCode);
        this.cdr.detectChanges();
      }
    });
  }

  /** Indicateurs rattachés au plan, directement ou via une de ses actions */
  loadIndicateurs(planCode: string): void {
    this.loadingIndicateurs = true;
    const codesActions = new Set(this.actions.map(a => a.code));
    this.indicateurService.getAll().subscribe({
      next: (all) => {
        this.indicateurs = all.filter(i =>
          i.codePlanMitigation === planCode || (!!i.codeAction && codesActions.has(i.codeAction)));
        this.loadingIndicateurs = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loadingIndicateurs = false;
        console.error('Erreur chargement indicateurs:', err);
        this.cdr.detectChanges();
      }
    });
  }

  /** Format en cours de génération (désactive les deux boutons) */
  exportEnCours: 'pdf' | 'excel' | null = null;

  exporter(format: 'pdf' | 'excel'): void {
    if (!this.plan || this.exportEnCours) return;
    this.exportEnCours = format;
    this.planMitigationService.exporter(this.plan.code, format).subscribe({
      next: () => { this.exportEnCours = null; this.cdr.detectChanges(); },
      error: (err) => {
        this.exportEnCours = null;
        this.cdr.detectChanges();
        Swal.fire({ title: 'Export impossible', text: err?.message || 'Le fichier n\'a pas pu être généré.', icon: 'error' });
      }
    });
  }

  editPlan(): void {
    if (this.plan) {
      this.router.navigate(['/plans-mitigation', this.plan.code, 'edit']);
    }
  }

  goBack(): void {
    this.router.navigate(['/plans-mitigation']);
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'PLANIFIE': return 'bg-blue-100 text-blue-700';
      case 'EN_COURS': return 'bg-yellow-100 text-yellow-700';
      case 'TERMINE': return 'bg-green-100 text-green-700';
      case 'CLOTURE': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  getActionStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'EN_COURS': return 'bg-yellow-100 text-yellow-700';
      case 'TERMINEE': return 'bg-green-100 text-green-700';
      case 'EN_RETARD': return 'bg-red-100 text-red-700';
      case 'ANNULEE': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  getStatutIcon(statut: string): string {
    switch (statut) {
      case 'PLANIFIE': return 'fa-calendar-check';
      case 'EN_COURS': return 'fa-spinner';
      case 'TERMINE': return 'fa-check-circle';
      case 'CLOTURE': return 'fa-lock';
      default: return 'fa-question-circle';
    }
  }

  formatDate(date: string): string {
    if (!date) return 'Non renseignée';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'Non renseignée';
    return d.toLocaleDateString('fr-FR');
  }
}
