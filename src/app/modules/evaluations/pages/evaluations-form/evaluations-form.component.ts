import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { BrouillonService } from '../../../../core/services/brouillon.service';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { DatePickerComponent } from '../../../../shared/date-picker/date-picker.component';
import { SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { FormStepperComponent, FormStepDef } from '../../../../shared/form-stepper/form-stepper.component';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { RisqueService } from '../../../../core/services/risque.service';
import { AgentService } from '../../../../core/services/agent.service';
import { EvaluationRequest, EvaluationResponse, FREQUENCE_OPERATION_OPTIONS, libelleFrequenceOperation } from '../../../../core/models/evaluation.model';
import { RisqueResponse, EtapeValidation } from '../../../../core/models/risque.model';
import { AgentResponse } from '../../../../core/models/agent.model';
import { AuthService } from '../../../../core/services/auth.service';
import { evaluationBaseSchema, evaluationSchema } from './evaluations-form.schema';
import { applyZodValidation, isRequired, zodError } from '../../../../core/validation/zod-form.util';
import { escapeHtml } from '../../../../core/utils/html-escape.util';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-evaluations-form',
  imports: [ChargementComponent, CommonModule, FormsModule, ReactiveFormsModule, MainLayoutComponent, DatePickerComponent, SearchableSelectComponent, PageHeaderComponent, FormStepperComponent],
  templateUrl: './evaluations-form.component.html'
})
export class EvaluationsFormComponent implements OnInit {

  // DGI : sauvegarde automatique de la saisie, reprise après une déconnexion
  private brouillonService = inject(BrouillonService);
  private destroyRefBrouillon = inject(DestroyRef);

  private get cleBrouillon(): string {
    return `evaluation:${this.code ?? 'nouveau'}`;
  }

  private demarrerBrouillon(): void {
    this.brouillonService.demarrer({
      cle: this.cleBrouillon,
      form: this.form,
      destroyRef: this.destroyRefBrouillon,
      extra: {
        lire: () => ({ existantes: this.existantesItems, aVenir: this.aVenirItems, pratiques: [...this.selectedBonnesPratiques] }),
        restaurer: (v: any) => {
          this.existantesItems = v?.existantes ?? this.existantesItems;
          this.aVenirItems = v?.aVenir ?? this.aVenirItems;
          if (Array.isArray(v?.pratiques)) this.selectedBonnesPratiques = new Set(v.pratiques);
        }
      }
    }).then(() => this.cdr.detectChanges());
  }

  private effacerBrouillon(): void {
    this.brouillonService.effacer(this.cleBrouillon);
  }
  form: FormGroup;
  isEditMode = false;
  code?: string;
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  risques: RisqueResponse[] = [];
  agents: AgentResponse[] = [];
  bonnesPratiquesRisque: string[] = [];
  selectedBonnesPratiques: Set<string> = new Set();

  /** Toutes les évaluations existantes, pour détecter si le risque choisi a déjà été évalué. */
  allEvaluations: EvaluationResponse[] = [];
  /** Vrai une fois que l'utilisateur a confirmé vouloir réévaluer un risque déjà évalué. */
  isReevaluation = false;
  existantesItems: string[] = [];
  aVenirItems: string[] = [];
  nouvellePratique = '';
  /** Évaluation précédente du risque, conservée pour comparaison de période pendant la réévaluation. */
  previousEvaluation: EvaluationResponse | null = null;

  /** Risque actuellement sélectionné (pour les calculs automatiques) */
  private currentRisque: RisqueResponse | null = null;

  readonly frequenceOptions = FREQUENCE_OPERATION_OPTIONS;

  steps: FormStepDef[] = [
    { label: 'Informations générales' },
    { label: 'Période' },
    { label: 'Risque inhérent' },
    { label: 'Bonnes pratiques' },
    { label: 'Maturité' },
    { label: 'Recommandation' }
  ];
  currentStep = 0;
  maxReachedStep = 0;

