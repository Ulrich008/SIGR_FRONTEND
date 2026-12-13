import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';

import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { DatePickerComponent } from '../../../../shared/date-picker/date-picker.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { UniteAdministrativeService } from '../../../../core/services/unite-administrative.service';
import { UniteAdministrativeResponse } from '../../../../core/models/unite-administrative.model';
import { ImportDonneesService, ImportRapport } from '../../../../core/services/import-donnees.service';
import { RecommandationExterneService } from '../../../../core/services/recommandation-externe.service';
import { StatutSuiviRecommandation } from '../../../../core/models/suivi-recommandation.model';
import {
  PRIORITES_RECOMMANDATION, PrioriteRecommandation, RecommandationExterneRequest,
  RecommandationExterneResponse, SOURCES_RECOMMANDATION, SourceRecommandationDef
} from '../../../../core/models/recommandation-externe.model';

type FiltreStatut = '' | StatutSuiviRecommandation | 'RETARD';

interface Formulaire {
  reference: string;
  mission: string;
  dateRapport: string;
  constat: string;
  recommandation: string;
  priorite: PrioriteRecommandation | '';
  codeUnite: string;
  responsable: string;
  echeance: string;
}

/**
 * INStaD n° 9 : suivi des recommandations issues des autres périmètres
 * (audit externe, IGFR, IGF, Cour des comptes, PTF). Un seul écran,
 * paramétré par la source présente dans l'URL.
 */
import { SearchableSelectComponent, OptionsRecherchePipe } from '../../../../shared/searchable-select/searchable-select.component';
@Component({
  standalone: true,
  selector: 'app-suivi-recommandations-externes',
  imports: [SearchableSelectComponent, OptionsRecherchePipe, CommonModule, FormsModule, RouterModule, MainLayoutComponent, DatePickerComponent],
  templateUrl: './suivi-recommandations-externes.component.html'
})
export class SuiviRecommandationsExternesComponent implements OnInit, OnDestroy {
  menuItems: MenuItem[];
  readonly sources = SOURCES_RECOMMANDATION;
  readonly priorites = PRIORITES_RECOMMANDATION;
  readonly Statut = StatutSuiviRecommandation;
  readonly statuts: StatutSuiviRecommandation[] = [
    StatutSuiviRecommandation.NON_ENTAME, StatutSuiviRecommandation.EN_COURS,
    StatutSuiviRecommandation.REALISEE, StatutSuiviRecommandation.NON_REALISEE
  ];

  source: SourceRecommandationDef = SOURCES_RECOMMANDATION[0];
  recommandations: RecommandationExterneResponse[] = [];
  filtrees: RecommandationExterneResponse[] = [];
  unites: UniteAdministrativeResponse[] = [];
  loading = false;
  error: string | null = null;

  recherche = '';
  filtreStatut: FiltreStatut = '';
  filtrePriorite: PrioriteRecommandation | '' = '';
  filtreUnite = '';
  ouverte: string | null = null;

  // Formulaire (création / modification)
  showForm = false;
  enEdition: RecommandationExterneResponse | null = null;
  form: Formulaire = this.formVide();
  erreursForm: Partial<Record<keyof Formulaire, string>> = {};
  enregistrement = false;

  // Suivi
  showSuivi = false;
  suiviCible: RecommandationExterneResponse | null = null;
  statutSuivi: StatutSuiviRecommandation | null = null;
  commentaire = '';

