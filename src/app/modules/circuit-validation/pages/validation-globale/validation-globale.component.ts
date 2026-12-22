import { PaginationComponent } from '../../../../shared/pagination/pagination.component';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ValidationGlobaleService } from '../../../../core/services/validation-globale.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { SigrSwal as Swal, sigrSwalButtons } from '../../../../core/utils/sigr-swal';
import { AvisRisque, RisqueResponse } from '../../../../core/models/risque.model';
import {
  ElementBloquant,
  EtapeBloc,
  EtatConsolidation,
  LIBELLES_TYPE_ELEMENT,
  ValidationGlobaleResponse,
  libelleEtapeBloc,
  libelleEtapeValidation
} from '../../../../core/models/circuit-validation.model';


import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-validation-globale',
  imports: [ChargementComponent, CommonModule, RouterModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './validation-globale.component.html'
})
export class ValidationGlobaleComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  enCours = false;
  error: string | null = null;
  blocs: ValidationGlobaleResponse[] = [];
  consolidation: EtatConsolidation | null = null;

  readonly etapes: { etape: EtapeBloc; libelle: string; acteur: string }[] = [
    { etape: 'CONSOLIDATION', libelle: 'Consolidation', acteur: 'CCI' },
    { etape: 'DG', libelle: 'Validation globale', acteur: 'DG (Responsable Risque)' },
    { etape: 'CMMR', libelle: 'Validation finale', acteur: 'SGM, président du CMMR' },
    { etape: 'VALIDEE', libelle: 'Cartographie validée', acteur: '' }
  ];

  libelleEtapeBloc = libelleEtapeBloc;

  constructor(
    private authService: AuthService,
    private menuService: MenuService,
    private service: ValidationGlobaleService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.charger();
  }

  get estCci(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'CCI']);
  }

  /** Bloc en cours (non encore validé définitivement) */
  get blocEnCours(): ValidationGlobaleResponse | undefined {
    return this.blocs.find(b => b.etape !== 'VALIDEE');
  }

  get blocsTermines(): ValidationGlobaleResponse[] {
    return this.blocs.filter(b => b.etape === 'VALIDEE');
  }

  /** Consolidation affichée : celle du bloc ouvert, sinon l'état courant du ministère */
  /** Pagination des éléments bloquant la consolidation */
  pageBloquants = 1;
  bloquantsParPage = 10;

  bloquantsPage(etat: EtatConsolidation) {
    const liste = etat.elementsBloquants;
    const pages = Math.max(1, Math.ceil(liste.length / this.bloquantsParPage));
    const page = Math.min(this.pageBloquants, pages);
    return liste.slice((page - 1) * this.bloquantsParPage, page * this.bloquantsParPage);
  }

  get etatAffiche(): EtatConsolidation | null {
    return this.blocEnCours?.consolidation ?? (this.blocEnCours ? null : this.consolidation);
  }

  peutDonnerAvis(bloc: ValidationGlobaleResponse): boolean {
    if (this.authService.hasAnyRole(['SUPER_ADMIN'])) return bloc.etape === 'DG' || bloc.etape === 'CMMR';
    return (bloc.etape === 'DG' && this.authService.hasAnyRole(['RESPONSABLE_RISQUES']))
      || (bloc.etape === 'CMMR' && this.authService.hasAnyRole(['CMMR']));
  }

  /** Ex. « 4 risques, 3 évaluations, 2 plans de mitigation » */
  resumeBloquants(etat: EtatConsolidation): string {
    const pluriels: Record<string, [string, string]> = {
      PROCESSUS: ['processus', 'processus'],
      RISQUE: ['risque', 'risques'],
      EVALUATION: ['évaluation', 'évaluations'],
      PLAN_MITIGATION: ['plan de mitigation', 'plans de mitigation']
    };
    const nb = new Map<string, number>();
    etat.elementsBloquants.forEach(el => nb.set(el.type, (nb.get(el.type) ?? 0) + 1));
    return Array.from(nb.entries())
      .map(([type, n]) => {
        const [sing, plur] = pluriels[type] ?? [this.libelleType(type), this.libelleType(type)];
        return `${n} ${n > 1 ? plur : sing}`;
      })
      .join(', ');
  }

  voirBloquants(): void {
    document.getElementById('elements-bloquants')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  rangEtape(etape: EtapeBloc): number {
    return this.etapes.findIndex(e => e.etape === etape);
  }

  libelleType(type: string): string {
    return (LIBELLES_TYPE_ELEMENT as any)[type] ?? type;
  }

  libelleBloquant(el: ElementBloquant): string {
    return el.etape === 'NON_EVALUE' ? 'Non évalué' : libelleEtapeValidation(el.etape);
  }

  lienBloquant(el: ElementBloquant): string[] {
    switch (el.type) {
      case 'PROCESSUS': return ['/processus', el.code];
      case 'RISQUE': return ['/risques', el.code];
      case 'EVALUATION': return el.etape === 'NON_EVALUE' ? ['/evaluations'] : ['/evaluations', el.code];
      default: return ['/plans-mitigation', el.code];
    }
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    this.service.lister().subscribe({
      next: blocs => {
        this.blocs = blocs;
        this.loading = false;
        if (this.blocSelectionne) {
          const aJour = blocs.find(b => b.code === this.blocSelectionne?.code);
          if (!aJour) {
            this.fermerDetail();
          } else if (aJour.etape !== this.blocSelectionne.etape) {
            // L'étape a changé (ex. validation finale) : la liste des risques n'est plus la même
            this.blocSelectionne = null;
            this.ouvrirDetail(aJour);
          } else {
            this.blocSelectionne = aJour;
          }
        }
        if (!this.blocEnCours) {
          this.service.etatConsolidation().subscribe({
            next: etat => { this.consolidation = etat; this.cdr.detectChanges(); },
            error: () => { this.consolidation = null; this.cdr.detectChanges(); }
          });
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Chargement impossible';
        this.cdr.detectChanges();
      }
    });
  }

  async ouvrir(): Promise<void> {
    const annee = new Date().getFullYear();
    const r = await Swal.fire({
      title: 'Ouvrir la consolidation',
      input: 'text',
      inputLabel: 'Libellé du bloc',
      inputValue: `Cartographie des risques ${annee}`,
      showCancelButton: true,
      confirmButtonText: 'Ouvrir',
      cancelButtonText: 'Annuler'
    });
    if (!r.isConfirmed) return;
    this.executer(this.service.creer({ libelle: r.value, annee }), 'Consolidation ouverte.');
  }

  transmettre(bloc: ValidationGlobaleResponse): void {
    Swal.fire({
      title: 'Transmettre au DG ?',
      text: 'Le bloc consolidé (processus, risques, évaluations et plans de tous les départements) sera soumis à la validation globale du DG.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Transmettre',
      cancelButtonText: 'Annuler'
    }).then(r => {
      if (r.isConfirmed) this.executer(this.service.transmettre(bloc.code), 'Bloc transmis au DG.');
    });
  }

  supprimer(bloc: ValidationGlobaleResponse): void {
    Swal.fire({
      title: 'Supprimer ce bloc ?',
      text: 'Seul le bloc est supprimé ; les éléments validés restent validés.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
      customClass: sigrSwalButtons('danger')
    }).then(r => {
      if (r.isConfirmed) this.executer(this.service.supprimer(bloc.code), 'Bloc supprimé.');
    });
  }

  async donnerAvis(bloc: ValidationGlobaleResponse): Promise<void> {
    const dg = bloc.etape === 'DG';
    const choix = await Swal.fire({
      title: dg ? 'Validation globale (DG)' : 'Validation finale (SGM / CMMR)',
      text: dg ? 'Valider envoie tout le bloc au SGM, président du CMMR.' : 'Valider donne la validation finale de la cartographie.',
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
        title: 'Motif',
        text: 'Le bloc reviendra en consolidation chez le CCI.',
        input: 'textarea',
        inputValidator: v => (v && v.trim() ? null : 'Le motif est obligatoire'),
        showCancelButton: true,
        confirmButtonText: avis === AvisRisque.DIFFERE ? 'Différer' : 'Rejeter',
        cancelButtonText: 'Annuler',
        customClass: sigrSwalButtons('danger')
      });
      if (!saisie.isConfirmed) return;
      motif = saisie.value.trim();
    }

    const succes = avis !== AvisRisque.VALIDE
      ? 'Bloc renvoyé en consolidation chez le CCI.'
      : (dg ? 'Bloc validé et envoyé au SGM (CMMR).' : 'Validation finale enregistrée.');
    this.executer(this.service.rendreAvis(bloc.code, { avis, motif }), succes);
  }

  // ================= DÉTAIL D'UN BLOC (risques) =================

  blocSelectionne: ValidationGlobaleResponse | null = null;
  risquesBloc: RisqueResponse[] = [];
  chargementRisques = false;
  erreurRisques: string | null = null;
  rechercheRisque = '';
  pageRisques = 1;
  risquesParPage = 10;

  ouvrirDetail(bloc: ValidationGlobaleResponse): void {
    if (this.blocSelectionne?.code === bloc.code) {
      this.fermerDetail();
      return;
    }
    this.blocSelectionne = bloc;
    this.risquesBloc = [];
    this.rechercheRisque = '';
    this.pageRisques = 1;
    this.erreurRisques = null;
    this.chargementRisques = true;
    this.cdr.detectChanges();
    setTimeout(() => document.getElementById('detail-bloc')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

    this.service.risques(bloc.code).subscribe({
      next: risques => {
        if (this.blocSelectionne?.code !== bloc.code) return;
        this.risquesBloc = risques;
        this.chargementRisques = false;
        this.cdr.detectChanges();
      },
      error: err => {
        if (this.blocSelectionne?.code !== bloc.code) return;
        this.chargementRisques = false;
        this.erreurRisques = err?.message || 'Impossible de charger les risques du bloc';
        this.cdr.detectChanges();
      }
    });
  }

  fermerDetail(): void {
    this.blocSelectionne = null;
    this.risquesBloc = [];
    this.cdr.detectChanges();
  }

  get blocSelectionneValide(): boolean {
    return this.blocSelectionne?.etape === 'VALIDEE';
  }

  /** Bloc validé : risque encore dans la cartographie définitive */
  estToujoursDefinitif(r: RisqueResponse): boolean {
    return !!r.definitif && r.codeValidationGlobale === this.blocSelectionne?.code;
  }

  get nbToujoursDefinitifs(): number {
    return this.risquesBloc.filter(r => this.estToujoursDefinitif(r)).length;
  }

  get nbSortis(): number {
    return this.risquesBloc.length - this.nbToujoursDefinitifs;
  }

  get nbNonEvalues(): number {
    return this.risquesBloc.filter(r => r.scoreResiduel == null).length;
  }

  get risquesFiltres(): RisqueResponse[] {
    const q = this.normaliser(this.rechercheRisque);
    if (!q) return this.risquesBloc;
    return this.risquesBloc.filter(r =>
      this.normaliser(`${r.code} ${r.libelle} ${r.nomProcessus ?? ''} ${r.codeProcessus ?? ''}`).includes(q));
  }

  get risquesPage(): RisqueResponse[] {
    const liste = this.risquesFiltres;
    const pages = Math.max(1, Math.ceil(liste.length / this.risquesParPage));
    const page = Math.min(this.pageRisques, pages);
    return liste.slice((page - 1) * this.risquesParPage, page * this.risquesParPage);
  }

  onRechercheRisque(valeur: string): void {
    this.rechercheRisque = valeur;
    this.pageRisques = 1;
  }

  etatRisque(r: RisqueResponse): { libelle: string; classe: string } {
    if (this.blocSelectionneValide) {
      return this.estToujoursDefinitif(r)
        ? { libelle: 'Dans la cartographie définitive', classe: 'bg-emerald-100 text-emerald-700' }
        : { libelle: 'Sorti du définitif (modifié)', classe: 'bg-amber-100 text-amber-700' };
    }
    if (r.scoreResiduel == null) return { libelle: 'Non évalué', classe: 'bg-red-100 text-red-700' };
    return r.etapeValidation === 'VALIDEE'
      ? { libelle: 'Validé', classe: 'bg-emerald-100 text-emerald-700' }
      : { libelle: libelleEtapeValidation(r.etapeValidation, r.avis), classe: 'bg-amber-100 text-amber-700' };
  }

  classeRang(rang?: number): string {
    switch (rang) {
      case 1: return 'bg-emerald-100 text-emerald-700';
      case 2: return 'bg-yellow-100 text-yellow-800';
      case 3: return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-500';
    }
  }

  private normaliser(v: string): string {
    return (v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private executer(appel: Observable<any>, succes: string): void {
    this.enCours = true;
    appel.subscribe({
      next: () => {
        this.enCours = false;
        Swal.fire({ title: 'Enregistré', text: succes, icon: 'success', timer: 1600, showConfirmButton: false });
        this.charger();
      },
      error: err => {
        this.enCours = false;
        Swal.fire({ title: 'Action impossible', text: err?.message || 'Erreur inattendue', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }
}