  private stepFields: string[][] = [
    ['codeRisque'],
    ['dateDebut', 'dateFin', 'frequence'],
    [],
    ['controleExistants', 'controleInexistants'],
    [],
    ['recommandation']
  ];

  isStepValid(step: number): boolean {
    return this.stepFields[step].every(field => {
      const control = this.form.get(field);
      return !control || control.disabled || control.valid;
    });
  }

  goToStep(step: number): void {
    if (step <= this.maxReachedStep) {
      this.currentStep = step;
    }
  }

  nextStep(): void {
    applyZodValidation(this.form, evaluationSchema, this.form.getRawValue());
    this.stepFields[this.currentStep].forEach(field => this.form.get(field)?.markAsTouched());
    if (!this.isStepValid(this.currentStep)) {
      return;
    }

    this.currentStep++;
    if (this.currentStep > this.maxReachedStep) {
      this.maxReachedStep = this.currentStep;
    }
  }

  previousStep(): void {
    if (this.currentStep > 0) {
      this.currentStep--;
    }
  }

  constructor(
    private fb: FormBuilder,
    private evaluationService: EvaluationService,
    private risqueService: RisqueService,
    private agentService: AgentService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
    this.form = this.fb.group({
      code: [{ value: '', disabled: true }],
      impactInherent: [{ value: 5, disabled: true }],
      probabiliteInherente: [{ value: 5, disabled: true }],
      protection: [{ value: 0, disabled: true }],
      prevention: [{ value: 0, disabled: true }],
      controleExistants: [''],
      controleInexistants: [''],
      dejaSurvenu: [false],
      dateDebut: [''],
      dateFin: [''],
      frequence: [''],
      recommandation: [''],
      codeRisque: [''],
      matriculeAgent: ['']
    });

    this.form.valueChanges.subscribe(() =>
      applyZodValidation(this.form, evaluationSchema, this.form.getRawValue())
    );
  }

  isRequired(field: string): boolean {
    return isRequired(evaluationBaseSchema, field);
  }

  get risqueOptions(): SearchableSelectOption[] {
    return this.risques.map(r => ({ value: r.code, label: `${r.code} - ${r.libelle}` }));
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }

    const codeParam = this.route.snapshot.paramMap.get('code');

