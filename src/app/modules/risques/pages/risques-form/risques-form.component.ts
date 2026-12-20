import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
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
import { SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { FormStepperComponent, FormStepDef } from '../../../../shared/form-stepper/form-stepper.component';

import { RisqueService } from '../../../../core/services/risque.service';
import { ProcessusService } from '../../../../core/services/processus.service';
import { CategorieRisqueService } from '../../../../core/services/categorie-risque.service';
import { CategorieRisqueResponse } from '../../../../core/models/categorie-risque.model';
import { BrouillonService } from '../../../../core/services/brouillon.service';

import {
  RisqueRequest,
  RisqueResponse,
  StrategieRisque
} from '../../../../core/models/risque.model';

import { ProcessusResponse } from '../../../../core/models/processus.model';

import { AuthService } from '../../../../core/services/auth.service';
import { risqueSchema } from './risques-form.schema';
import { applyZodValidation, isRequired, zodError } from '../../../../core/validation/zod-form.util';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-risques-form',
  imports: [ChargementComponent, CommonModule, FormsModule, ReactiveFormsModule, MainLayoutComponent, DatePickerComponent, SearchableSelectComponent, PageHeaderComponent, FormStepperComponent],
  templateUrl: './risques-form.component.html'
})
export class RisquesFormComponent implements OnInit {

  form: FormGroup;

  isEditMode = false;
  code?: string;

  loading = false;
  error: string | null = null;

  menuItems: MenuItem[];

  processus: ProcessusResponse[] = [];
  finalitesProcessus: string[] = [];

  /** DGI : catégories de risques paramétrables */
  categorieOptions: SearchableSelectOption[] = [];
  /** DGI : facteurs déclencheurs */
  facteursDeclencheurs: string[] = [];
  nouveauFacteur = '';

  private destroyRef = inject(DestroyRef);
  private brouillonService = inject(BrouillonService);
  private categorieService = inject(CategorieRisqueService);

  causesProbables: string[] = [];
  consequencesProbables: string[] = [];
  bonnesPratiques: string[] = [];
  /** IGF 1.2 : mode de calcul des scores de maîtrise et poids par pratique */
  modeCalculMaitrise: 'LINEAIRE' | 'PONDERE' = 'LINEAIRE';
  poidsBonnesPratiques: Record<string, number> = {};

  nouvelleCauseProbable: string = '';
  nouvelleConsequenceProbable: string = '';
  nouvelleBonnePratique: string = '';
  nouvelleBonnePratiqueType: 'prevention' | 'protection' = 'prevention';

  causeProbableError: string | null = null;
  consequenceProbableError: string | null = null;
  bonnesPratiquesError: string | null = null;

  showCausesProbables = true;
  showConsequencesProbables = true;
  showBonnesPratiques = true;

  loadingProcessus = false;

  steps: FormStepDef[] = [
    { label: 'Identification' },
    { label: 'Définition du risque' },
    { label: 'Bonnes pratiques' }
  ];
  currentStep = 0;
  maxReachedStep = 0;

  strategieRisqueOptions = [
    { value: StrategieRisque.TRAITER, label: 'Traiter (ou réduire)', description: 'Mettre en place des dispositifs de contrôle interne pour réduire le risque' },
    { value: StrategieRisque.TRANSFERER, label: 'Transférer (ou partager)', description: 'Partager le risque avec une autre entité (ex : contrat d\'assurance, externalisation, sous-traitance)' },
    { value: StrategieRisque.TOLERER, label: 'Tolérer (ou accepter)', description: 'Ne prendre aucune mesure particulière - le risque est jugé comme étant acceptable' },
    { value: StrategieRisque.TERMINER, label: 'Terminer (ou supprimer)', description: 'Abandonner l\'activité à laquelle le risque est lié' }
  ];

