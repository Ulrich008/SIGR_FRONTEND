import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { SigrSwal as Swal } from '../../core/utils/sigr-swal';
import { RepertoireProcessusService } from '../../core/services/repertoire-processus.service';
import { RepertoireProcessusLigne } from '../../core/models/repertoire-processus.model';
import { AuthService } from '../../core/services/auth.service';
import { MinistereService } from '../../core/services/ministere.service';

/** Un répertoire (dossier) par ministère, affiché avant le tableau */
interface Dossier {
  code: string;
  nom: string;
  sigle?: string;
  nbUa: number;
  nbProcessus: number;
  nbRisques: number;
  nbCritiques: number;
}

type Onglet = 'processus' | 'risques';

/** Nature d'une colonne : ne change que la mise en forme, jamais le contenu */
type Genre = 'ua' | 'pilotage' | 'processus' | 'risque' | 'criticite';

interface Colonne {
  titre: string;
  valeur: (l: RepertoireProcessusLigne) => string | undefined;
  /** Les cellules identiques d'une même branche sont fusionnées (rowspan) */
  fusionnable: boolean;
  genre: Genre;
  /** Niveau hiérarchique (teinte de fond) : 1 UA principal, 2 UA parent, 3 direction */
  niveau?: 1 | 2 | 3;
}

interface Cellule {
  texte: string;
  rowspan: number;
  genre: Genre;
  niveau?: 1 | 2 | 3;
  /** Processus : libellé et type affichés séparément (badge) */
  libelle?: string;
  type?: string;
  /** Processus de pilotage : un élément par processus */
  elements?: string[];
  /** Criticité : rang de priorité (1 faible, 2 moyen, 3 critique) */
  rang?: number;
}

interface BlocStructure {
  structure: string;
  lignes: Cellule[][];
  nbUa: number;
  nbProcessus: number;
  nbRisques: number;
  nbCritiques: number;
}

/** Maquette : les UA sont désignées par leur sigle (code) */
function ua(code?: string): string | undefined {
  return code || undefined;
}

function processus(l: RepertoireProcessusLigne): string | undefined {
  if (!l.codeProcessus) return undefined;
  const type = l.typeProcessus === 'METIER' ? ' (métier)' : l.typeProcessus === 'SUPPORT' ? ' (support)' : l.typeProcessus === 'PILOTAGE' ? ' (pilotage)' : '';
  return `${l.libelleProcessus ?? ''}${type}`;
}

/** Colonnes de la maquette « Répertoire des Processus » */
const COLONNES_STRUCTURE: Colonne[] = [
  { titre: 'UA principal (SGM)', valeur: l => ua(l.codeUaPrincipale), fusionnable: true, genre: 'ua', niveau: 1 },
  { titre: 'Processus principal', valeur: l => l.processusPrincipal, fusionnable: true, genre: 'pilotage', niveau: 1 },
  { titre: 'UA parent (direction générale ou centrale)', valeur: l => ua(l.codeUaParent), fusionnable: true, genre: 'ua', niveau: 2 },
  { titre: 'Processus management', valeur: l => l.processusManagement, fusionnable: true, genre: 'pilotage', niveau: 2 },
  { titre: 'Directions opérationnelles', valeur: l => ua(l.codeDirection), fusionnable: true, genre: 'ua', niveau: 3 },
  { titre: 'Processus métiers ou support', valeur: processus, fusionnable: true, genre: 'processus' }
];

const LIBELLES_TYPE: Record<string, string> = { METIER: 'métier', SUPPORT: 'support', PILOTAGE: 'pilotage' };

/**
 * Répertoire des processus et répertoire synoptique des risques par
 * structure (observation INStaD n° 3), sur le modèle de la maquette :
 * UA principale > UA parent > directions opérationnelles > processus
 * (> risques et criticité résiduelle), avec génération Excel.
 */
@Component({
  standalone: true,
  selector: 'app-repertoire-processus',
  imports: [CommonModule, FormsModule, MainLayoutComponent, PageHeaderComponent],
  templateUrl: './repertoire-processus.component.html'
})
export class RepertoireProcessusComponent implements OnInit, OnDestroy {
  menuItems: MenuItem[];
  loading = false;
  generation = false;
  error: string | null = null;
  /** Ordre du document : synoptique des risques, puis répertoire des processus */
  onglet: Onglet = 'risques';
  recherche = '';

  /** Toutes les lignes reçues ; « toutes » ne garde que celles du ministère ouvert */
  private lignesBrutes: RepertoireProcessusLigne[] = [];
  private toutes: RepertoireProcessusLigne[] = [];
  blocs: BlocStructure[] = [];

  /** Répertoires disponibles (un par ministère) et répertoire ouvert */
  dossiers: Dossier[] = [];
  ouvert: Dossier | null = null;
  rechercheDossier = '';
  /** Tableaux déroulés (par structure) : repliés par défaut, un clic déroule le contenu */
  deplies = new Set<string>();
  private sub?: Subscription;

  readonly colonnesProcessus: Colonne[] = COLONNES_STRUCTURE;