    if (codeParam) {
      this.isEditMode = true;
      this.code = codeParam;
      this.loading = true;

      forkJoin({
        risques: this.risqueService.getAll(),
        agents: this.agentService.getAll(),
        evaluation: this.evaluationService.getByCode(codeParam)
      }).subscribe({
        next: (data) => {
          this.risques = data.risques;
          this.agents = data.agents;
          this.loading = false;
          this.cdr.detectChanges();

          setTimeout(() => {
            this.patchForm(data.evaluation);
            this.demarrerBrouillon();
            this.cdr.detectChanges();
          }, 0);
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de charger les données';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.loadReferenceData();
    }

    this.form.get('codeRisque')?.valueChanges.subscribe(codeRisque => {
      if (codeRisque) {
        this.loadBonnesPratiquesRisque(codeRisque);
        // La détection de réévaluation ne concerne que la création d'une
        // nouvelle évaluation : en édition, codeRisque est déjà celui de
        // l'évaluation en cours de modification, pas un nouveau choix.
        if (!this.isEditMode) {
          this.checkExistingEvaluation(codeRisque);
        }
      } else {
        this.bonnesPratiquesRisque = [];
        this.selectedBonnesPratiques.clear();
        this.currentRisque = null;
        this.isReevaluation = false;
        this.existantesItems = [];
        this.aVenirItems = [];
        this.previousEvaluation = null;
        this.form.patchValue({ protection: 0, prevention: 0 }, { emitEvent: false });
      }
    });

    // Recalculer automatiquement prévention/protection quand les bonnes pratiques existants changent
    this.form.get('controleExistants')?.valueChanges.subscribe(() => {
      this.calculateScoresFromExistants();
    });

  }

  loadReferenceData(): void {
    this.loading = true;
    forkJoin({
      risques: this.risqueService.getAll(),
      agents: this.agentService.getAll(),
      evaluations: this.evaluationService.getAll()
    }).subscribe({
      next: (data) => {
        this.risques = data.risques;
        this.agents = data.agents;
        this.allEvaluations = data.evaluations;
        this.loading = false;
        this.cdr.detectChanges();
        this.demarrerBrouillon();
        // Accès direct depuis une campagne d'actualisation (?risque=CODE)
        const risqueDemande = this.route.snapshot.queryParamMap.get('risque');
        if (risqueDemande && !this.form.get('codeRisque')?.value && this.risques.some(r => r.code === risqueDemande)) {
          this.form.get('codeRisque')?.setValue(risqueDemande);
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les données';
        this.cdr.detectChanges();
      }
    });
  }

  loadBonnesPratiquesRisque(codeRisque: string): void {
    const risque = this.risques.find(r => r.code === codeRisque);
    if (risque && risque.bonnesPratiques) {
      this.bonnesPratiquesRisque = risque.bonnesPratiques;
      this.selectedBonnesPratiques.clear();
      this.currentRisque = risque;
    } else {
      this.bonnesPratiquesRisque = [];
      this.selectedBonnesPratiques.clear();
      this.currentRisque = null;
    }
    // Recalculer après chargement du risque
    this.calculateScoresFromExistants();
  }

  // ========== Réévaluation d'un risque déjà évalué ==========

  /**
   * Une réévaluation n'est autorisée que si le risque est encore en
   * Formalisation (pas transmis, ou redescendu jusque-là par un différé — on
   * corrige avant de retransmettre) ou si le CMMR a rendu son avis final
   * positif (VALIDEE). Tant que le dossier est en cours de circuit
   * (Pilote/CCI/CMMR) ou a été rejeté, la réévaluation reste bloquée — même
   * règle que le verrou backend (EvaluationServiceImpl.verifierReevaluationAutorisee).
   */
  private risqueEnCoursDeValidation(risque: RisqueResponse | null): boolean {
    if (!risque) return false;
    const autorise = risque.etapeValidation === EtapeValidation.FORMALISATION
      || risque.etapeValidation === EtapeValidation.VALIDEE;
    return !autorise;
  }

  private checkExistingEvaluation(codeRisque: string): void {
    const evaluationsDuRisque = this.allEvaluations.filter(e => e.codeRisque === codeRisque);
    if (evaluationsDuRisque.length === 0) {
      return;
    }

    if (this.risqueEnCoursDeValidation(this.currentRisque)) {
      Swal.fire({
        title: 'Réévaluation impossible',
        text: 'Ce risque ne peut être réévalué qu\'après l\'avis final de validation du CMMR (ou tant qu\'il est encore en Formalisation, avant transmission).',
        icon: 'warning',
        confirmButtonText: 'Compris'
      }).then(() => {
        this.form.patchValue({ codeRisque: '' });
        this.cdr.detectChanges();
      });
      return;
    }

    // La plus récente : à défaut de date de création exposée par l'API, on
    // se base sur l'ordre renvoyé par le backend (la dernière du tableau).
    const derniereEvaluation = evaluationsDuRisque[evaluationsDuRisque.length - 1];

    Swal.fire({
      title: 'Risque déjà évalué',
      html: this.buildComparaisonPeriodeHTML(derniereEvaluation),
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Oui, réévaluer',
      cancelButtonText: 'Non',
      reverseButtons: true,
      width: '520px'
    }).then(result => {
      if (result.isConfirmed) {
        this.previousEvaluation = derniereEvaluation;
        this.startReevaluation(derniereEvaluation);
      } else {
        // Retour à une évaluation vierge : le choix du risque est annulé,
        // l'utilisateur doit en choisir un autre.
        this.previousEvaluation = null;
        this.form.patchValue({ codeRisque: '' });
      }
      this.cdr.detectChanges();
    });
  }

  /**
   * Récapitulatif de la précédente évaluation (période + scores), affiché
   * avant confirmation afin que le Responsable Risque puisse comparer avec
   * la nouvelle période qu'il s'apprête à saisir.
   */
  private buildComparaisonPeriodeHTML(evaluation: EvaluationResponse): string {
    const rows = [
      { label: 'Période précédente', value: `${this.formatDateForDisplay(evaluation.dateDebut)} → ${this.formatDateForDisplay(evaluation.dateFin)}` },
      { label: 'Score inhérent', value: `${evaluation.scoreInherent} / 25` },
      { label: 'Score résiduel', value: `${evaluation.scoreResiduel} / 25` },
      { label: 'Priorité', value: evaluation.libellePriorite || '—' }
    ];

    return `
      <div style="text-align:left;">
        <p style="margin:0 0 14px;font-size:13.5px;color:#475569;">
          Ce risque a déjà été évalué. Comparez la période et les scores précédents ci-dessous avant de décider de procéder à une réévaluation.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tbody>
            ${rows.map(row => `
              <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:7px 8px 7px 0;color:#64748b;font-weight:600;white-space:nowrap;">${row.label}</td>
                <td style="padding:7px 0;color:#0f172a;">${row.value}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private formatDateForDisplay(date?: string): string {
    if (!date) return '—';
    const d = new Date(date);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('fr-FR');
  }

  private startReevaluation(derniereEvaluation: EvaluationResponse): void {
    this.isReevaluation = true;

    const existantsText = (derniereEvaluation.controleExistants || '').toLowerCase();
    const inexistantsText = (derniereEvaluation.controleInexistants || '').toLowerCase();

    this.existantesItems = [];
    this.aVenirItems = [];

    // On classe chaque bonne pratique du risque selon la dernière
    // évaluation : si son libellé (sans le préfixe [Prévention]/[Protection])
    // apparaît dans le texte libre "existants" ou "inexistants" de cette
    // évaluation, elle est reprise dans la catégorie correspondante.
    const pratiquesRestantes: string[] = [];
    for (const pratique of this.bonnesPratiquesRisque) {
      const texte = this.cleanPratiqueText(pratique);
      const texteMinuscule = texte.toLowerCase();
      // Une bonne pratique à la fois préventive et protectrice (IGF 1.3)
      // apparaît deux fois dans le risque avec le même libellé : on ne
      // l'affiche qu'une fois.
      if (existantsText.includes(texteMinuscule)) {
        if (!this.existantesItems.includes(texte)) this.existantesItems.push(texte);
      } else if (inexistantsText.includes(texteMinuscule)) {
        if (!this.aVenirItems.includes(texte)) this.aVenirItems.push(texte);
      } else {
        pratiquesRestantes.push(pratique);
      }
    }
    this.bonnesPratiquesRisque = pratiquesRestantes;

    // Fréquence de l'opération reprise par défaut de la précédente évaluation
    if (derniereEvaluation.frequence && !this.form.get('frequence')?.value) {
      this.form.patchValue({ frequence: derniereEvaluation.frequence });
    }

    this.syncControlesFromLists();
  }

  private syncControlesFromLists(): void {
    this.form.patchValue({
      controleExistants: this.existantesItems.join('\n'),
      controleInexistants: this.aVenirItems.join('\n')
    });
  }

  deplacerVersAVenir(item: string): void {
    this.existantesItems = this.existantesItems.filter(p => p !== item);
    this.aVenirItems = [...this.aVenirItems, item];
    this.syncControlesFromLists();
  }

  deplacerVersExistantes(item: string): void {
    this.aVenirItems = this.aVenirItems.filter(p => p !== item);
    this.existantesItems = [...this.existantesItems, item];
    this.syncControlesFromLists();
  }

  ajouterNouvellePratiqueExistante(): void {
    const texte = this.nouvellePratique.trim();
    if (!texte) return;
    this.existantesItems = [...this.existantesItems, texte];
    this.nouvellePratique = '';
    this.syncControlesFromLists();
  }

  ajouterNouvellePratiqueAVenir(): void {
    const texte = this.nouvellePratique.trim();
    if (!texte) return;
    this.aVenirItems = [...this.aVenirItems, texte];
    this.nouvellePratique = '';
    this.syncControlesFromLists();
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

  /**
   * Calcule automatiquement les scores de prévention et protection, en
   * mode linéaire ou pondéré selon le risque (même formule que
   * EvaluationServiceImpl.calculerScoreMaitrise côté serveur).
   */
  calculateScoresFromExistants(): void {
    if (!this.currentRisque || !this.currentRisque.bonnesPratiques) {
      return;
    }

    const existantsText = (this.form.get('controleExistants')?.value || '') as string;
    const allPratiques = this.currentRisque.bonnesPratiques;

    // Séparer les pratiques du risque par type
    const pratiquesPreventionRisque = allPratiques.filter(p => this.isPrevention(p));
    const pratiquesProtectionRisque = allPratiques.filter(p => this.isProtection(p));

    const texteExistants = existantsText.toLowerCase();
    const estPresente = (p: string) => texteExistants.includes(this.cleanPratiqueText(p).toLowerCase());

    // Score d'une catégorie (0 à 3) selon le mode du risque (IGF 1.2) :
    // - LINEAIRE : arrondi(nb présentes × 3 / nb total de la catégorie)
    // - PONDERE  : arrondi(Σ poids des présentes × 3 / 100)
    const modePondere = this.currentRisque.modeCalculMaitrise === 'PONDERE';
    const poids = this.currentRisque.poidsBonnesPratiques || {};
    const score = (pratiques: string[]): number => {
      if (pratiques.length === 0) return 0;
      const presentes = pratiques.filter(estPresente);
      const brut = modePondere
        ? (presentes.reduce((total, p) => total + (poids[p] || 0), 0) * 3) / 100
        : (presentes.length * 3) / pratiques.length;
      return Math.min(3, Math.round(brut));
    };

    const prevention = score(pratiquesPreventionRisque);
    const protection = score(pratiquesProtectionRisque);

    // Mettre à jour les champs du formulaire sans émettre d'évènements pour éviter les boucles
    this.form.patchValue({ prevention, protection }, { emitEvent: false });
    this.cdr.detectChanges();
  }

  patchForm(evaluation: EvaluationResponse): void {
    this.form.patchValue({
      code: evaluation.code,
      impactInherent: evaluation.impactInherent,
      probabiliteInherente: evaluation.probabiliteInherente,
      protection: evaluation.protection,
      prevention: evaluation.prevention,
      controleExistants: evaluation.controleExistants,
      controleInexistants: evaluation.controleInexistants,
      dejaSurvenu: evaluation.dejaSurvenu,
      dateDebut: this.formatDateForInput(evaluation.dateDebut),
      dateFin: this.formatDateForInput(evaluation.dateFin),
      frequence: evaluation.frequence ?? '',
      recommandation: evaluation.recommandation,
      codeRisque: evaluation.codeRisque,
      matriculeAgent: evaluation.matriculeAgent ?? ''
    });
  }

  private firstInvalidStep(): number {
    return this.stepFields.findIndex(fields =>
      fields.some(field => {
        const control = this.form.get(field);
        return control && !control.disabled && control.invalid;
      })
    );
  }

  onSubmit(): void {
    const valid = applyZodValidation(this.form, evaluationSchema, this.form.getRawValue());
    if (!valid) {
      this.form.markAllAsTouched();
      const invalidStep = this.firstInvalidStep();
      if (invalidStep !== -1) {
        this.currentStep = invalidStep;
        if (this.currentStep > this.maxReachedStep) {
          this.maxReachedStep = this.currentStep;
        }
      }
      return;
    }

    this.showRecapitulatif();
  }

  showRecapitulatif(): void {
    const raw = this.form.getRawValue();
    const risque = this.risques.find(r => r.code === raw.codeRisque);
    const agent = this.agents.find(a => a.matricule === raw.matriculeAgent);

    const sections = [
      {
        title: 'Identification',
        rows: [
          { label: 'Risque évalué', value: risque ? `${escapeHtml(risque.code)} — ${escapeHtml(risque.libelle)}` : escapeHtml(raw.codeRisque) },
          { label: 'Évaluateur', value: agent ? `${escapeHtml(agent.matricule)} — ${escapeHtml(agent.nom)} ${escapeHtml(agent.prenoms)}` : 'Non renseigné' },
          { label: 'Risque déjà survenu', value: raw.dejaSurvenu ? 'Oui' : 'Non' },
        ]
      },
      {
        title: 'Période d\'évaluation',
        rows: [
          { label: 'Date de début', value: raw.dateDebut ? escapeHtml(raw.dateDebut) : 'Non renseignée' },
          { label: 'Date de fin', value: raw.dateFin ? escapeHtml(raw.dateFin) : 'Non renseignée' },
          { label: 'Fréquence de l\'opération', value: libelleFrequenceOperation(raw.frequence) },
        ]
      },
      {
        title: 'Scores de risque',
        rows: [
          { label: 'Impact inhérent', value: `${raw.impactInherent} / 5 <span style="color:#94a3b8;font-size:12px;">(calculé automatiquement)</span>` },
          { label: 'Probabilité inhérente', value: `${raw.probabiliteInherente} / 5 <span style="color:#94a3b8;font-size:12px;">(calculée automatiquement)</span>` },
          { label: 'Niveau de protection', value: `${raw.protection} / 3` },
          { label: 'Niveau de prévention', value: `${raw.prevention} / 3` },
        ]
      },
      {
        title: 'Contrôles',
        rows: [
          { label: 'Contrôles en place', value: raw.controleExistants ? escapeHtml(raw.controleExistants) : '<span style="color:#94a3b8;">Non renseignés</span>' },
          { label: 'Contrôles manquants', value: raw.controleInexistants ? escapeHtml(raw.controleInexistants) : '<span style="color:#94a3b8;">Non renseignés</span>' },
        ]
      },
      {
        title: 'Recommandation',
        rows: [
          { label: 'Recommandation', value: raw.recommandation ? escapeHtml(raw.recommandation) : '<span style="color:#94a3b8;">Aucune</span>' },
        ]
      }
    ];

    const sectionsHTML = sections.map(section => `
      <div style="margin-bottom: 24px;">
        <div style="
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.09em;
          color: #64748b;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
          margin-bottom: 4px;
        ">${section.title}</div>
        <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
          <colgroup>
            <col style="width: 38%;">
            <col style="width: 62%;">
          </colgroup>
          <thead>
            <tr style="border-bottom: 1px dashed #cbd5e1;">
              <th style="
                padding: 8px 12px 8px 0;
                font-size: 13px;
                font-weight: 600;
                color: #334155;
                text-align: left;
              ">Paramètre</th>
              <th style="
                padding: 8px 0 8px 12px;
                font-size: 13px;
                font-weight: 600;
                color: #334155;
                text-align: left;
              ">Détail</th>
            </tr>
          </thead>
          <tbody>
            ${section.rows.map((row, i) => `
              <tr style="background-color: ${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="
                  padding: 11px 12px 11px 0;
                  font-size: 14px;
                  font-weight: 500;
                  color: #475569;
                  vertical-align: top;
                  border-bottom: 1px solid #f1f5f9;
                ">${row.label}</td>
                <td style="
                  padding: 11px 0 11px 12px;
                  font-size: 14px;
                  color: #0f172a;
                  vertical-align: top;
                  word-break: break-word;
                  white-space: pre-wrap;
                  border-bottom: 1px solid #f1f5f9;
                ">${row.value}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `).join('');

    const recapitulatifHTML = `
      <div style="
        text-align: left;
        max-height: 65vh;
        overflow-y: auto;
        padding: 4px 10px 4px 4px;
        scrollbar-width: thin;
        scrollbar-color: #cbd5e1 transparent;
      ">
        ${sectionsHTML}
      </div>
    `;

    Swal.fire({
      title: 'Récapitulatif de l\'évaluation',
      html: recapitulatifHTML,
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: '✔ Confirmer',
      cancelButtonText: '← Modifier',
      width: '780px',
      padding: '2rem'
    }).then(result => {
      if (result.isConfirmed) {
        this.submitEvaluation();
      }
    });
  }

  submitEvaluation(): void {
    this.loading = true;
    this.error = null;

    const raw = this.form.getRawValue();
    const request: EvaluationRequest = {
      impactInherent: raw.impactInherent,
      probabiliteInherente: raw.probabiliteInherente,
      protection: raw.protection,
      prevention: raw.prevention,
      controleExistants: raw.controleExistants || undefined,
      controleInexistants: raw.controleInexistants || undefined,
      dejaSurvenu: raw.dejaSurvenu || false,
      dateDebut: raw.dateDebut || undefined,
      dateFin: raw.dateFin || undefined,
      frequence: raw.frequence,
      recommandation: raw.recommandation || undefined,
      codeRisque: raw.codeRisque,
      matriculeAgent: raw.matriculeAgent || undefined
    };

    const action$ = this.isEditMode && this.code
      ? this.evaluationService.update(this.code, request)
      : this.evaluationService.create(request);

    const label = this.isEditMode ? 'modifiée' : 'créée';

    action$.subscribe({
      next: () => {
        this.effacerBrouillon();
        this.loading = false;
        Swal.fire({
          title: this.isEditMode ? 'Modifié' : 'Créé',
          text: `L'évaluation a bien été ${label}.`,
          icon: 'success',
          timer: 1500,
          showConfirmButton: false
        }).then(() => this.router.navigate(['/evaluations']));
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || `Impossible de ${this.isEditMode ? 'modifier' : 'créer'} l'évaluation`;
        Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });
        this.cdr.detectChanges();
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/evaluations']);
  }

  getFieldError(fieldName: string): string {
    return zodError(this.form, fieldName);
  }

  private formatDateForInput(date?: string): string {
    if (!date) return '';
    const d = new Date(date);
    return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
  }

  toggleBonnesPratiqueSelection(pratique: string): void {
    if (this.selectedBonnesPratiques.has(pratique)) {
      this.selectedBonnesPratiques.delete(pratique);
    } else {
      this.selectedBonnesPratiques.add(pratique);
    }
  }

  isBonnesPratiqueSelected(pratique: string): boolean {
    return this.selectedBonnesPratiques.has(pratique);
  }

  /**
   * Retire de la liste les pratiques cochées ainsi que leurs « jumelles » :
   * une bonne pratique à la fois préventive et protectrice (IGF 1.3) existe
   * en deux exemplaires de même libellé, et le calcul de maîtrise (fait par
   * correspondance de libellé) la compte déjà dans les deux catégories.
   */
  private retirerPratiquesSelectionneesEtJumelles(): void {
    const libellesSelectionnes = new Set(
      Array.from(this.selectedBonnesPratiques).map(p => this.cleanPratiqueText(p).toLowerCase())
    );
    this.bonnesPratiquesRisque = this.bonnesPratiquesRisque.filter(
      p => !libellesSelectionnes.has(this.cleanPratiqueText(p).toLowerCase())
    );
  }

  addBonnesPratiquesToExistants(): void {
    const current = this.form.get('controleExistants')?.value || '';
    const nouvellesPratiques = Array.from(this.selectedBonnesPratiques).join('\n');
    this.form.patchValue({
      controleExistants: current ? `${current}\n${nouvellesPratiques}` : nouvellesPratiques
    });
    this.retirerPratiquesSelectionneesEtJumelles();
    this.selectedBonnesPratiques.clear();
  }

  addBonnesPratiquesToInexistants(): void {
    const current = this.form.get('controleInexistants')?.value || '';
    const nouvellesPratiques = Array.from(this.selectedBonnesPratiques).join('\n');
    this.form.patchValue({
      controleInexistants: current ? `${current}\n${nouvellesPratiques}` : nouvellesPratiques
    });
    this.retirerPratiquesSelectionneesEtJumelles();
    this.selectedBonnesPratiques.clear();
  }
}