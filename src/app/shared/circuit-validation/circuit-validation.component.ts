import { ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { SigrSwal as Swal, sigrSwalButtons } from '../../core/utils/sigr-swal';
import { AuthService } from '../../core/services/auth.service';
import { ProcessusService } from '../../core/services/processus.service';
import { EvaluationService } from '../../core/services/evaluation.service';
import { PlanMitigationService } from '../../core/services/plan-mitigation.service';
import { AvisRisque, AvisRisqueRequest, EtapeValidation } from '../../core/models/risque.model';
import {
  EtatValidationFields,
  LIBELLES_TYPE_ELEMENT,
  TypeElementCircuit,
  classeEtapeValidation,
  libelleEtapeValidation
} from '../../core/models/circuit-validation.model';

type TypeAvecCircuit = Exclude<TypeElementCircuit, 'RISQUE'>;

/**
 * Encart « Circuit de validation » (IGF 2.3) des processus, évaluations et
 * plans de mitigation : étape actuelle, dernier avis / motif, et actions
 * selon le profil (Manager Risque : transmettre ; CCI puis DG : avis).
 */
@Component({
  standalone: true,
  selector: 'app-circuit-validation',
  imports: [CommonModule, RouterLink],
  template: `
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex flex-col gap-3" [ngClass]="compact ? '' : 'md:flex-row md:items-center md:justify-between'">
        <div class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Circuit de validation</p>
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex rounded-full px-3 py-1 text-xs font-semibold" [ngClass]="classeEtape">
              {{ libelleEtape }}
            </span>
            <span class="text-xs text-slate-500">Manager Risque → CCI → DG</span>
          </div>
          <p *ngIf="etat?.motifValidation && (etat?.avisValidation === 'DIFFERE' || etat?.avisValidation === 'REJETE')"
             class="text-sm text-red-700">
            <span class="font-semibold">Motif :</span> {{ etat?.motifValidation }}
          </p>
          <p *ngIf="etape === 'VALIDEE'" class="text-xs text-slate-500">
            Toute modification du contenu le renverra en formulation : il devra être retransmis.
          </p>
          <p *ngIf="risqueNonValide" class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {{ messageRisqueNonValide }}
            <a routerLink="/plans-cartographie" class="font-semibold underline">Ouvrir « Validation des risques »</a>
          </p>
        </div>

        <div class="flex flex-wrap gap-2" [ngClass]="compact ? 'flex-col' : ''">
          <button *ngIf="peutTransmettre" type="button" (click)="transmettre()" [disabled]="enCours || risqueNonValide"
            class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
            Transmettre au CCI
          </button>
          <button *ngIf="peutDonnerAvis" type="button" (click)="donnerAvis()" [disabled]="enCours"
            class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
            {{ etape === 'CCI' ? 'Pré-valider / Différer / Rejeter' : 'Valider / Différer / Rejeter' }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class CircuitValidationComponent {
  @Input({ required: true }) type!: TypeAvecCircuit;
  @Input({ required: true }) code!: string;
  @Input() etat: EtatValidationFields | null | undefined;
  /** Disposition verticale, pour la colonne latérale des fiches */
  @Input() compact = false;
  /** Évaluation : étape du risque évalué, qui doit être validé avant elle */
  @Input() risqueEtape: EtapeValidation | null | undefined;
  /** Émis avec l'élément mis à jour après une transmission ou un avis */
  @Output() changed = new EventEmitter<any>();

  enCours = false;

  constructor(
    private authService: AuthService,
    private processusService: ProcessusService,
    private evaluationService: EvaluationService,
    private planMitigationService: PlanMitigationService,
    private cdr: ChangeDetectorRef
  ) {}

  get etape(): EtapeValidation {
    return this.etat?.etapeValidation ?? EtapeValidation.FORMALISATION;
  }

  get libelleEtape(): string {
    return libelleEtapeValidation(this.etape, this.etat?.avisValidation);
  }

  get classeEtape(): string {
    return classeEtapeValidation(this.etape, this.etat?.avisValidation);
  }

  get peutTransmettre(): boolean {
    return this.etape === EtapeValidation.FORMALISATION
      && this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE']);
  }

  /**
   * Validations successives (IGF 2.3) : le serveur refuse de transmettre
   * une évaluation tant que son risque n'est pas validé par le CCI et le DG.
   */
  get risqueNonValide(): boolean {
    return this.type === 'EVALUATION' && this.peutTransmettre && this.risqueEtape !== EtapeValidation.VALIDEE;
  }

  get messageRisqueNonValide(): string {
    const debut = 'Transmission impossible pour le moment : ';
    switch (this.risqueEtape) {
      case EtapeValidation.CCI: return debut + 'le risque évalué attend la pré-validation du CCI.';
      case EtapeValidation.RESPONSABLE: return debut + 'le risque évalué attend la validation du DG.';
      default: return debut + 'le risque évalué est encore en formulation. Transmettez d\'abord le risque au CCI.';
    }
  }

  get peutDonnerAvis(): boolean {
    if (this.authService.hasAnyRole(['SUPER_ADMIN'])) {
      return this.etape === EtapeValidation.CCI || this.etape === EtapeValidation.RESPONSABLE;
    }
    return (this.etape === EtapeValidation.CCI && this.authService.hasAnyRole(['CCI']))
      || (this.etape === EtapeValidation.RESPONSABLE && this.authService.hasAnyRole(['RESPONSABLE_RISQUES']));
  }

  private appelTransmettre(): Observable<any> {
    switch (this.type) {
      case 'PROCESSUS': return this.processusService.transmettre(this.code);
      case 'EVALUATION': return this.evaluationService.transmettre(this.code);
      case 'PLAN_MITIGATION': return this.planMitigationService.transmettre(this.code);
    }
  }

  private appelAvis(request: AvisRisqueRequest): Observable<any> {
    switch (this.type) {
      case 'PROCESSUS': return this.processusService.validerAvis(this.code, request);
      case 'EVALUATION': return this.evaluationService.validerAvis(this.code, request);
      case 'PLAN_MITIGATION': return this.planMitigationService.validerAvis(this.code, request);
    }
  }

  transmettre(): void {
    Swal.fire({
      title: 'Transmettre au CCI ?',
      text: `${LIBELLES_TYPE_ELEMENT[this.type]} ${this.code} : transmission au CCI pour pré-validation. `
        + 'Aucune modification ne sera possible pendant la validation (CCI puis DG).',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Transmettre',
      cancelButtonText: 'Annuler'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.executer(this.appelTransmettre(), 'Transmis au CCI pour pré-validation.');
    });
  }

  async donnerAvis(): Promise<void> {
    const choix = await Swal.fire({
      title: this.etape === EtapeValidation.CCI ? 'Pré-validation (CCI)' : 'Validation (DG)',
      input: 'radio',
      inputOptions: { VALIDE: 'Valider', DIFFERE: 'Différer', REJETE: 'Rejeter' },
      inputValidator: v => (v ? null : 'Choisissez un avis'),
      showCancelButton: true,
      confirmButtonText: 'Continuer',
      cancelButtonText: 'Annuler'
    });
    if (!choix.isConfirmed) return;
    const avis = choix.value as AvisRisque;

    let motif = '';
    if (avis !== AvisRisque.VALIDE) {
      const saisie = await Swal.fire({
        title: avis === AvisRisque.DIFFERE ? 'Motif du différé' : 'Motif du rejet',
        text: 'L\'élément reviendra en formulation chez le Manager Risque.',
        input: 'textarea',
        inputPlaceholder: 'Motif (obligatoire)',
        inputValidator: v => (v && v.trim() ? null : 'Le motif est obligatoire'),
        showCancelButton: true,
        confirmButtonText: avis === AvisRisque.DIFFERE ? 'Différer' : 'Rejeter',
        cancelButtonText: 'Annuler',
        customClass: sigrSwalButtons('danger')
      });
      if (!saisie.isConfirmed) return;
      motif = saisie.value.trim();
    }

    const message = avis === AvisRisque.VALIDE
      ? (this.etape === EtapeValidation.CCI ? 'Pré-validé : transmis au DG.' : 'Validé.')
      : 'Renvoyé en formulation chez le Manager Risque.';
    this.executer(this.appelAvis({ avis, motif }), message);
  }

  private executer(appel: Observable<any>, succes: string): void {
    this.enCours = true;
    appel.subscribe({
      next: maj => {
        this.enCours = false;
        Swal.fire({ title: 'Enregistré', text: succes, icon: 'success', timer: 1600, showConfirmButton: false });
        this.changed.emit(maj);
        this.cdr.detectChanges();
      },
      error: err => {
        this.enCours = false;
        Swal.fire({ title: 'Action impossible', text: err?.message || 'Erreur inattendue', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }
}
