import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { SigrSwal as Swal, sigrSwalButtons } from '../../../../core/utils/sigr-swal';
import { PlanAuditService } from '../../../../core/services/plan-audit.service';
import { PlanAuditResponse } from '../../../../core/models/audit.model';
import { StatutSuiviRecommandation } from '../../../../core/models/suivi-recommandation.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/** Fiche d'un plan d'audit (consultation) ; la modification se fait sur /plans-audit/:code/edit */
@Component({
  standalone: true,
  selector: 'app-plan-audit-detail',
  imports: [ChargementComponent, CommonModule, RouterLink, MainLayoutComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './plan-audit-detail.component.html'
})
export class PlanAuditDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  menuItems: MenuItem[];
  plan: PlanAuditResponse | null = null;
  loading = false;
  error: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private menuService: MenuService,
    private authService: AuthService,
    private service: PlanAuditService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  get canWrite(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'AUDITEUR']);
  }

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.retour();
      return;
    }
    this.loading = true;
    this.service.getByCode(code).subscribe({
      next: plan => {
        this.plan = plan;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger le plan d\'audit';
        this.cdr.detectChanges();
      }
    });
  }

  retour(): void {
    this.router.navigate(['/plans-audit']);
  }

  modifier(): void {
    if (this.plan) this.router.navigate(['/plans-audit', this.plan.code, 'edit']);
  }

  supprimer(): void {
    if (!this.plan || !this.canWrite) return;
    const code = this.plan.code;
    Swal.fire({
      title: 'Supprimer ce plan d\'audit ?',
      text: 'Cette action est irréversible.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      reverseButtons: true,
      customClass: sigrSwalButtons('danger')
    }).then(r => {
      if (!r.isConfirmed) return;
      this.service.deleteByCode(code).subscribe({
        next: () => {
          Swal.fire({ title: 'Supprimé', text: 'Le plan d\'audit a bien été supprimé.', icon: 'success', timer: 1500, showConfirmButton: false });
          this.retour();
        },
        error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Suppression impossible', icon: 'error' })
      });
    });
  }

  libelle(valeur?: string): string {
    if (!valeur) return '';
    return valeur.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  }

  classeAuditPropose(v: string): string {
    const c: Record<string, string> = {
      OPERATIONNEL_PERFORMANCE: 'bg-emerald-50 text-emerald-700',
      CONFORMITE_REGULARITE: 'bg-blue-50 text-blue-700',
      EVALUATION_FRAUDES_ERREURS: 'bg-red-50 text-red-700',
      CONTROLE_INTERNE: 'bg-violet-50 text-violet-700',
      VALIDATION_FIABILITE_INTEGRITE: 'bg-amber-50 text-amber-700',
      AUDIT_SUIVI: 'bg-slate-100 text-slate-700'
    };
    return c[v] || 'bg-slate-100 text-slate-700';
  }

  classeTypeRevue(v: string): string {
    const c: Record<string, string> = {
      ASSURANCE_CARTOGRAPHIE_RISQUES: 'bg-emerald-50 text-emerald-700',
      ASSURANCE_CONTROLE_INTERNE: 'bg-blue-50 text-blue-700',
      REVUE_ASSURANCE_QUALITE: 'bg-violet-50 text-violet-700',
      REVUE_SUIVI_RECOMMANDATIONS: 'bg-amber-50 text-amber-700'
    };
    return c[v] || 'bg-slate-100 text-slate-700';
  }

  libelleSuivi(s?: StatutSuiviRecommandation): string {
    switch (s) {
      case StatutSuiviRecommandation.EN_COURS: return 'En cours';
      case StatutSuiviRecommandation.REALISEE: return 'Réalisée';
      case StatutSuiviRecommandation.NON_REALISEE: return 'Non réalisée';
      default: return 'Non entamé';
    }
  }

  classeSuivi(s?: StatutSuiviRecommandation): string {
    switch (s) {
      case StatutSuiviRecommandation.EN_COURS: return 'bg-amber-100 text-amber-700';
      case StatutSuiviRecommandation.REALISEE: return 'bg-green-100 text-green-700';
      case StatutSuiviRecommandation.NON_REALISEE: return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-600';
    }
  }

  formatDate(date?: string): string {
    return date ? new Date(date).toLocaleDateString('fr-FR') : '—';
  }
}
