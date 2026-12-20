import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { BrouillonService } from '../../../../core/services/brouillon.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { DatePickerComponent } from '../../../../shared/date-picker/date-picker.component';
import { OptionsRecherchePipe, SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { FormStepDef, FormStepperComponent } from '../../../../shared/form-stepper/form-stepper.component';
import { ActionService } from '../../../../core/services/action.service';
import { PlanMitigationService } from '../../../../core/services/plan-mitigation.service';
import { AgentService } from '../../../../core/services/agent.service';
import { RisqueService } from '../../../../core/services/risque.service';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { ActionRequest, ActionResponse, EtatPerformance, ModeExecution, ModePoidsActions, STYLE_ETAT_PERFORMANCE, StatutAction } from '../../../../core/models/action.model';
import { PlanMitigationResponse } from '../../../../core/models/plan-mitigation.model';
import { AgentResponse } from '../../../../core/models/agent.model';
import { RisqueResponse } from '../../../../core/models/risque.model';
import { EvaluationResponse } from '../../../../core/models/evaluation.model';
import { AuthService } from '../../../../core/services/auth.service';
import { actionBaseSchema, actionSchema } from './actions-form.schema';
import { applyZodValidation, isRequired, zodError } from '../../../../core/validation/zod-form.util';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-actions-form',
  imports: [ChargementComponent, CommonModule, FormsModule, ReactiveFormsModule, MainLayoutComponent, DatePickerComponent, SearchableSelectComponent, OptionsRecherchePipe, PageHeaderComponent, FormStepperComponent],
  templateUrl: './actions-form.component.html'
})
export class ActionsFormComponent implements OnInit {

  // DGI : sauvegarde automatique de la saisie, reprise après une déconnexion
  private brouillonService = inject(BrouillonService);
  private destroyRefBrouillon = inject(DestroyRef);

  private get cleBrouillon(): string {
    return `action:${this.code ?? 'nouveau'}`;
  }