  /** Colonnes de la maquette « Répertoire synoptique des risques par structure » */
  readonly colonnesRisques: Colonne[] = [
    ...COLONNES_STRUCTURE,
    { titre: 'Risques', valeur: l => l.libelleRisque, fusionnable: false, genre: 'risque' },
    { titre: 'Criticité (risques résiduels)', valeur: l => l.criticite, fusionnable: false, genre: 'criticite' }
  ];

  constructor(
    private menuService: MenuService,
    private service: RepertoireProcessusService,
    private ministereService: MinistereService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.charger();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  estDeplie(structure: string): boolean {
    // Pendant une recherche, les résultats sont affichés directement
    return this.deplies.has(structure) || !!this.recherche.trim();
  }

  basculer(structure: string): void {
    if (this.deplies.has(structure)) this.deplies.delete(structure);
    else this.deplies.add(structure);
  }

  toutDeplier(deplier: boolean): void {
    this.deplies = new Set(deplier ? this.blocs.map(b => b.structure) : []);
  }

  get dossiersFiltres(): Dossier[] {
    const t = this.rechercheDossier.trim().toLowerCase();
    return !t ? this.dossiers : this.dossiers.filter(d =>
      [d.code, d.nom, d.sigle].some(v => v?.toLowerCase().includes(t)));
  }

  /** Ouvre le répertoire d'un ministère (l'URL garde la sélection) */
  ouvrir(d: Dossier): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { ministere: d.code } });
  }

  fermer(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  private appliquerSelection(code: string | null): void {
    this.ouvert = code ? this.dossiers.find(d => d.code === code) ?? null : null;
    this.toutes = this.ouvert ? this.lignesBrutes.filter(l => l.codeMinistere === this.ouvert!.code) : this.lignesBrutes;
    this.recherche = '';
    this.construire();
  }

  private compter(ls: RepertoireProcessusLigne[]): Omit<Dossier, 'code' | 'nom' | 'sigle'> {
    return {
      nbUa: new Set(ls.flatMap(l => [l.codeUaPrincipale, l.codeUaParent, l.codeDirection]).filter(Boolean)).size,
      nbProcessus: new Set(ls.filter(l => l.codeProcessus).map(l => l.codeProcessus)).size,
      nbRisques: new Set(ls.filter(l => l.codeRisque).map(l => l.codeRisque)).size,
      nbCritiques: new Set(ls.filter(l => l.rangPriorite === 3).map(l => l.codeRisque)).size
    };
  }

  /**
   * Un dossier par ministère présent dans le répertoire ; le super admin
   * voit aussi les ministères qui n'ont encore aucun processus.
   */
  private construireDossiers(ministeres: { code: string; nom: string; sigle?: string }[]): void {
    const parCode = new Map<string, Dossier>();
    if (this.authService.hasAnyRole(['SUPER_ADMIN'])) {
      ministeres.forEach(m => parCode.set(m.code, { code: m.code, nom: m.nom, sigle: m.sigle, ...this.compter([]) }));
    }
    const codes = [...new Set(this.lignesBrutes.map(l => l.codeMinistere).filter((c): c is string => !!c))];
    codes.forEach(code => {
      const ls = this.lignesBrutes.filter(l => l.codeMinistere === code);
      const m = ministeres.find(x => x.code === code);
      parCode.set(code, { code, nom: m?.nom || ls[0]?.nomMinistere || code, sigle: m?.sigle, ...this.compter(ls) });
    });
    this.dossiers = [...parCode.values()].sort((a, b) =>
      (b.nbProcessus > 0 ? 1 : 0) - (a.nbProcessus > 0 ? 1 : 0) || a.nom.localeCompare(b.nom));
  }

  /** Effectifs affichés sur les onglets */
  get nbLignesRisques(): number {
    return new Set(this.toutes.filter(l => l.codeRisque).map(l => l.codeRisque)).size;
  }

  get nbLignesProcessus(): number {
    return this.dedoublonnerParProcessus(this.toutes).filter(l => l.codeProcessus).length;
  }

  /** Teinte de fond d'une colonne selon son niveau hiérarchique */
  fondNiveau(niveau?: number): string {
    switch (niveau) {
      case 1: return 'bg-slate-50';
      case 2: return 'bg-emerald-50/50';
      case 3: return 'bg-sky-50/50';
      default: return 'bg-white';
    }
  }

  puceUa(niveau?: number): string {
    switch (niveau) {
      case 1: return 'bg-slate-800 text-white';
      case 2: return 'bg-emerald-600 text-white';
      default: return 'bg-sky-600 text-white';
    }
  }

  classeCriticite(rang?: number): string {
    switch (rang) {
      case 3: return 'bg-red-50 text-red-700 ring-red-200';
      case 2: return 'bg-amber-50 text-amber-700 ring-amber-200';
      case 1: return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
      default: return 'bg-slate-50 text-slate-500 ring-slate-200';
    }
  }

  pointCriticite(rang?: number): string {
    switch (rang) {
      case 3: return 'bg-red-500';
      case 2: return 'bg-amber-500';
      case 1: return 'bg-emerald-500';
      default: return 'bg-slate-400';
    }
  }

  classeType(type?: string): string {
    return type === 'support' ? 'bg-violet-50 text-violet-700 ring-violet-200'
      : type === 'pilotage' ? 'bg-slate-100 text-slate-700 ring-slate-200'
      : 'bg-blue-50 text-blue-700 ring-blue-200';
  }

  get colonnes(): Colonne[] {
    return this.onglet === 'processus' ? this.colonnesProcessus : this.colonnesRisques;
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    forkJoin({
      lignes: this.service.lignes(),
      ministeres: this.ministereService.getAll().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ lignes, ministeres }) => {
        this.lignesBrutes = lignes;
        this.construireDossiers(ministeres);
        this.loading = false;
        this.sub?.unsubscribe();
        this.sub = this.route.queryParamMap.subscribe(p => this.appliquerSelection(p.get('ministere')));
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger le répertoire';
        this.cdr.detectChanges();
      }
    });
  }

  choisirOnglet(o: Onglet): void {
    this.onglet = o;
    this.construire();
  }

  construire(): void {
    const terme = this.recherche.trim().toLowerCase();
    let lignes = this.onglet === 'processus'
      ? this.dedoublonnerParProcessus(this.toutes)
      : this.toutes.filter(l => !!l.codeRisque);

    if (terme) {
      lignes = lignes.filter(l => this.colonnes.some(c => (c.valeur(l) ?? '').toLowerCase().includes(terme)));
    }

    const parStructure = new Map<string, RepertoireProcessusLigne[]>();
    lignes.forEach(l => {
      const cle = l.nomMinistere || 'Structure non renseignée';
      parStructure.set(cle, [...(parStructure.get(cle) ?? []), l]);
    });

    this.blocs = [...parStructure.entries()].map(([structure, ls]) => ({
      structure,
      lignes: this.fusionner(ls, this.colonnes),
      ...this.compter(ls)
    }));
    this.cdr.detectChanges();
  }

  /** Répertoire des processus : une ligne par processus métier / support (sans le détail des risques) */
  private dedoublonnerParProcessus(lignes: RepertoireProcessusLigne[]): RepertoireProcessusLigne[] {
    const vues = new Set<string>();
    return lignes.filter(l => {
      if (l.typeProcessus === 'PILOTAGE') return false;
      const cle = `${l.codeUaPrincipale}|${l.codeUaParent}|${l.codeDirection}|${l.codeProcessus}`;
      if (vues.has(cle)) return false;
      vues.add(cle);
      return true;
    });
  }

  /**
   * Cellules avec rowspan : une cellule fusionne avec la suivante si sa
   * valeur et celles de toutes les colonnes fusionnables à sa gauche sont
   * identiques (même branche de la hiérarchie). rowspan 0 = cellule masquée.
   */
  private fusionner(lignes: RepertoireProcessusLigne[], colonnes: Colonne[]): Cellule[][] {
    const valeurs = lignes.map(l => colonnes.map(c => c.valeur(l) ?? ''));
    const cellules: Cellule[][] = lignes.map((l, i) => colonnes.map((c, j) => ({
      texte: valeurs[i][j],
      rowspan: 1,
      genre: c.genre,
      niveau: c.niveau,
      libelle: c.genre === 'processus' ? l.libelleProcessus : undefined,
      type: c.genre === 'processus' && l.typeProcessus ? LIBELLES_TYPE[l.typeProcessus] : undefined,
      elements: c.genre === 'pilotage' && valeurs[i][j] ? valeurs[i][j].split('\n') : undefined,
      rang: c.genre === 'criticite' ? l.rangPriorite : undefined
    })));

    colonnes.forEach((col, j) => {
      if (!col.fusionnable) return;
      let i = 0;
      while (i < lignes.length) {
        let k = i + 1;
        while (k < lignes.length && this.memeBranche(colonnes, valeurs[i], valeurs[k], j)) k++;
        cellules[i][j].rowspan = k - i;
        for (let m = i + 1; m < k; m++) cellules[m][j].rowspan = 0;
        i = k;
      }
    });
    return cellules;
  }

  private memeBranche(colonnes: Colonne[], a: string[], b: string[], jusqua: number): boolean {
    for (let c = 0; c <= jusqua; c++) {
      if (colonnes[c].fusionnable && a[c] !== b[c]) return false;
    }
    return true;
  }

  /** Génère le répertoire Excel du ministère ouvert (ou de celui du dossier cliqué) */
  generer(dossier: Dossier | null = this.ouvert, event?: Event): void {
    event?.stopPropagation();
    this.generation = true;
    this.service.exportExcel(dossier?.code).subscribe({
      next: blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = dossier ? `repertoire-processus_${(dossier.sigle || dossier.code).toLowerCase()}.xlsx` : 'repertoire-processus.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        this.generation = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.generation = false;
        Swal.fire({ title: 'Génération impossible', text: err?.message || 'Erreur inattendue', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }
}
