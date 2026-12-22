import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PlanMitigationService } from '../../../../core/services/plan-mitigation.service';
import { RisqueService } from '../../../../core/services/risque.service';
import { ProcessusService } from '../../../../core/services/processus.service';
import { ActionService } from '../../../../core/services/action.service';
import { IndicateurPerformanceService } from '../../../../core/services/indicateur-performance.service';
import { GenerationPlanMitigationRequest, PlanMitigationResponse } from '../../../../core/models/plan-mitigation.model';
import { RisqueResponse } from '../../../../core/models/risque.model';
import { ProcessusResponse } from '../../../../core/models/processus.model';
import { ActionResponse } from '../../../../core/models/action.model';
import { IndicateurPerformanceResponse } from '../../../../core/models/indicateur-performance.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/**
 * Plan de mitigation généré automatiquement : l'utilisateur ne saisit
 * rien, il choisit l'unité administrative, les processus, les actions et
 * les indicateurs. Le libellé, la description, la date et les risques
 * couverts sont déduits par le serveur (PlanMitigationService.generer).
 *
 * Les listes affichées sont des champs recalculés à chaque changement de
 * sélection (et non des getters) : en mode zoneless, un getter renvoyant
 * un nouveau tableau dans un *ngFor provoque des rendus en boucle.
 */
@Component({
  standalone: true,
  selector: 'app-plans-mitigation-form',
  imports: [ChargementComponent, CommonModule, FormsModule, MainLayoutComponent, SearchableSelectComponent, PageHeaderComponent],
  templateUrl: './plans-mitigation-form.component.html'
})
export class PlansMitigationFormComponent implements OnInit {
  menuItems: MenuItem[];
  isEditMode = false;
  code?: string;
  plan?: PlanMitigationResponse;
  loading = false;
  enCours = false;
  error: string | null = null;

  // Référentiels
  private processus: ProcessusResponse[] = [];
  private risques = new Map<string, RisqueResponse>();
  private actions: ActionResponse[] = [];
  private indicateurs: IndicateurPerformanceResponse[] = [];

  // Sélection
  idUnite: string | null = null;
  processusChoisis = new Set<string>();
  actionsChoisies = new Set<string>();
  indicateursChoisis = new Set<string>();

  // Vues dérivées (recalculées par recalculer())
  uniteOptions: SearchableSelectOption[] = [];
  processusUnite: ProcessusResponse[] = [];
  actionsProposees: { action: ActionResponse; risque?: RisqueResponse; autrePlan?: string }[] = [];
  indicateursProposes: { indicateur: IndicateurPerformanceResponse; autrePlan?: string }[] = [];
  apercu = { libelle: '', unite: '', processus: [] as string[], risques: [] as RisqueResponse[], cout: 0, nbActions: 0, nbIndicateurs: 0 };

  constructor(
    private planMitigationService: PlanMitigationService,
    private risqueService: RisqueService,
    private processusService: ProcessusService,
    private actionService: ActionService,
    private indicateurService: IndicateurPerformanceService,
    private router: Router,
    private route: ActivatedRoute,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.code = this.route.snapshot.paramMap.get('code') ?? undefined;
    this.isEditMode = !!this.code;
    this.loading = true;

    forkJoin({
      processus: this.processusService.getAll(),
      risques: this.risqueService.getAll(),
      actions: this.actionService.getAll(),
      indicateurs: this.indicateurService.getAll().pipe(catchError(() => of([] as IndicateurPerformanceResponse[]))),
      plan: this.code ? this.planMitigationService.getByCode(this.code) : of(undefined)
    }).subscribe({
      next: data => {
        this.processus = data.processus;
        this.risques = new Map(data.risques.map(r => [r.code, r]));
        this.actions = data.actions;
        this.indicateurs = data.indicateurs;
        this.plan = data.plan;

        // Unités administratives connues à travers les processus visibles
        const unites = new Map<string, string>();
        this.processus.forEach(p => p.idUnite && unites.set(p.idUnite, p.nomUnite));
        this.uniteOptions = [...unites].map(([value, label]) => ({ value, label }))
          .sort((a, b) => a.label.localeCompare(b.label));

        if (this.plan) this.preselectionner(this.plan);
        else if (this.uniteOptions.length === 1) this.idUnite = this.uniteOptions[0].value;

        this.loading = false;
        this.recalculer();
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les données';
        this.cdr.detectChanges();
      }
    });
  }

