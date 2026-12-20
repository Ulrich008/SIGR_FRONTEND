import { PaginationComponent } from '../../../../shared/pagination/pagination.component';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ProcessusService } from '../../../../core/services/processus.service';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { PlanMitigationService } from '../../../../core/services/plan-mitigation.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { CircuitValidationComponent } from '../../../../shared/circuit-validation/circuit-validation.component';
import { EtapeValidation } from '../../../../core/models/risque.model';
import { EtatValidationFields, TypeElementCircuit } from '../../../../core/models/circuit-validation.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
type TypeOnglet = Exclude<TypeElementCircuit, 'RISQUE'>;

interface ElementCircuit extends EtatValidationFields {
  type: TypeOnglet;
  code: string;
  libelle: string;
  contexte?: string;
  /** Évaluations : étape du risque évalué */
  risqueEtape?: EtapeValidation;
  lien: string[];
}

@Component({
  standalone: true,
  selector: 'app-circuit-validation-boite',
  imports: [ChargementComponent, CommonModule, FormsModule, RouterModule, MainLayoutComponent, PageHeaderComponent, CircuitValidationComponent, PaginationComponent],
  templateUrl: './circuit-validation-boite.component.html'
})
export class CircuitValidationBoiteComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  error: string | null = null;
  onglet: TypeOnglet = 'PROCESSUS';
  recherche = '';
  currentPage = 1;
  itemsPerPage = 10;
  elements: ElementCircuit[] = [];

  readonly onglets: { type: TypeOnglet; slug: string; libelle: string; titre: string; etape: string }[] = [
    { type: 'PROCESSUS', slug: 'processus', libelle: 'Processus', titre: 'Validation des processus', etape: 'a — après définition des processus' },
    { type: 'EVALUATION', slug: 'evaluations', libelle: 'Évaluations', titre: 'Validation des évaluations', etape: 'c — après l\'évaluation des risques' },
    { type: 'PLAN_MITIGATION', slug: 'plans', libelle: 'Plans de mitigation', titre: 'Validation des plans de mitigation', etape: 'd — après la planification des actions et indicateurs' }
  ];

  constructor(
    private authService: AuthService,
    private menuService: MenuService,
    private processusService: ProcessusService,
    private evaluationService: EvaluationService,
    private planMitigationService: PlanMitigationService,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    // Chaque entrée du sous-menu « Validation » pointe sur /circuit-validation/<type>
    this.route.paramMap.subscribe(params => {
      const o = this.onglets.find(x => x.slug === params.get('type'));
      this.choisirOnglet(o?.type ?? 'PROCESSUS');
      this.cdr.detectChanges();
    });
    this.charger();
  }

  get titreOnglet(): string {
    return this.onglets.find(o => o.type === this.onglet)?.titre ?? 'Validation';
  }

  get description(): string {
    if (this.authService.hasAnyRole(['MANAGER_RISQUE'])) return 'Éléments en formulation à transmettre au CCI (nouveaux ou revenus d\'un différé / rejet).';
    if (this.authService.hasAnyRole(['CCI'])) return 'Éléments transmis par le Manager Risque, en attente de votre pré-validation.';
    if (this.authService.hasAnyRole(['RESPONSABLE_RISQUES'])) return 'Éléments pré-validés par le CCI, en attente de votre validation (DG).';
    return 'Éléments en cours dans le circuit de validation.';
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    forkJoin({
      processus: this.processusService.getAll().pipe(catchError(() => of([]))),
      evaluations: this.evaluationService.getAll().pipe(catchError(() => of([]))),
      plans: this.planMitigationService.getAll().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ processus, evaluations, plans }) => {
        const tous: ElementCircuit[] = [
          ...processus.map(p => ({
            ...this.etat(p), type: 'PROCESSUS' as const, code: p.code, libelle: p.libelle,
            contexte: p.nomUnite, lien: ['/processus', p.code]
          })),
          ...evaluations.map(e => ({
            ...this.etat(e), type: 'EVALUATION' as const, code: e.code, libelle: e.libelleRisque || e.codeRisque,
            contexte: `Risque ${e.codeRisque}`, risqueEtape: e.risqueEtapeValidation, lien: ['/evaluations', e.code]
          })),
          ...plans.map(pl => ({
            ...this.etat(pl), type: 'PLAN_MITIGATION' as const, code: pl.code, libelle: pl.libelle || pl.code,
            contexte: (pl.codesRisques || []).join(', '), lien: ['/plans-mitigation', pl.code]
          }))
        ];
        this.elements = tous.filter(el => this.estAMonEtape(el.etapeValidation));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Chargement impossible';
        this.cdr.detectChanges();
      }
    });
  }

  private etat(x: EtatValidationFields): EtatValidationFields {
    return {
      etapeValidation: x.etapeValidation,
      avisValidation: x.avisValidation,
      motifValidation: x.motifValidation,
      emetteurAvis: x.emetteurAvis,
      dateDerniereEtape: x.dateDerniereEtape
    };
  }

  private estAMonEtape(etapeBrute?: EtapeValidation): boolean {
    const etape = etapeBrute ?? EtapeValidation.FORMALISATION;
    if (this.authService.hasAnyRole(['SUPER_ADMIN'])) return etape !== EtapeValidation.VALIDEE;
    if (this.authService.hasAnyRole(['MANAGER_RISQUE'])) return etape === EtapeValidation.FORMALISATION;
    if (this.authService.hasAnyRole(['CCI'])) return etape === EtapeValidation.CCI;
    if (this.authService.hasAnyRole(['RESPONSABLE_RISQUES'])) return etape === EtapeValidation.RESPONSABLE;
    return false;
  }

  nombre(type: TypeOnglet): number {
    return this.elements.filter(e => e.type === type).length;
  }

  get affiches(): ElementCircuit[] {
    const terme = this.recherche.trim().toLowerCase();
    return this.elements.filter(e => e.type === this.onglet && (!terme
      || e.code.toLowerCase().includes(terme)
      || e.libelle?.toLowerCase().includes(terme)
      || e.contexte?.toLowerCase().includes(terme)));
  }

  /** Éléments de la page affichée */
  get affichesPage(): ElementCircuit[] {
    const liste = this.affiches;
    const pages = Math.max(1, Math.ceil(liste.length / this.itemsPerPage));
    const page = Math.min(this.currentPage, pages);
    return liste.slice((page - 1) * this.itemsPerPage, page * this.itemsPerPage);
  }

  choisirOnglet(type: TypeOnglet): void {
    this.onglet = type;
    this.currentPage = 1;
  }

  get etapeOnglet(): string {
    return this.onglets.find(o => o.type === this.onglet)?.etape ?? '';
  }

  /** Après une transmission ou un avis, l'élément quitte la boîte */
  apresAction(): void {
    this.charger();
  }
}
