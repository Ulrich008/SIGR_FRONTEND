import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';

import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';

import { MenuService } from '../../../../core/services/menu.service';
import { RisqueService } from '../../../../core/services/risque.service';
import { AuthService } from '../../../../core/services/auth.service';

import { RisqueResponse, StatutRisque, TypeRisque } from '../../../../core/models/risque.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-risques-detail',
  imports: [ChargementComponent, CommonModule, RouterModule, MainLayoutComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './risques-detail.component.html'
})
export class RisquesDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;


  risque: RisqueResponse | null = null;

  loading = false;
  error: string | null = null;

  menuItems: MenuItem[];

  constructor(
    private risqueService: RisqueService,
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

    this.loadRisque();
  }

  loadRisque(): void {

    const code = this.route.snapshot.paramMap.get('code');

    if (!code) {

      this.router.navigate(['/risques']);
      return;
    }

    this.loading = true;
    this.error = null;

    this.risqueService.getByCode(code).subscribe({

      next: (risque) => {

        this.risque = risque;

        this.loading = false;

        this.cdr.detectChanges();
      },

      error: (err) => {

        this.loading = false;
        this.error = err?.message || 'Impossible de charger le risque';

        this.cdr.detectChanges();
      }
    });
  }

  goToHistoriqueEvolution(): void {
    if (this.risque) {
      this.router.navigate(['/risques', this.risque.code, 'historique-evolution']);
    }
  }

  goToHistoriqueAvis(): void {
    if (this.risque) {
      this.router.navigate(['/risques', this.risque.code, 'historique-avis']);
    }
  }

  editRisque(): void {

    if (this.risque) {

      this.router.navigate([
        '/risques',
        this.risque.code,
        'edit'
      ]);
    }
  }

  /** Étape du risque dans le circuit (Manager → CCI → DG → CMMR) */
  get etapeLibelle(): string {
    const r = this.risque;
    if (!r) return '';
    if (r.definitif) return 'Définitif (CMMR)';
    switch (r.etapeValidation) {
      case 'CCI': return 'Pré-validation CCI';
      case 'RESPONSABLE': return 'Validation DG';
      case 'VALIDEE': return 'Validé (DG) — attente CMMR';
      default:
        if (r.avis === 'DIFFERE') return 'Différé — à corriger';
        if (r.avis === 'REJETE') return 'Rejeté — à corriger';
        return 'En formulation';
    }
  }

  get etapeClasse(): string {
    const r = this.risque;
    if (!r) return '';
    if (r.definitif) return 'bg-emerald-600 text-white';
    switch (r.etapeValidation) {
      case 'CCI': return 'bg-purple-100 text-purple-700';
      case 'RESPONSABLE': return 'bg-sky-100 text-sky-700';
      case 'VALIDEE': return 'bg-green-100 text-green-700';
      default:
        if (r.avis === 'DIFFERE') return 'bg-yellow-100 text-yellow-800';
        if (r.avis === 'REJETE') return 'bg-red-100 text-red-700';
        return 'bg-slate-100 text-slate-600';
    }
  }

  goBack(): void {
    this.router.navigate(['/risques']);
  }

  getStatutBadgeClass(statut: StatutRisque): string {

    switch (statut) {

      case StatutRisque.ACTIF:
        return 'bg-red-100 text-red-700';

      case StatutRisque.EN_COURS:
        return 'bg-blue-100 text-blue-700';

      case StatutRisque.MAITRISE:
        return 'bg-green-100 text-green-700';

      case StatutRisque.CLOTURE:
        return 'bg-gray-100 text-gray-700';

      case StatutRisque.SUPPRIME:
        return 'bg-slate-100 text-slate-700';

      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  getStatutLabel(statut: StatutRisque): string {

    switch (statut) {

      case StatutRisque.ACTIF:
        return 'Actif';

      case StatutRisque.EN_COURS:
        return 'En cours';

      case StatutRisque.MAITRISE:
        return 'Maîtrisé';

      case StatutRisque.CLOTURE:
        return 'Clôturé';

      case StatutRisque.SUPPRIME:
        return 'Supprimé';

      default:
        return statut;
    }
  }

  getTypeBadgeClass(type: TypeRisque): string {

    switch (type) {

      case TypeRisque.STRATEGIQUE_PILOTAGE:
        return 'bg-pink-100 text-pink-700';

      case TypeRisque.OPERATIONNEL:
        return 'bg-orange-100 text-orange-700';

      case TypeRisque.FINANCIER:
        return 'bg-purple-100 text-purple-700';

      case TypeRisque.RESSOURCES_HUMAINES:
        return 'bg-yellow-100 text-yellow-700';

      case TypeRisque.ETHIQUE_DEONTOLOGIE_FRAUDE:
        return 'bg-red-100 text-red-700';

      case TypeRisque.JURIDIQUE:
        return 'bg-indigo-100 text-indigo-700';

      case TypeRisque.INFORMATIQUE:
        return 'bg-cyan-100 text-cyan-700';

      case TypeRisque.IMAGE_REPUTATION:
        return 'bg-rose-100 text-rose-700';

      case TypeRisque.GESTION_CONNAISSANCE:
        return 'bg-emerald-100 text-emerald-700';

      case TypeRisque.EXTERNE:
        return 'bg-slate-100 text-slate-700';

      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  getTypeLabel(type: TypeRisque): string {

    switch (type) {

      case TypeRisque.STRATEGIQUE_PILOTAGE:
        return 'Stratégique / Pilotage';

      case TypeRisque.OPERATIONNEL:
        return 'Opérationnel';

      case TypeRisque.FINANCIER:
        return 'Financier';

      case TypeRisque.RESSOURCES_HUMAINES:
        return 'Ressources humaines';

      case TypeRisque.ETHIQUE_DEONTOLOGIE_FRAUDE:
        return 'Éthique / Déontologie / Fraude';

      case TypeRisque.JURIDIQUE:
        return 'Juridique';

      case TypeRisque.INFORMATIQUE:
        return 'Informatique';

      case TypeRisque.IMAGE_REPUTATION:
        return 'Image / Réputation';

      case TypeRisque.GESTION_CONNAISSANCE:
        return 'Gestion de la connaissance';

      case TypeRisque.EXTERNE:
        return 'Externe';

      default:
        return type;
    }
  }

  // ========== Helpers pour les bonnes pratiques typées ==========

  cleanPratiqueText(pratique: string): string {
    return pratique.replace(/^\[(Prévention|Protection)\]\s*/, '');
  }

  isPrevention(pratique: string): boolean {
    return pratique.startsWith('[Prévention]');
  }

  isProtection(pratique: string): boolean {
    return pratique.startsWith('[Protection]');
  }
}