  /** Régénération : on repart de la composition actuelle du plan */
  private preselectionner(plan: PlanMitigationResponse): void {
    this.actions.filter(a => a.codePlan === plan.code).forEach(a => this.actionsChoisies.add(a.code));
    this.indicateurs.filter(i => i.codePlanMitigation === plan.code).forEach(i => this.indicateursChoisis.add(i.code));
    (plan.codesProcessus ?? []).forEach(c => this.processusChoisis.add(c));
    const premier = this.processus.find(p => this.processusChoisis.has(p.code));
    this.idUnite = premier?.idUnite ?? null;
  }

  // ---------- Sélection ----------

  choisirUnite(id: string | null): void {
    if (id === this.idUnite) return;
    this.idUnite = id;
    this.processusChoisis.clear();
    this.actionsChoisies.clear();
    this.indicateursChoisis.clear();
    this.recalculer();
  }

  basculerProcessus(code: string): void {
    this.basculer(this.processusChoisis, code);
    this.recalculer();
  }

  toutProcessus(): void {
    const tous = this.processusUnite.every(p => this.processusChoisis.has(p.code));
    this.processusUnite.forEach(p => tous ? this.processusChoisis.delete(p.code) : this.processusChoisis.add(p.code));
    this.recalculer();
  }

  basculerAction(code: string): void {
    const ajout = this.basculer(this.actionsChoisies, code);
    this.suivreAction(code, ajout);
    this.recalculer();
  }

  toutesActions(): void {
    const libres = this.actionsProposees.filter(x => !x.autrePlan);
    const toutes = libres.every(x => this.actionsChoisies.has(x.action.code));
    libres.forEach(x => {
      toutes ? this.actionsChoisies.delete(x.action.code) : this.actionsChoisies.add(x.action.code);
      this.suivreAction(x.action.code, !toutes);
    });
    this.recalculer();
  }

  /**
   * Les indicateurs rattachés à une action la suivent : cochés avec elle,
   * décochés avec elle. Ils restent ensuite modifiables un par un.
   */
  private suivreAction(codeAction: string, ajout: boolean): void {
    this.indicateurs
      .filter(i => i.codeAction === codeAction && !(i.codePlanMitigation && i.codePlanMitigation !== this.code))
      .forEach(i => ajout ? this.indicateursChoisis.add(i.code) : this.indicateursChoisis.delete(i.code));
  }

  /** Libellé de l'action à laquelle l'indicateur est rattaché, si elle est proposée */
  actionDeIndicateur(i: IndicateurPerformanceResponse): string | null {
    if (!i.codeAction) return null;
    return this.actionsProposees.some(x => x.action.code === i.codeAction) ? i.codeAction : null;
  }

  basculerIndicateur(code: string): void {
    this.basculer(this.indicateursChoisis, code);
    this.recalculer();
  }

  private basculer(ensemble: Set<string>, code: string): boolean {
    if (ensemble.has(code)) { ensemble.delete(code); return false; }
    ensemble.add(code);
    return true;
  }

  /** Recalcule les listes proposées et l'aperçu du plan généré */
  private recalculer(): void {
    this.processusUnite = this.processus
      .filter(p => p.idUnite === this.idUnite)
      .sort((a, b) => a.libelle.localeCompare(b.libelle));

    const autrePlan = (codePlan?: string) => codePlan && codePlan !== this.code ? codePlan : undefined;

    this.actionsProposees = this.actions
      .map(action => ({ action, risque: this.risques.get(action.codeRisque), autrePlan: autrePlan(action.codePlan) }))
      .filter(x => !!x.risque && this.processusChoisis.has(x.risque.codeProcessus))
      .sort((a, b) => Number(!!a.autrePlan) - Number(!!b.autrePlan) || a.action.code.localeCompare(b.action.code));

    // Indicateurs des processus choisis, ou rattachés à une action proposée
    // (même si leur processus n'est pas renseigné)
    const actionsProposees = new Set(this.actionsProposees.map(x => x.action.code));
    this.indicateursProposes = this.indicateurs
      .filter(i => this.processusChoisis.has(i.codeProcessus) || (!!i.codeAction && actionsProposees.has(i.codeAction)))
      .map(indicateur => ({ indicateur, autrePlan: autrePlan(indicateur.codePlanMitigation) }))
      .sort((a, b) => Number(!!a.autrePlan) - Number(!!b.autrePlan) || a.indicateur.code.localeCompare(b.indicateur.code));

    // Une sélection devenue hors périmètre est retirée
    const actionsVisibles = new Set(this.actionsProposees.filter(x => !x.autrePlan).map(x => x.action.code));
    [...this.actionsChoisies].forEach(c => !actionsVisibles.has(c) && this.actionsChoisies.delete(c));
    const indicateursVisibles = new Set(this.indicateursProposes.filter(x => !x.autrePlan).map(x => x.indicateur.code));
    [...this.indicateursChoisis].forEach(c => !indicateursVisibles.has(c) && this.indicateursChoisis.delete(c));

    this.calculerApercu();
    this.cdr.detectChanges();
  }

