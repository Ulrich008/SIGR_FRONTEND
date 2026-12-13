import { GrapheAgent, GrapheMinistere, GrapheOrganisationComponent, GrapheUnite } from '../../shared/graphe-organisation/graphe-organisation.component';
import { Component, AfterViewInit, ChangeDetectionStrategy, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { RisqueService } from '../../core/services/risque.service';
import { EvaluationService } from '../../core/services/evaluation.service';
import { IndicateurPerformanceService } from '../../core/services/indicateur-performance.service';
import { PlanMitigationService } from '../../core/services/plan-mitigation.service';
import { ActionService } from '../../core/services/action.service';
import { ProcessusService } from '../../core/services/processus.service';
import { AgentService } from '../../core/services/agent.service';
import { MinistereService } from '../../core/services/ministere.service';
import { UniteAdministrativeService } from '../../core/services/unite-administrative.service';
import { AuthService } from '../../core/services/auth.service';
import Chart from 'chart.js/auto';
import type { Plugin } from 'chart.js';
import { forkJoin } from 'rxjs';

@Component({
  standalone: true,
  imports: [CommonModule, MainLayoutComponent, PageHeaderComponent, GrapheOrganisationComponent],
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent implements AfterViewInit {
  private isBrowser: boolean;

  activeMenu = 'Tableau de bord';
  menuItems: MenuItem[];

  // Statistics
  totalRisques = 0;
  risquesCritiques = 0;
  totalProcessus = 0;
  totalIndicateurs = 0;
  totalEvaluations = 0;
  totalPlansMitigation = 0;
  totalActions = 0;
  totalAgents = 0;
  totalUnitesAdministratives = 0;

  // Ministère information
  ministereNom: string = '';
  ministereCode: string = '';
  ministereDescription: string = '';

  // Chart data
  barData: { name: string; libelle: string; value: number }[] = [];
  private riskChart?: Chart;

  /** Effectifs du graphe en cercle « Répartition des activités » */
  activites: { label: string; value: number; color: string }[] = [];
  totalActivites = 0;
  private activitesChart?: Chart;

  // Statistiques par ministère (SUPER_ADMIN uniquement)
  statsParMinistere: { code: string; nom: string; nbUnites: number; nbAgents: number }[] = [];

  // Graphe de l'organisation (SUPER_ADMIN)
  grapheMinisteres: GrapheMinistere[] = [];
  grapheUnites: GrapheUnite[] = [];
  grapheAgents: GrapheAgent[] = [];

  // Statistiques par unité administrative, limitées au ministère courant (ADMIN uniquement)
  statsParUnite: { code: string; libelle: string; nbAgents: number }[] = [];

  loading = true;

  constructor(
    private router: Router,
    private menuService: MenuService,
    private risqueService: RisqueService,
    private evaluationService: EvaluationService,
    private indicateurService: IndicateurPerformanceService,
    private planMitigationService: PlanMitigationService,
    private actionService: ActionService,
    private processusService: ProcessusService,
    private agentService: AgentService,
    private ministereService: MinistereService,
    private uniteAdministrativeService: UniteAdministrativeService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.menuItems = this.menuService.items;
  }

  get isSuperAdmin(): boolean {
    return this.authService.getCurrentUser()?.role === 'SUPER_ADMIN';
  }

  get isAdmin(): boolean {
    return this.authService.getCurrentUser()?.role === 'ADMIN';
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    const currentUser = this.authService.getCurrentUser();

    forkJoin({
      risques: this.risqueService.getAll(),
      evaluations: this.evaluationService.getAll(),
      indicateurs: this.indicateurService.getAll(),
      plansMitigation: this.planMitigationService.getAll(),
      actions: this.actionService.getAll(),
      processus: this.processusService.getAll(),
      agents: this.agentService.getAll(),
      ministeres: this.ministereService.getAll(),
      unitesAdministratives: this.uniteAdministrativeService.getAll()
    }).subscribe({
      next: (data) => {
        // Ministère de l'utilisateur connecté (déjà chargé ci-dessus,
        // plus besoin d'un appel réseau séparé pour le retrouver).
        if (currentUser?.codeMinistere) {
          const ministere = data.ministeres.find(m => m.code === currentUser.codeMinistere);
          if (ministere) {
            this.ministereNom = ministere.nom;
            this.ministereCode = ministere.code;
            this.ministereDescription = ministere.description || '';
          }
        }

        // SUPER_ADMIN : répartition des unités administratives et des
        // agents par ministère (vue transversale, tous ministères confondus
        // — les deux listes ne sont filtrées côté backend que pour ADMIN/AGENT).
        this.statsParMinistere = data.ministeres.map(m => ({
          code: m.code,
          nom: m.nom,
          nbUnites: data.unitesAdministratives.filter(u => u.codeMinistere === m.code).length,
          nbAgents: data.agents.filter(a => a.codeMinistere === m.code).length
        }));

        // ADMIN : répartition des agents par unité administrative, au sein
        // de son propre ministère uniquement (les deux listes arrivent déjà
        // scopées à ce ministère par le filtre Hibernate côté backend).
        if (this.isSuperAdmin) {
          this.grapheMinisteres = data.ministeres.map(m => ({ code: m.code, nom: m.nom, sigle: m.sigle }));
          this.grapheUnites = data.unitesAdministratives.map(u => ({
            id: u.id, code: u.code, libelle: u.libelle, codeMinistere: u.codeMinistere,
            idUniteParent: u.idUniteParent, typeUniteLibelle: u.typeUniteLibelle
          }));
          this.grapheAgents = data.agents.map(a => ({
            matricule: a.matricule, nom: a.nom, prenoms: a.prenoms,
            codeUnite: a.codeUnite, codeMinistere: a.codeMinistere, libelleProfil: a.libelleProfil
          }));
        }

        this.statsParUnite = data.unitesAdministratives.map(u => ({
          code: u.code,
          libelle: u.libelle,
          nbAgents: data.agents.filter(a => a.codeUnite === u.code).length
        }));

        // Un risque est "critique" quand son évaluation le classe au rang de
        // priorité le plus élevé (3 = "Zone d'audit et de traitement des
        // risques prioritaires", même échelle que celle utilisée dans
        // l'export Excel de la cartographie). Le champ "niveauRisque" utilisé
        // avant n'existe pas du tout sur Risque : le compteur restait donc
        // toujours à 0.
        const risquesCritiquesCount = data.evaluations.filter((e: any) => e.rangPriorite === 3).length;

        // Compteurs animés (0 → valeur finale) plutôt qu'un affichage brut
        this.animateCount(data.risques.length, v => this.totalRisques = v);
        this.animateCount(risquesCritiquesCount, v => this.risquesCritiques = v);
        this.animateCount(data.processus.length, v => this.totalProcessus = v);
        this.animateCount(data.indicateurs.length, v => this.totalIndicateurs = v);
        this.animateCount(data.evaluations.length, v => this.totalEvaluations = v);
        this.animateCount(data.plansMitigation.length, v => this.totalPlansMitigation = v);
        this.animateCount(data.actions.length, v => this.totalActions = v);
        this.animateCount(data.agents.length, v => this.totalAgents = v);
        this.animateCount(data.unitesAdministratives.length, v => this.totalUnitesAdministratives = v);

        // Risques par processus, du plus exposé au moins exposé
        this.barData = data.processus.map((p: any) => ({
          name: p.code,
          libelle: p.libelle || p.code,
          value: data.risques.filter((r: any) => r.codeProcessus === p.code).length
        })).sort((a: any, b: any) => b.value - a.value);

        // Répartition des activités, affichée en graphe en cercle
        this.activites = [
          { label: 'Risques', value: data.risques.length, color: '#1a5c38' },
          { label: 'Évaluations', value: data.evaluations.length, color: '#3b82f6' },
          { label: 'Plans de mitigation', value: data.plansMitigation.length, color: '#14b8a6' },
          { label: 'Actions', value: data.actions.length, color: '#f97316' }
        ];
        this.totalActivites = this.activites.reduce((n, a) => n + a.value, 0);

        this.loading = false;
        this.cdr.detectChanges();
        setTimeout(() => {
          this.initChart();
          this.initActivitesChart();
        }, 100);
      },
      error: (err: any) => {
        console.error('Erreur chargement dashboard:', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  setActiveMenu(label: string): void {
    this.activeMenu = label;
  }

  /** Chaque carte KPI est cliquable : elle renvoie vers la liste correspondante. */
  goTo(path: string): void {
    this.router.navigate([path]);
  }

  /**
   * Anime un compteur de 0 vers sa valeur finale (ease-out) au lieu de
   * l'afficher brut, pour un rendu plus vivant au chargement du dashboard.
   */
  private animateCount(target: number, setter: (value: number) => void, duration = 800): void {
    if (!this.isBrowser || target <= 0) {
      setter(target);
      return;
    }

    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setter(Math.round(target * eased));
      this.cdr.detectChanges();

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  }

  /** Graphe en cercle des activités, même rendu que sur la page Indicateurs */
  initActivitesChart(): void {
    const canvas = document.getElementById('activitesChart') as HTMLCanvasElement | null;
    if (!canvas || !this.totalActivites) return;
    this.activitesChart?.destroy();
    const total = this.totalActivites;
    const pourcent = (v: number) => {
      const p = (v / total) * 100;
      return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1).replace('.', ',')} %`;
    };

    // Pourcentage écrit au centre de chaque part (masqué sur les parts trop fines)
    const etiquettes: Plugin<'doughnut'> = {
      id: 'pourcentagesActivites',
      afterDatasetsDraw: chart => {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        ctx.save();
        ctx.font = '600 12px sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        meta.data.forEach((arc: any, i: number) => {
          const v = this.activites[i].value;
          if (!v || !chart.getDataVisibility(i) || v / total < 0.05) return;
          const { x, y } = arc.tooltipPosition();
          ctx.fillText(pourcent(v), x, y);
        });
        ctx.restore();
      }
    };

    this.activitesChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: this.activites.map(a => a.label),
        datasets: [{
          data: this.activites.map(a => a.value),
          backgroundColor: this.activites.map(a => a.color),
          borderColor: '#fff',
          borderWidth: 3,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { size: 12 }, padding: 16, boxWidth: 12,
              generateLabels: chart => Chart.overrides.doughnut.plugins.legend.labels.generateLabels(chart)
                .map(l => ({ ...l, text: `${l.text} (${pourcent(this.activites[l.index!].value)})` }))
            }
          },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label} : ${ctx.raw} (${pourcent(ctx.raw as number)})` } }
        }
      },
      plugins: [etiquettes]
    });
  }

  /** Risques identifiés par processus : histogramme en dégradé, valeur au sommet */
  initChart(): void {
    const canvas = document.getElementById('riskChart') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.riskChart?.destroy();

    const valeurs = this.barData.map(i => i.value);
    const max = Math.max(1, ...valeurs);

    // Nombre au-dessus de chaque barre
    const valeursAuSommet: Plugin<'bar'> = {
      id: 'valeursAuSommet',
      afterDatasetsDraw: chart => {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        ctx.save();
        ctx.font = '600 12px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        meta.data.forEach((bar, i) => {
          const v = valeurs[i];
          if (v === undefined) return;
          ctx.fillText(String(v), bar.x, bar.y - 6);
        });
        ctx.restore();
      }
    };

    this.riskChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: this.barData.map(i => i.name),
        datasets: [{
          data: valeurs,
          // Dégradé vertical calculé sur la zone de tracé
          backgroundColor: (c: any) => {
            const { chart } = c;
            const { ctx, chartArea } = chart;
            if (!chartArea) return '#1a5c38';
            const g = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
            g.addColorStop(0, '#1a5c38');
            g.addColorStop(1, '#34d399');
            return g;
          },
          hoverBackgroundColor: '#0f3d24',
          borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 0, bottomRight: 0 },
          borderSkipped: false,
          maxBarThickness: 44,
          barPercentage: 0.7,
          categoryPercentage: 0.8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 24 } },
        animation: { duration: 900, easing: 'easeOutQuart', delay: (c: any) => c.type === 'data' ? c.dataIndex * 80 : 0 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 12,
            cornerRadius: 10,
            displayColors: false,
            titleFont: { size: 12, weight: 'bold' },
            bodyFont: { size: 12 },
            callbacks: {
              title: items => this.barData[items[0].dataIndex]?.libelle ?? '',
              label: item => {
                const n = Number(item.raw);
                return `${this.barData[item.dataIndex]?.name} · ${n} risque${n > 1 ? 's' : ''}`;
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            suggestedMax: max + Math.max(1, Math.round(max * 0.15)),
            border: { display: false },
            ticks: { stepSize: max <= 10 ? 1 : undefined, precision: 0, color: '#94a3b8', font: { size: 11 }, padding: 8 },
            grid: { color: '#f1f5f9' }
          },
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: { color: '#475569', font: { size: 11, weight: 500 } }
          }
        }
      },
      plugins: [valeursAuSommet]
    });
  }
}