  private demarrerBrouillon(): void {
    this.brouillonService.demarrer({
      cle: this.cleBrouillon,
      form: this.form,
      destroyRef: this.destroyRefBrouillon,
      extra: {
        lire: () => this.libelles,
        restaurer: (v: any) => { if (Array.isArray(v)) this.libelles = v; }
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
  
  plans: PlanMitigationResponse[] = [];
  agents: AgentResponse[] = [];
  loadingPlans = false;
  loadingAgents = false;
  statutOptions = Object.values(StatutAction);

  risques: RisqueResponse[] = [];
  risquesDuPlan: RisqueResponse[] = [];
  risqueSelected: RisqueResponse | null = null;
  bonnesPratiques: string[] = [];
  loadingBonnesPratiques = false;

  libelles: string[] = [];
  nouveauLibelle: string = '';
  errorLibelle: string | null = null;

  // ---- Étapes du formulaire ----
  readonly steps: FormStepDef[] = [
    { label: 'Risque et action' },
    { label: 'Calendrier' },
    { label: 'Budget' },
    { label: 'Programmation PTAR' }
  ];
  currentStep = 0;
  maxReachedStep = 0;
  /** Champs du formulaire contrôlés à chaque étape */
  private readonly champsEtapes: string[][] = [
    ['codeRisque', 'bonnePratique'],
    ['statut', 'dateDebut', 'dateFin', 'matriculeResponsable'],
    ['coutEstimatif', 'codeBudget', 'sourceFinancement', 'ligneBudgetaire'],
    ['tauxPrevuT1', 'tauxPrevuT2', 'tauxPrevuT3', 'tauxPrevuT4', 'valeurRealisee', 'commentaireEcart']
  ];

  // ---- Programmation PTAR : pondération des actions du risque ----
  modePoids: ModePoidsActions = 'LINEAIRE';
  poidsCourant: number | null = null;
  /** Autres actions non annulées du même risque, avec leur poids (modifiable en mode pondéré) */
  autresActions: { code: string; libelle: string; poids: number | null }[] = [];
  chargementPonderation = false;
  erreurPonderation: string | null = null;
  readonly trimestres = [1, 2, 3, 4];
  readonly styleEtat = STYLE_ETAT_PERFORMANCE;

  constructor(
    private fb: FormBuilder,
    private actionService: ActionService,
    private planMitigationService: PlanMitigationService,
    private agentService: AgentService,
    private risqueService: RisqueService,
    private evaluationService: EvaluationService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
    this.form = this.fb.group({
      dateDebut: [''],
      dateFin: [''],
      statut: [''],
      codePlan: [''],
      codeRisque: [''],
      bonnePratique: [''],
      matriculeResponsable: [''],
      coutEstimatif: [''],
      codeBudget: [''],
      sourceFinancement: [''],
      ligneBudgetaire: [''],
      inscritPta: [false],
      tauxPrevuT1: [''],
      tauxPrevuT2: [''],
      tauxPrevuT3: [''],
      tauxPrevuT4: [''],
      modeExecution: [''],
      valeurRealisee: [''],
      commentaireEcart: ['']
    });

    this.form.valueChanges.subscribe(() =>
      applyZodValidation(this.form, actionSchema, this.form.getRawValue())
    );

  }

  isRequired(field: string): boolean {
    return isRequired(actionBaseSchema, field);
  }

  get bonnePratiqueOptions(): SearchableSelectOption[] {
    return this.bonnesPratiques.map(p => ({ value: p, label: this.cleanPratiqueText(p) }));
  }

  get agentOptions(): SearchableSelectOption[] {
    return this.agents.map(a => ({ value: a.matricule, label: `${a.nom} (${a.matricule})` }));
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
      
      forkJoin({
        plans: this.planMitigationService.getAll(),
        agents: this.agentService.getAll(),
        risques: this.risqueService.getAll(),
        action: this.actionService.getByCode(codeParam)
      }).subscribe({
        next: (data) => {
          this.plans = data.plans;
          this.agents = this.filtrerAgentsAvecUnite(data.agents);
          this.risques = data.risques;
          this.risquesDuPlan = data.risques;
          this.patchForm(data.action);
          // En modification, toutes les étapes sont déjà renseignées
          this.maxReachedStep = this.steps.length - 1;
          this.loading = false;
          this.cdr.detectChanges();
          this.demarrerBrouillon();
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
  }

  /**
   * Le champ "Responsable" ne doit proposer que des agents réellement
   * rattachés à une unité administrative (donc, transitivement, à un
   * ministère) : un compte ADMIN/SUPER_ADMIN sans unité assignée ne peut
   * pas se voir confier une action.
   */
  private filtrerAgentsAvecUnite(agents: AgentResponse[]): AgentResponse[] {
    return agents.filter(a => !!a.codeUnite);
  }

  loadReferenceData(): void {
    this.loading = true;
    forkJoin({
      plans: this.planMitigationService.getAll(),
      agents: this.agentService.getAll(),
      risques: this.risqueService.getAll()
    }).subscribe({
      next: (data) => {
        this.plans = data.plans;
        this.agents = this.filtrerAgentsAvecUnite(data.agents);
        this.risques = data.risques;
        // L'action se rattache directement à un risque ; le plan de
        // mitigation est généré ensuite à partir des actions choisies.
        this.risquesDuPlan = data.risques;
        this.loading = false;
        this.cdr.detectChanges();
        this.demarrerBrouillon();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les données';
        this.cdr.detectChanges();
      }
    });
  }

  patchForm(action: ActionResponse): void {
    // Charger les libellés existants
    if (action.libelles && action.libelles.length > 0) {
      this.libelles = action.libelles;
    } else {
      this.libelles = [];
    }
    
    this.form.patchValue({
      dateDebut: this.formatDateForInput(action.dateDebut),
      dateFin: this.formatDateForInput(action.dateFin),
      statut: action.statut,
      codePlan: action.codePlan,
      codeRisque: action.codeRisque,
      bonnePratique: action.bonnePratique,
      matriculeResponsable: action.matriculeResponsable,
      coutEstimatif: action.coutEstimatif,
      codeBudget: action.codeBudget ?? '',
      sourceFinancement: action.sourceFinancement ?? '',
      ligneBudgetaire: action.ligneBudgetaire ?? '',
      inscritPta: !!action.inscritPta,
      tauxPrevuT1: action.tauxPrevuT1 ?? '',
      tauxPrevuT2: action.tauxPrevuT2 ?? '',
      tauxPrevuT3: action.tauxPrevuT3 ?? '',
      tauxPrevuT4: action.tauxPrevuT4 ?? '',
      modeExecution: action.modeExecution ?? '',
      valeurRealisee: action.valeurRealisee ?? '',
      commentaireEcart: action.commentaireEcart ?? ''
    });
    this.poidsCourant = action.poids ?? null;

    if (action.codeRisque) {
      this.risqueSelected = this.risquesDuPlan.find(r => r.code === action.codeRisque) ?? null;
      if (this.risqueSelected) {
        this.loadBonnesPratiques(this.risqueSelected);
      }
      this.chargerPonderation(action.codeRisque);
    }
  }

  onRisqueChange(): void {
    const codeRisque = this.form.get('codeRisque')?.value;
    this.risqueSelected = this.risquesDuPlan.find(r => r.code === codeRisque) ?? null;
    this.chargerPonderation(codeRisque);
    if (this.risqueSelected) {
      this.loadBonnesPratiques(this.risqueSelected);
    } else {
      this.bonnesPratiques = [];
      this.form.patchValue({ bonnePratique: '' });
      this.cdr.detectChanges();
    }
  }

  loadBonnesPratiques(risque: RisqueResponse): void {
    this.loadingBonnesPratiques = true;
    
    // Récupérer toutes les évaluations pour trouver celles du risque
    this.evaluationService.getAll().subscribe({
      next: (evaluations: EvaluationResponse[]) => {
        // Filtrer par idRisque au lieu de codeRisque
        const risqueEvaluations = evaluations.filter(e => e.idRisque === risque.id);
        
        if (risqueEvaluations && risqueEvaluations.length > 0) {
          // Prendre la dernière évaluation
          const lastEvaluation = risqueEvaluations[risqueEvaluations.length - 1];
          
          // Extraire les bonnes pratiques inexistants
          const controleInexistants = lastEvaluation.controleInexistants;
          
          if (controleInexistants && controleInexistants.trim() !== '') {
            // Diviser par lignes pour obtenir un tableau
            this.bonnesPratiques = controleInexistants.split('\n').filter((bp: string) => bp.trim() !== '');
          } else {
            // Si controleInexistants est null ou vide, afficher un message
            this.bonnesPratiques = ['Aucune bonne pratique inexistante définie dans l\'évaluation'];
          }
        } else {
          // Si pas d'évaluation
          this.bonnesPratiques = ['Aucune évaluation trouvée pour ce risque'];
        }
        this.loadingBonnesPratiques = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        // En cas d'erreur
        this.bonnesPratiques = ['Erreur lors du chargement des évaluations'];
        this.loadingBonnesPratiques = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ========== Programmation PTAR ==========

  /** Mode et poids actuels des actions du risque choisi */
  chargerPonderation(codeRisque: string | null | undefined): void {
    this.autresActions = [];
    this.erreurPonderation = null;
    if (!codeRisque) { this.modePoids = 'LINEAIRE'; return; }
    this.chargementPonderation = true;
    this.actionService.ponderation(codeRisque).subscribe({
      next: p => {
        this.modePoids = p.modePoidsActions;
        this.autresActions = p.actions.filter(a => a.code !== this.code).map(a => ({ ...a }));
        this.chargementPonderation = false;
        this.cdr.markForCheck();
      },
      error: err => {
        this.chargementPonderation = false;
        this.erreurPonderation = err?.message || 'Impossible de charger la pondération des actions';
        this.cdr.markForCheck();
      }
    });
  }

  choisirModePoids(mode: ModePoidsActions): void {
    this.modePoids = mode;
    if (mode === 'PONDERE' && this.poidsCourant === null && !this.autresActions.some(a => a.poids !== null)) {
      // Point de départ : répartition égale, à ajuster
      const n = this.nombreActionsPonderees;
      const base = Math.floor(100 / n);
      this.autresActions.forEach(a => a.poids = base);
      if (this.actionComptee) this.poidsCourant = 100 - base * this.autresActions.length;
    }
  }

  choisirModeExecution(mode: ModeExecution): void {
    this.form.patchValue({ modeExecution: this.form.get('modeExecution')?.value === mode ? '' : mode });
  }

  /** Une action annulée ne compte pas dans la pondération */
  get actionComptee(): boolean {
    return this.form.get('statut')?.value !== StatutAction.ANNULEE;
  }

  get nombreActionsPonderees(): number {
    return this.autresActions.length + (this.actionComptee ? 1 : 0) || 1;
  }

  get poidsLineaire(): number {
    return Math.round(10000 / this.nombreActionsPonderees) / 100;
  }

  get totalPoids(): number {
    return this.autresActions.reduce((t, a) => t + (Number(a.poids) || 0), 0)
      + (this.actionComptee ? Number(this.poidsCourant) || 0 : 0);
  }

  /** Au moins une action du risque sans poids saisi */
  get poidsManquant(): boolean {
    const vide = (v: any) => v === null || v === undefined || v === '';
    return this.autresActions.some(a => vide(a.poids)) || (this.actionComptee && vide(this.poidsCourant));
  }

  get ponderationValide(): boolean {
    if (this.modePoids === 'LINEAIRE') return true;
    if (!this.actionComptee && this.autresActions.length === 0) return true;
    const valeurs = [...this.autresActions.map(a => a.poids), ...(this.actionComptee ? [this.poidsCourant] : [])];
    return valeurs.every(v => v !== null && v !== undefined && (v as any) !== '' && v >= 0 && v <= 100)
      && this.totalPoids === 100;
  }

  private nombreOuNull(v: any): number | null {
    return v === '' || v === null || v === undefined ? null : Number(v);
  }

  /** Valeur physique prévue : somme des taux prévus des trimestres */
  get valeurPrevue(): number {
    const r = this.form.getRawValue();
    return [r.tauxPrevuT1, r.tauxPrevuT2, r.tauxPrevuT3, r.tauxPrevuT4]
      .reduce((t: number, v: any) => t + (this.nombreOuNull(v) ?? 0), 0);
  }

  /** Aperçu de la PPG = réalisé / prévu, et de son état */
  get apercuPpg(): { ppg: number; etat: EtatPerformance; libelle: string } | null {
    const prevue = this.valeurPrevue;
    if (prevue <= 0 || prevue > 100) return null;
    const realisee = this.nombreOuNull(this.form.get('valeurRealisee')?.value) ?? 0;
    // Plafonnée à 1 : un réalisé supérieur au prévu reste « atteint »
    const ppg = Math.min(1, Math.round(realisee * 100 / prevue) / 100);
    if (ppg >= 1) return { ppg, etat: 'ATTEINT', libelle: 'Atteint' };
    const fin = this.form.get('dateFin')?.value;
    const passee = !!fin && new Date(fin) < new Date(new Date().toDateString());
    return passee ? { ppg, etat: 'NON_ATTEINT', libelle: 'Non atteint' } : { ppg, etat: 'EN_COURS', libelle: 'En cours' };
  }

  ajouterLibelle(): void {
    const trimmed = this.nouveauLibelle.trim();

    if (!trimmed) {
      return;
    }

    if (trimmed.length > 500) {
      this.errorLibelle = 'Un libellé ne peut pas dépasser 500 caractères';
      return;
    }

    // Vérifier les doublons
    if (this.libelles.some(l => l.toLowerCase() === trimmed.toLowerCase())) {
      this.errorLibelle = 'Ce libellé existe déjà';
      return;
    }

    this.libelles.push(trimmed);
    this.nouveauLibelle = '';
    this.errorLibelle = null;
    this.error = null;
    this.cdr.detectChanges();
  }

  supprimerLibelle(index: number): void {
    this.libelles.splice(index, 1);
    // Réafficher l'erreur si la liste devient vide
    if (this.libelles.length === 0) {
      this.errorLibelle = 'Au moins un libellé est requis';
    }
    this.cdr.detectChanges();
  }

  // ========== Navigation entre les étapes ==========

  /** Vrai si les champs de l'étape sont valides ; sinon affiche leurs erreurs */
  private etapeValide(etape: number): boolean {
    applyZodValidation(this.form, actionSchema, this.form.getRawValue());
    const champs = this.champsEtapes[etape];
    champs.forEach(c => this.form.get(c)?.markAsTouched());
    let ok = champs.every(c => !this.form.get(c)?.invalid);
    if (etape === 0 && this.libelles.length === 0) {
      this.errorLibelle = 'Au moins un libellé est requis';
      ok = false;
    }
    if (etape === 3 && this.form.get('codeRisque')?.value && !this.ponderationValide) {
      this.erreurPonderation = this.poidsManquant
        ? 'En mode pondéré, indiquez le poids de chaque action du risque.'
        : `En mode pondéré, la somme des poids des actions du risque doit être égale à 100 % (actuellement ${this.totalPoids} %).`;
      ok = false;
    }
    return ok;
  }

  goToStep(step: number): void {
    if (step > this.maxReachedStep) return;
    // On ne quitte une étape vers l'avant que si elle est valide
    for (let e = this.currentStep; e < step; e++) {
      if (!this.etapeValide(e)) { this.currentStep = e; return; }
    }
    this.currentStep = step;
  }

  nextStep(): void {
    if (!this.etapeValide(this.currentStep)) return;
    this.currentStep++;
    this.maxReachedStep = Math.max(this.maxReachedStep, this.currentStep);
  }

  previousStep(): void {
    if (this.currentStep > 0) this.currentStep--;
  }

  onSubmit(): void {
    // Toutes les étapes sont revérifiées : on revient à la première en erreur
    for (let e = 0; e < this.steps.length; e++) {
      if (!this.etapeValide(e)) {
        this.currentStep = e;
        this.maxReachedStep = Math.max(this.maxReachedStep, e);
        return;
      }
    }

    // Contrôle d'ensemble (ex. date de fin antérieure au début), au cas où
    if (!applyZodValidation(this.form, actionSchema, this.form.getRawValue())) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorLibelle = '';

    Swal.fire({
      title: this.isEditMode ? 'Enregistrer les modifications ?' : 'Ajouter cette action ?',
      text: this.isEditMode ? 'Voulez-vous enregistrer les modifications de cette action ?' : 'Voulez-vous créer cette action ?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: this.isEditMode ? 'Oui, enregistrer' : 'Oui, ajouter',
      cancelButtonText: 'Annuler',
      reverseButtons: true
    }).then(result => {
      if (result.isConfirmed) {
        this.saveAction();
      }
    });
  }

  private saveAction(): void {
    this.loading = true;
    this.error = null;

    const raw = this.form.getRawValue();

    const request: ActionRequest = {
      libelles: this.libelles,
      dateDebut: raw.dateDebut,
      dateFin: raw.dateFin,
      statut: raw.statut,
      codePlan: raw.codePlan,
      codeRisque: raw.codeRisque,
      bonnePratique: raw.bonnePratique,
      matriculeResponsable: raw.matriculeResponsable,
      coutEstimatif: raw.coutEstimatif !== '' && raw.coutEstimatif !== null && raw.coutEstimatif !== undefined
        ? Number(raw.coutEstimatif)
        : undefined,
      codeBudget: raw.codeBudget?.trim() || undefined,
      sourceFinancement: raw.sourceFinancement?.trim() || undefined,
      ligneBudgetaire: raw.ligneBudgetaire?.trim() || undefined,
      inscritPta: !!raw.inscritPta,
      tauxPrevuT1: this.nombreOuNull(raw.tauxPrevuT1),
      tauxPrevuT2: this.nombreOuNull(raw.tauxPrevuT2),
      tauxPrevuT3: this.nombreOuNull(raw.tauxPrevuT3),
      tauxPrevuT4: this.nombreOuNull(raw.tauxPrevuT4),
      modeExecution: raw.modeExecution || null,
      valeurRealisee: this.nombreOuNull(raw.valeurRealisee),
      commentaireEcart: raw.commentaireEcart?.trim() || null,
      modePoidsActions: this.modePoids,
      poids: this.modePoids === 'PONDERE' && this.actionComptee ? this.nombreOuNull(this.poidsCourant) : null,
      poidsAutresActions: this.modePoids === 'PONDERE'
        ? Object.fromEntries(this.autresActions.map(a => [a.code, Number(a.poids)]))
        : undefined
    };

    if (this.isEditMode && this.code) {
      this.actionService.update(this.code, request).subscribe({
        next: () => {
          this.effacerBrouillon();
          this.loading = false;
          Swal.fire({
            title: 'Modifié',
            text: 'L\'action a bien été modifiée.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          }).then(() => this.router.navigate(['/actions']));
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de modifier l\'action';
          Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });
          this.cdr.detectChanges();
        }
      });
    } else {
      this.actionService.create(request).subscribe({
        next: () => {
          this.effacerBrouillon();
          this.loading = false;
          Swal.fire({
            title: 'Créé',
            text: 'L\'action a bien été créée.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          }).then(() => this.router.navigate(['/actions']));
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de créer l\'action';
          Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });
          this.cdr.detectChanges();
        }
      });
    }
  }

  cancel(): void {
    this.router.navigate(['/actions']);
  }

  getFieldError(fieldName: string): string {
    return zodError(this.form, fieldName);
  }

  private formatDateForInput(date: string): string {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  }

  // ========== Helpers pour les bonnes pratiques typées ==========

  cleanPratiqueText(pratique: string): string {
    return pratique.replace(/^\[(Prévention|Protection)\]\s*/, '');
  }
}