  // Import Excel
  showImport = false;
  fichier: File | null = null;
  rapport: ImportRapport | null = null;
  importEnCours = false;

  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private menuService: MenuService,
    private authService: AuthService,
    private service: RecommandationExterneService,
    private uniteService: UniteAdministrativeService,
    private importService: ImportDonneesService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  get canGerer(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'CCI', 'AUDITEUR']);
  }

  get titreMenu(): string {
    return `Recommandations ${this.source.libelle}`;
  }

  ngOnInit(): void {
    // Le même composant sert les cinq sous-rubriques : on recharge à chaque
    // changement de source sans recréer le composant.
    this.sub = this.route.paramMap.subscribe(p => {
      const def = SOURCES_RECOMMANDATION.find(s => s.slug === p.get('source'));
      if (!def) {
        this.router.navigate(['/suivi-risques/recommandations', SOURCES_RECOMMANDATION[0].slug]);
        return;
      }
      this.source = def;
      this.reinitialiserFiltres();
      this.fermerImport();
      this.charger();
      // Le composant est réutilisé d'une source à l'autre et son contenu est
      // projeté dans app-main-layout : detectChanges() ne rafraîchit pas ce
      // contenu projeté, markForCheck() planifie un rendu complet.
      this.cdr.markForCheck();
    });
    if (this.canGerer) {
      this.uniteService.getAll().subscribe({
        next: u => { this.unites = [...u].sort((a, b) => a.code.localeCompare(b.code)); this.cdr.markForCheck(); },
        error: () => { /* la liste reste vide : la saisie de code reste possible via l'import */ }
      });
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    this.service.lister(this.source.source).subscribe({
      next: data => {
        this.recommandations = data;
        this.appliquerFiltres();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        this.loading = false;
        this.recommandations = [];
        this.filtrees = [];
        this.error = err?.message || 'Impossible de charger les recommandations';
        this.cdr.markForCheck();
      }
    });
  }

  // ---------- Indicateurs & filtres ----------

  compter(statut: StatutSuiviRecommandation): number {
    return this.recommandations.filter(r => r.statutSuivi === statut).length;
  }

  get nbRetard(): number {
    return this.recommandations.filter(r => r.enRetard).length;
  }

  get tauxRealisation(): number {
    if (!this.recommandations.length) return 0;
    return Math.round(this.compter(StatutSuiviRecommandation.REALISEE) * 100 / this.recommandations.length);
  }

  get unitesPresentes(): { code: string; libelle: string }[] {
    const m = new Map<string, string>();
    this.recommandations.forEach(r => m.set(r.codeUnite, r.libelleUnite));
    return [...m.entries()].map(([code, libelle]) => ({ code, libelle })).sort((a, b) => a.code.localeCompare(b.code));
  }

  get filtresActifs(): boolean {
    return !!(this.recherche || this.filtreStatut || this.filtrePriorite || this.filtreUnite);
  }

  basculerStatut(s: FiltreStatut): void {
    this.filtreStatut = this.filtreStatut === s ? '' : s;
    this.appliquerFiltres();
  }

  reinitialiserFiltres(): void {
    this.recherche = '';
    this.filtreStatut = '';
    this.filtrePriorite = '';
    this.filtreUnite = '';
    this.ouverte = null;
    this.appliquerFiltres();
  }

  appliquerFiltres(): void {
    const t = this.recherche.trim().toLowerCase();
    const ordrePriorite: Record<PrioriteRecommandation, number> = { HAUTE: 0, MOYENNE: 1, FAIBLE: 2 };
    this.filtrees = this.recommandations
      .filter(r => !t || [r.code, r.reference, r.mission, r.recommandation, r.constat, r.codeUnite, r.libelleUnite, r.responsable]
        .some(v => v?.toLowerCase().includes(t)))
      .filter(r => !this.filtreStatut || (this.filtreStatut === 'RETARD' ? r.enRetard : r.statutSuivi === this.filtreStatut))
      .filter(r => !this.filtrePriorite || r.priorite === this.filtrePriorite)
      .filter(r => !this.filtreUnite || r.codeUnite === this.filtreUnite)
      // En retard d'abord, puis par priorité, puis par échéance la plus proche
      .sort((a, b) => Number(b.enRetard) - Number(a.enRetard)
        || ordrePriorite[a.priorite] - ordrePriorite[b.priorite]
        || (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999'));
  }

  basculer(code: string): void {
    this.ouverte = this.ouverte === code ? null : code;
  }

  // ---------- Formulaire ----------

  private formVide(): Formulaire {
    return { reference: '', mission: '', dateRapport: '', constat: '', recommandation: '',
      priorite: '', codeUnite: '', responsable: '', echeance: '' };
  }

  ouvrirCreation(): void {
    this.enEdition = null;
    this.form = this.formVide();
    this.erreursForm = {};
    this.showForm = true;
  }

  ouvrirEdition(r: RecommandationExterneResponse): void {
    this.enEdition = r;
    this.form = {
      reference: r.reference ?? '', mission: r.mission, dateRapport: r.dateRapport ?? '',
      constat: r.constat ?? '', recommandation: r.recommandation, priorite: r.priorite,
      codeUnite: r.codeUnite, responsable: r.responsable ?? '', echeance: r.echeance ?? ''
    };
    this.erreursForm = {};
    this.showForm = true;
  }

  fermerForm(): void {
    this.showForm = false;
    this.enEdition = null;
  }

  private valider(): boolean {
    const e: Partial<Record<keyof Formulaire, string>> = {};
    if (!this.form.mission.trim()) e.mission = 'La mission ou le rapport est obligatoire';
    if (!this.form.recommandation.trim()) e.recommandation = 'La recommandation est obligatoire';
    if (!this.form.priorite) e.priorite = 'Choisissez une priorité';
    if (!this.form.codeUnite) e.codeUnite = 'Choisissez la structure chargée de la mise en œuvre';
    if (this.form.dateRapport && this.form.echeance && this.form.echeance < this.form.dateRapport) {
      e.echeance = 'L\'échéance ne peut pas précéder la date du rapport';
    }
    this.erreursForm = e;
    return Object.keys(e).length === 0;
  }

  enregistrer(): void {
    if (!this.valider()) return;
    const vide = (v: string) => v.trim() ? v.trim() : null;
    const req: RecommandationExterneRequest = {
      source: this.source.source,
      reference: vide(this.form.reference),
      mission: this.form.mission.trim(),
      dateRapport: this.form.dateRapport || null,
      constat: vide(this.form.constat),
      recommandation: this.form.recommandation.trim(),
      priorite: this.form.priorite as PrioriteRecommandation,
      codeUnite: this.form.codeUnite,
      responsable: vide(this.form.responsable),
      echeance: this.form.echeance || null
    };
    this.enregistrement = true;
    const modification = !!this.enEdition;
    const appel = this.enEdition ? this.service.modifier(this.enEdition.code, req) : this.service.creer(req);
    appel.subscribe({
      next: r => {
        this.enregistrement = false;
        this.fermerForm();
        Swal.fire({ title: modification ? 'Recommandation modifiée' : 'Recommandation enregistrée',
          text: r.code, icon: 'success', timer: 1500, showConfirmButton: false });
        this.charger();
      },
      error: err => {
        this.enregistrement = false;
        Swal.fire({ title: 'Erreur', text: err?.message || 'Enregistrement impossible', icon: 'error' });
        this.cdr.markForCheck();
      }
    });
  }

  supprimer(r: RecommandationExterneResponse): void {
    Swal.fire({
      title: 'Supprimer cette recommandation ?',
      text: `${r.code} — cette action est définitive.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler'
    }).then(res => {
      if (!res.isConfirmed) return;
      this.service.supprimer(r.code).subscribe({
        next: () => {
          Swal.fire({ title: 'Recommandation supprimée', icon: 'success', timer: 1200, showConfirmButton: false });
          this.charger();
        },
        error: err => Swal.fire({ title: 'Erreur', text: err?.message || 'Suppression impossible', icon: 'error' })
      });
    });
  }

  // ---------- Suivi ----------

  ouvrirSuivi(r: RecommandationExterneResponse): void {
    this.suiviCible = r;
    this.statutSuivi = r.statutSuivi ?? null;
    this.commentaire = r.commentaireSuivi ?? '';
    this.showSuivi = true;
  }

  fermerSuivi(): void {
    this.showSuivi = false;
    this.suiviCible = null;
  }

  enregistrerSuivi(): void {
    if (!this.suiviCible || !this.statutSuivi) return;
    this.service.suivi(this.suiviCible.code, { statutSuivi: this.statutSuivi, commentaire: this.commentaire.trim() || null })
      .subscribe({
        next: () => {
          this.fermerSuivi();
          Swal.fire({ title: 'Suivi enregistré', icon: 'success', timer: 1300, showConfirmButton: false });
          this.charger();
        },
        error: err => Swal.fire({ title: 'Erreur', text: err?.message || 'Impossible d\'enregistrer le suivi', icon: 'error' })
      });
  }

  // ---------- Import Excel ----------

  ouvrirImport(): void {
    this.showImport = true;
    this.fichier = null;
    this.rapport = null;
  }

  fermerImport(): void {
    this.showImport = false;
    this.fichier = null;
    this.rapport = null;
  }

  telechargerModele(): void {
    this.importService.modele(this.source.typeImport).subscribe({
      next: blob => this.telecharger(blob, `modele_recommandations_${this.source.slug}.xlsx`),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Modèle indisponible', icon: 'error' })
    });
  }

  onFichier(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fichier = input.files?.[0] ?? null;
    this.rapport = null;
    if (this.fichier) this.lancerImport(true);
    input.value = '';
  }

  /** Analyse (simulation) d'abord ; l'import réel n'est proposé que si aucune anomalie */
  lancerImport(simulation: boolean): void {
    if (!this.fichier) return;
    this.importEnCours = true;
    this.importService.importer(this.source.typeImport, this.fichier, simulation).subscribe({
      next: r => {
        this.rapport = r;
        this.importEnCours = false;
        if (!simulation && r.importees > 0) {
          this.fermerImport();
          Swal.fire({ title: 'Import terminé', text: `${r.importees} recommandation(s) importée(s).`, icon: 'success' });
          this.charger();
        }
        this.cdr.markForCheck();
      },
      error: e => {
        this.importEnCours = false;
        Swal.fire({ title: 'Fichier refusé', text: e?.message || 'Import impossible', icon: 'error' });
        this.cdr.markForCheck();
      }
    });
  }

  private telecharger(blob: Blob, nom: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }

  // ---------- Affichage ----------

  libelleStatut(s?: StatutSuiviRecommandation): string {
    switch (s) {
      case StatutSuiviRecommandation.NON_ENTAME: return 'Non entamée';
      case StatutSuiviRecommandation.EN_COURS: return 'En cours';
      case StatutSuiviRecommandation.REALISEE: return 'Réalisée';
      case StatutSuiviRecommandation.NON_REALISEE: return 'Non réalisée';
      default: return 'Non renseigné';
    }
  }

  classeStatut(s?: StatutSuiviRecommandation): string {
    switch (s) {
      case StatutSuiviRecommandation.EN_COURS: return 'bg-amber-50 text-amber-700 ring-amber-200';
      case StatutSuiviRecommandation.REALISEE: return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
      case StatutSuiviRecommandation.NON_REALISEE: return 'bg-red-50 text-red-700 ring-red-200';
      default: return 'bg-slate-50 text-slate-600 ring-slate-200';
    }
  }

  pointStatut(s?: StatutSuiviRecommandation): string {
    switch (s) {
      case StatutSuiviRecommandation.EN_COURS: return 'bg-amber-500';
      case StatutSuiviRecommandation.REALISEE: return 'bg-emerald-500';
      case StatutSuiviRecommandation.NON_REALISEE: return 'bg-red-500';
      default: return 'bg-slate-400';
    }
  }

  libellePriorite(p: PrioriteRecommandation): string {
    return PRIORITES_RECOMMANDATION.find(x => x.value === p)?.label ?? p;
  }

  classePriorite(p: PrioriteRecommandation): string {
    switch (p) {
      case 'HAUTE': return 'bg-red-600 text-white';
      case 'MOYENNE': return 'bg-amber-400 text-amber-950';
      default: return 'bg-sky-100 text-sky-800';
    }
  }

  bordurePriorite(p: PrioriteRecommandation): string {
    switch (p) {
      case 'HAUTE': return 'border-l-red-500';
      case 'MOYENNE': return 'border-l-amber-400';
      default: return 'border-l-sky-300';
    }
  }

  formatDate(d?: string): string {
    if (!d) return '—';
    return new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('fr-FR');
  }

  /** Délai restant avant l'échéance, tant que la recommandation n'est pas réalisée */
  delai(r: RecommandationExterneResponse): { texte: string; classe: string } | null {
    if (!r.echeance || r.statutSuivi === StatutSuiviRecommandation.REALISEE) return null;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const j = Math.round((new Date(r.echeance + 'T00:00:00').getTime() - auj.getTime()) / 86400000);
    if (j < 0) return { texte: `dépassée de ${-j} j`, classe: 'text-red-500' };
    if (j === 0) return { texte: 'aujourd\'hui', classe: 'text-amber-600' };
    return { texte: `dans ${j} j`, classe: j <= 30 ? 'text-amber-600' : 'text-slate-400' };
  }
}