  constructor(
    private fb: FormBuilder,
    private risqueService: RisqueService,
    private processusService: ProcessusService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {

    this.menuItems = this.menuService.items;

    this.form = this.fb.group({
      code: [{ value: '', disabled: true }],
      libelle: [''],
      finalites: [[] as string[]],
      description: [''],
      dateIdentification: [''],
      codeProcessus: [''],
      codeCategorie: ['']
    });

    this.form.valueChanges.subscribe(() =>
      applyZodValidation(this.form, risqueSchema, this.form.getRawValue())
    );

    // "Processus" est devenu un app-searchable-select (pas d'événement
    // (change) natif) : on réagit au changement de valeur du FormControl.
    this.form.get('codeProcessus')?.valueChanges.subscribe(() => this.onProcessusChange());
  }

  isRequired(field: string): boolean {
    return isRequired(risqueSchema, field);
  }

  private versOptionsCategorie(categories: CategorieRisqueResponse[]): SearchableSelectOption[] {
    return categories.map(c => ({ value: c.code, label: c.libelle + (c.actif ? '' : ' (désactivée)') }));
  }

  get processusOptions(): SearchableSelectOption[] {
    return this.processus.map(p => ({ value: p.code, label: `${p.code} - ${p.libelle}` }));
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
        processus: this.processusService.getAll(),
        risque: this.risqueService.getByCode(codeParam),
        categories: this.categorieService.getAll()
      }).subscribe({

        next: (data) => {

          this.processus = data.processus;
          // Une catégorie désactivée reste affichée si c'est celle du risque
          this.categorieOptions = this.versOptionsCategorie(data.categories.filter(c => c.actif || c.code === data.risque.codeCategorie));

          this.patchForm(data.risque);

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

  loadReferenceData(): void {

    this.loading = true;

    forkJoin({
      processus: this.processusService.getAll(),
      categories: this.categorieService.getAll(true)
    }).subscribe({

      next: (data) => {

        this.processus = data.processus;
        this.categorieOptions = this.versOptionsCategorie(data.categories);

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

  patchForm(risque: RisqueResponse): void {

    this.form.patchValue({
      code: risque.code,
      libelle: risque.libelle,
      finalites: risque.finalites?.length ? [...risque.finalites] : (risque.finalite ? [risque.finalite] : []),
      description: risque.description || '',
      dateIdentification: this.formatDateForInput(risque.dateIdentification),
      codeProcessus: risque.codeProcessus,
      codeCategorie: risque.codeCategorie || risque.typeRisque || ''
    });
    this.facteursDeclencheurs = [...(risque.facteursDeclencheurs || [])];

    // Charger les tableaux de chaînes
    this.causesProbables = risque.causeProbable || [];
    this.consequencesProbables = risque.consequenceProbable || [];
    this.bonnesPratiques = risque.bonnesPratiques || [];
    this.modeCalculMaitrise = risque.modeCalculMaitrise || 'LINEAIRE';
    this.poidsBonnesPratiques = { ...(risque.poidsBonnesPratiques || {}) };

    // Charger les finalités du processus sélectionné
    this.loadFinalitesProcessus(risque.codeProcessus);
  }

  onProcessusChange(): void {
    const codeProcessus = this.form.get('codeProcessus')?.value;
    this.loadFinalitesProcessus(codeProcessus);
  }

  loadFinalitesProcessus(codeProcessus: string): void {
    if (!codeProcessus) {
      this.finalitesProcessus = [];
      this.form.patchValue({ finalites: [] }, { emitEvent: false });
      return;
    }

    const processus = this.processus.find(p => p.code === codeProcessus);
    if (processus && processus.finalite) {
      // Les finalités sont séparées par des points-virgules
      this.finalitesProcessus = processus.finalite.split(';').map(f => f.trim()).filter(f => f);
    } else {
      this.finalitesProcessus = [];
    }

    // Si la finalité déjà présente dans le formulaire (chargement d'un
    // risque existant) appartient toujours à ce processus, on la conserve.
    // Sinon (véritable changement de processus par l'utilisateur), elle ne
    // s'applique plus : on la réinitialise pour forcer un nouveau choix.
    // On ne garde que les finalités déjà choisies qui appartiennent
    // toujours à ce processus (chargement d'un risque existant, reprise
    // d'une saisie) ; un vrai changement de processus les réinitialise.
    const actuelles: string[] = this.form.get('finalites')?.value || [];
    const conservees = actuelles.filter(f => this.finalitesProcessus.includes(f));
    if (conservees.length !== actuelles.length) {
      this.form.patchValue({ finalites: conservees }, { emitEvent: false });
    }

    this.cdr.detectChanges();
  }

  /**
   * La finalité choisie est une donnée à part entière du risque (obligatoire
   * à la création, vérifiée aussi côté backend) : elle indique laquelle des
   * finalités du processus ce risque menace concrètement.
   */
  /** DGI : un risque peut menacer plusieurs finalités du processus */
  selectFinalite(finalite: string): void {
    const actuelles: string[] = this.form.get('finalites')?.value || [];
    const finalites = actuelles.includes(finalite)
      ? actuelles.filter(f => f !== finalite)
      : [...actuelles, finalite];
    this.form.patchValue({ finalites });
    this.form.get('finalites')?.markAsTouched();
    this.form.markAsDirty();
  }

  isFinaliteSelectionnee(finalite: string): boolean {
    return (this.form.get('finalites')?.value || []).includes(finalite);
  }

  ajouterFacteur(): void {
    const v = this.nouveauFacteur.trim();
    if (!v) return;
    if (v.length > 500) {
      this.error = 'Un facteur déclencheur ne peut pas dépasser 500 caractères';
      return;
    }
    if (this.facteursDeclencheurs.some(f => f.toLowerCase() === v.toLowerCase())) {
      this.error = 'Ce facteur déclencheur existe déjà';
      return;
    }
    this.facteursDeclencheurs.push(v);
    this.nouveauFacteur = '';
    this.error = null;
    this.cdr.detectChanges();
  }

  supprimerFacteur(index: number): void {
    this.facteursDeclencheurs.splice(index, 1);
    this.cdr.detectChanges();
  }

  /** DGI : sauvegarde automatique de la saisie, reprise après une déconnexion */
  private demarrerBrouillon(): void {
    this.brouillonService.demarrer({
      cle: `risque:${this.code ?? 'nouveau'}`,
      form: this.form,
      destroyRef: this.destroyRef,
      extra: {
        lire: () => ({
          causes: this.causesProbables,
          consequences: this.consequencesProbables,
          facteurs: this.facteursDeclencheurs,
          pratiques: this.bonnesPratiques,
          mode: this.modeCalculMaitrise,
          poids: this.poidsBonnesPratiques
        }),
        restaurer: (v: any) => {
          this.causesProbables = v?.causes ?? this.causesProbables;
          this.consequencesProbables = v?.consequences ?? this.consequencesProbables;
          this.facteursDeclencheurs = v?.facteurs ?? this.facteursDeclencheurs;
          this.bonnesPratiques = v?.pratiques ?? this.bonnesPratiques;
          this.modeCalculMaitrise = v?.mode ?? this.modeCalculMaitrise;
          this.poidsBonnesPratiques = v?.poids ?? this.poidsBonnesPratiques;
        }
      }
    }).then(() => this.cdr.detectChanges());
  }

  isStep0Valid(): boolean {
    return ['codeProcessus', 'codeCategorie', 'libelle', 'finalites', 'dateIdentification']
      .every(field => {
        const control = this.form.get(field);
        return !control || control.disabled || control.valid;
      });
  }

  isStep1Valid(): boolean {
    return this.causesProbables.length > 0 && this.consequencesProbables.length > 0;
  }

  isStep2Valid(): boolean {
    return this.bonnesPratiques.length > 0;
  }

  goToStep(step: number): void {
    if (step <= this.maxReachedStep) {
      this.currentStep = step;
    }
  }

  nextStep(): void {
    applyZodValidation(this.form, risqueSchema, this.form.getRawValue());

    if (this.currentStep === 0) {
      ['codeProcessus', 'codeCategorie', 'libelle', 'finalites', 'dateIdentification'].forEach(field => this.form.get(field)?.markAsTouched());
      if (!this.isStep0Valid()) {
        return;
      }
    } else if (this.currentStep === 1) {
      if (this.causesProbables.length === 0) {
        this.causeProbableError = 'Au moins une cause probable est requise';
        return;
      }
      if (this.consequencesProbables.length === 0) {
        this.consequenceProbableError = 'Au moins une conséquence probable est requise';
        return;
      }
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

  onSubmit(): void {

    const valid = applyZodValidation(this.form, risqueSchema, this.form.getRawValue());
    if (!valid) {

      this.form.markAllAsTouched();
      this.currentStep = 0;
      this.maxReachedStep = Math.max(this.maxReachedStep, 0);
      return;
    }

    // Valider qu'au moins une cause probable est ajoutée
    if (this.causesProbables.length === 0) {
      this.causeProbableError = 'Au moins une cause probable est requise';
      this.currentStep = 1;
      this.maxReachedStep = Math.max(this.maxReachedStep, 1);
      return;
    }

    // Valider qu'au moins une conséquence probable est ajoutée
    if (this.consequencesProbables.length === 0) {
      this.consequenceProbableError = 'Au moins une conséquence probable est requise';
      this.currentStep = 1;
      this.maxReachedStep = Math.max(this.maxReachedStep, 1);
      return;
    }

    // Valider qu'au moins une bonne pratique est ajoutée
    if (this.bonnesPratiques.length === 0) {
      this.bonnesPratiquesError = 'Au moins une bonne pratique est requise';
      this.currentStep = 2;
      this.maxReachedStep = Math.max(this.maxReachedStep, 2);
      return;
    }

    // Mode pondéré : chaque catégorie non vide doit totaliser 100
    const erreurPoids = this.verifierPonderation();
    if (erreurPoids) {
      this.bonnesPratiquesError = erreurPoids;
      this.currentStep = 2;
      this.maxReachedStep = Math.max(this.maxReachedStep, 2);
      return;
    }

    Swal.fire({
      title: this.isEditMode ? 'Enregistrer les modifications ?' : 'Ajouter ce risque ?',
      text: this.isEditMode ? 'Voulez-vous enregistrer les modifications de ce risque ?' : 'Voulez-vous créer ce risque ?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: this.isEditMode ? 'Oui, enregistrer' : 'Oui, ajouter',
      cancelButtonText: 'Annuler',
      reverseButtons: true
    }).then(result => {
      if (result.isConfirmed) {
        this.saveRisque();
      }
    });
  }

  private saveRisque(): void {
    this.loading = true;
    this.error = null;
    this.causeProbableError = null;
    this.consequenceProbableError = null;
    this.bonnesPratiquesError = null;

    const raw = this.form.getRawValue();

    const request: RisqueRequest = {
      code: raw.code,
      libelle: raw.libelle,
      finalites: raw.finalites || [],
      description: raw.description?.trim() || undefined,
      facteursDeclencheurs: this.facteursDeclencheurs,
      causeProbable: this.causesProbables,
      consequenceProbable: this.consequencesProbables,
      bonnesPratiques: this.bonnesPratiques,
      modeCalculMaitrise: this.modeCalculMaitrise,
      poidsBonnesPratiques: this.modeCalculMaitrise === 'PONDERE'
        ? Object.fromEntries(this.bonnesPratiques.map(b => [b, Number(this.poidsBonnesPratiques[b]) || 0]))
        : undefined,
      dateIdentification: raw.dateIdentification,
      codeProcessus: raw.codeProcessus,
      codeCategorie: raw.codeCategorie
    };

    if (this.isEditMode && this.code) {

      this.risqueService.updateByCode(this.code, request).subscribe({

        next: () => {
          this.brouillonService.effacer(`risque:${this.code ?? 'nouveau'}`);

          this.loading = false;

          Swal.fire({
            title: 'Modifié',
            text: 'Le risque a bien été modifié.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          }).then(() => this.router.navigate(['/risques']));
        },

        error: (err) => {

          this.loading = false;
          this.error = err?.message || 'Impossible de modifier le risque';
          Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });

          this.cdr.detectChanges();
        }
      });

    } else {

      this.risqueService.create(request).subscribe({

        next: () => {
          this.brouillonService.effacer(`risque:${this.code ?? 'nouveau'}`);

          this.loading = false;

          Swal.fire({
            title: 'Créé',
            text: 'Le risque a bien été créé.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          }).then(() => this.router.navigate(['/risques']));
        },

        error: (err) => {

          this.loading = false;
          this.error = err?.message || 'Impossible de créer le risque';
          Swal.fire({ title: 'Erreur', text: this.error ?? undefined, icon: 'error', confirmButtonText: 'OK' });

          this.cdr.detectChanges();
        }
      });
    }
  }

  cancel(): void {
    this.router.navigate(['/risques']);
  }

  ajouterCauseProbable(): void {
    const trimmed = this.nouvelleCauseProbable.trim();

    if (!trimmed) {
      return;
    }

    if (trimmed.length > 500) {
      this.error = 'Une cause probable ne peut pas dépasser 500 caractères';
      return;
    }

    // Vérifier les doublons
    if (this.causesProbables.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      this.error = 'Cette cause probable existe déjà';
      return;
    }

    this.causesProbables.push(trimmed);
    this.nouvelleCauseProbable = '';
    this.error = null;
    this.cdr.detectChanges();
  }

  supprimerCauseProbable(index: number): void {
    this.causesProbables.splice(index, 1);
    // Afficher l'erreur si la liste devient vide
    if (this.causesProbables.length === 0) {
      this.causeProbableError = 'Au moins une cause probable est requise';
    }
    this.cdr.detectChanges();
  }

  ajouterConsequenceProbable(): void {
    const trimmed = this.nouvelleConsequenceProbable.trim();

    if (!trimmed) {
      return;
    }

    if (trimmed.length > 500) {
      this.error = 'Une conséquence probable ne peut pas dépasser 500 caractères';
      return;
    }

    // Vérifier les doublons
    if (this.consequencesProbables.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      this.error = 'Cette conséquence probable existe déjà';
      return;
    }

    this.consequencesProbables.push(trimmed);
    this.nouvelleConsequenceProbable = '';
    this.error = null;
    this.cdr.detectChanges();
  }

  supprimerConsequenceProbable(index: number): void {
    this.consequencesProbables.splice(index, 1);
    // Afficher l'erreur si la liste devient vide
    if (this.consequencesProbables.length === 0) {
      this.consequenceProbableError = 'Au moins une conséquence probable est requise';
    }
    this.cdr.detectChanges();
  }

  // ========== Helpers pour les bonnes pratiques typées ==========

  /** Retire le préfixe [Prévention] ou [Protection] pour l'affichage */
  cleanPratiqueText(pratique: string): string {
    return pratique.replace(/^\[(Prévention|Protection)\]\s*/, '');
  }

  isPrevention(pratique: string): boolean {
    return pratique.startsWith('[Prévention]');
  }

  isProtection(pratique: string): boolean {
    return pratique.startsWith('[Protection]');
  }

  get countPrevention(): number {
    return this.bonnesPratiques.filter(b => this.isPrevention(b)).length;
  }

  get countProtection(): number {
    return this.bonnesPratiques.filter(b => this.isProtection(b)).length;
  }

  /**
   * Ajoute la bonne pratique saisie dans une catégorie, ou dans les deux
   * (observation IGF 1.3 : une même bonne pratique peut être à la fois
   * préventive et protectrice). Le doublon n'est refusé qu'au sein d'une
   * même catégorie.
   */
  ajouterBonnesPratiqueTypee(type: 'prevention' | 'protection' | 'les-deux'): void {
    const trimmed = this.nouvelleBonnePratique.trim();

    if (!trimmed) {
      return;
    }

    if (trimmed.length > 500) {
      this.error = 'Une bonne pratique ne peut pas dépasser 500 caractères';
      return;
    }

    const types: Array<'prevention' | 'protection'> =
      type === 'les-deux' ? ['prevention', 'protection'] : [type];

    const aAjouter = types
      .map(t => `${t === 'prevention' ? '[Prévention]' : '[Protection]'} ${trimmed}`)
      .filter(withPrefix => !this.bonnesPratiques.some(b => b.toLowerCase() === withPrefix.toLowerCase()));

    if (aAjouter.length === 0) {
      this.error = type === 'les-deux'
        ? 'Cette bonne pratique existe déjà dans les deux catégories'
        : 'Cette bonne pratique existe déjà dans cette catégorie';
      return;
    }

    this.bonnesPratiques.push(...aAjouter);
    this.nouvelleBonnePratique = '';
    this.bonnesPratiquesError = null;
    this.error = null;
    this.cdr.detectChanges();
  }

  /** Conservé pour rétrocompatibilité (utilise le type par défaut) */
  ajouterBonnesPratiques(): void {
    this.ajouterBonnesPratiqueTypee(this.nouvelleBonnePratiqueType);
  }

  // ========== Pondération des bonnes pratiques (IGF 1.2) ==========

  /** Somme des poids saisis pour une catégorie */
  sommePoids(type: 'prevention' | 'protection'): number {
    return this.bonnesPratiques
      .filter(b => type === 'prevention' ? this.isPrevention(b) : this.isProtection(b))
      .reduce((total, b) => total + (Number(this.poidsBonnesPratiques[b]) || 0), 0);
  }

  /** Répartit 100 à parts égales entre les pratiques de chaque catégorie */
  repartirPoidsEquitablement(): void {
    for (const type of ['prevention', 'protection'] as const) {
      const pratiques = this.bonnesPratiques.filter(b => type === 'prevention' ? this.isPrevention(b) : this.isProtection(b));
      if (pratiques.length === 0) continue;
      const base = Math.floor(100 / pratiques.length);
      pratiques.forEach((b, i) => {
        // Le reste de la division est donné aux premières pratiques
        this.poidsBonnesPratiques[b] = base + (i < 100 - base * pratiques.length ? 1 : 0);
      });
    }
    this.bonnesPratiquesError = null;
    this.cdr.detectChanges();
  }

  onModeCalculChange(mode: 'LINEAIRE' | 'PONDERE'): void {
    this.modeCalculMaitrise = mode;
    if (mode === 'PONDERE' && this.bonnesPratiques.every(b => !this.poidsBonnesPratiques[b])) {
      this.repartirPoidsEquitablement();
    }
    this.bonnesPratiquesError = null;
    this.cdr.detectChanges();
  }

  /** Message d'erreur si la pondération est invalide, sinon null */
  verifierPonderation(): string | null {
    if (this.modeCalculMaitrise !== 'PONDERE') return null;
    for (const type of ['prevention', 'protection'] as const) {
      const pratiques = this.bonnesPratiques.filter(b => type === 'prevention' ? this.isPrevention(b) : this.isProtection(b));
      if (pratiques.length === 0) continue;
      if (pratiques.some(b => { const v = Number(this.poidsBonnesPratiques[b]); return !Number.isInteger(v) || v < 1 || v > 100; })) {
        return `Mode pondéré : chaque bonne pratique de ${type === 'prevention' ? 'prévention' : 'protection'} doit avoir un poids entier entre 1 et 100`;
      }
      const somme = this.sommePoids(type);
      if (somme !== 100) {
        return `Mode pondéré : la somme des poids de ${type === 'prevention' ? 'prévention' : 'protection'} doit être égale à 100 (actuellement ${somme})`;
      }
    }
    return null;
  }

  supprimerBonnesPratiques(index: number): void {
    delete this.poidsBonnesPratiques[this.bonnesPratiques[index]];
    this.bonnesPratiques.splice(index, 1);
    // Afficher l'erreur si la liste devient vide
    if (this.bonnesPratiques.length === 0) {
      this.bonnesPratiquesError = 'Au moins une bonne pratique est requise';
    }
    this.cdr.detectChanges();
  }

  getFieldError(fieldName: string): string {
    return zodError(this.form, fieldName);
  }

  private formatDateForInput(date: string): string {

    if (!date) {
      return '';
    }

    const d = new Date(date);

    if (isNaN(d.getTime())) {
      return '';
    }

    return d.toISOString().split('T')[0];
  }

  toggleCausesProbables(): void {
    this.showCausesProbables = !this.showCausesProbables;
  }

  toggleConsequencesProbables(): void {
    this.showConsequencesProbables = !this.showConsequencesProbables;
  }

  toggleBonnesPratiques(): void {
    this.showBonnesPratiques = !this.showBonnesPratiques;
  }
}