  /** Même règle que le serveur, pour montrer ce qui sera généré */
  private calculerApercu(): void {
    const actions = this.actions.filter(a => this.actionsChoisies.has(a.code));
    const indicateurs = this.indicateurs.filter(i => this.indicateursChoisis.has(i.code));

    const risques = new Map<string, RisqueResponse>();
    actions.forEach(a => { const r = this.risques.get(a.codeRisque); if (r) risques.set(r.code, r); });
    indicateurs.forEach(i => { const r = i.codeRisque ? this.risques.get(i.codeRisque) : undefined; if (r && !risques.has(r.code)) risques.set(r.code, r); });

    const libellesProcessus = [...new Set([...risques.values()].map(r => r.codeProcessus))]
      .map(c => this.processus.find(p => p.code === c)?.libelle ?? c);
    const unite = this.uniteOptions.find(u => u.value === this.idUnite)?.label ?? '';
    const perimetre = libellesProcessus.length === 1 ? libellesProcessus[0] : `${libellesProcessus.length} processus`;

    this.apercu = {
      libelle: unite && libellesProcessus.length ? `Plan de mitigation – ${unite} – ${perimetre}` : '',
      unite,
      processus: libellesProcessus,
      risques: [...risques.values()],
      cout: actions.reduce((s, a) => s + (Number(a.coutEstimatif) || 0), 0),
      nbActions: actions.length,
      nbIndicateurs: indicateurs.length
    };
  }

  get peutGenerer(): boolean {
    return !!this.idUnite && this.processusChoisis.size > 0 && this.actionsChoisies.size > 0 && !this.enCours;
  }

  get etapeCourante(): number {
    if (!this.idUnite) return 1;
    if (this.processusChoisis.size === 0) return 2;
    if (this.actionsChoisies.size === 0) return 3;
    return 4;
  }

  get toutesActionsCochees(): boolean {
    const libres = this.actionsProposees.filter(x => !x.autrePlan);
    return libres.length > 0 && libres.every(x => this.actionsChoisies.has(x.action.code));
  }

  get tousProcessusCoches(): boolean {
    return this.processusUnite.length > 0 && this.processusUnite.every(p => this.processusChoisis.has(p.code));
  }

  // ---------- Génération ----------

  generer(): void {
    if (!this.peutGenerer) return;
    Swal.fire({
      title: this.isEditMode ? 'Régénérer ce plan ?' : 'Générer le plan de mitigation ?',
      html: `<b>${this.echapper(this.apercu.libelle)}</b><br>${this.apercu.nbActions} action(s), ${this.apercu.nbIndicateurs} indicateur(s), ${this.apercu.risques.length} risque(s) couvert(s).`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: this.isEditMode ? 'Oui, régénérer' : 'Oui, générer',
      cancelButtonText: 'Annuler',
      reverseButtons: true
    }).then(r => r.isConfirmed && this.envoyer());
  }

  private envoyer(): void {
    const request: GenerationPlanMitigationRequest = {
      codeUnite: this.idUnite ?? undefined,
      codesProcessus: [...this.processusChoisis],
      codesActions: [...this.actionsChoisies],
      codesIndicateurs: [...this.indicateursChoisis]
    };
    this.enCours = true;
    this.error = null;
    const appel = this.isEditMode && this.code
      ? this.planMitigationService.regenerer(this.code, request)
      : this.planMitigationService.generer(request);

    appel.subscribe({
      next: plan => {
        this.enCours = false;
        Swal.fire({
          title: this.isEditMode ? 'Plan régénéré' : 'Plan généré',
          text: `${plan.code} — ${plan.libelle ?? ''}`,
          icon: 'success',
          timer: 1800,
          showConfirmButton: false
        }).then(() => this.router.navigate(['/plans-mitigation', plan.code]));
      },
      error: err => {
        this.enCours = false;
        this.error = err?.message || 'Impossible de générer le plan';
        Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });
        this.cdr.detectChanges();
      }
    });
  }

  cancel(): void {
    this.router.navigate(this.isEditMode && this.code ? ['/plans-mitigation', this.code] : ['/plans-mitigation']);
  }

  parCode(_: number, p: ProcessusResponse): string {
    return p.code;
  }

  libelleAction(a: ActionResponse): string {
    return a.libelles?.[0] ?? a.code;
  }

  formatCout(v: number): string {
    return new Intl.NumberFormat('fr-FR').format(v) + ' FCFA';
  }

  private echapper(t: string): string {
    return t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  }
}
