import {
  AfterViewInit, ChangeDetectorRef, Component, ElementRef, Inject, Input, OnChanges, OnDestroy, PLATFORM_ID, ViewChild
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ImageReferentielService } from '../../core/services/image-referentiel.service';

export interface GrapheMinistere { code: string; nom: string; sigle?: string; }
export interface GrapheUnite { id: string; code: string; libelle: string; codeMinistere: string; idUniteParent?: string; typeUniteLibelle?: string; }
export interface GrapheAgent { matricule: string; nom: string; prenoms: string; codeUnite?: string; codeMinistere?: string; libelleProfil?: string; }

type TypeNoeud = 'racine' | 'ministere' | 'unite' | 'agent';

interface Noeud {
  id: string;
  type: TypeNoeud;
  libelle: string;       // affiché sur le graphe
  titre: string;         // nom complet
  sousTitre: string;
  couleur: string;
  r: number;
  x: number; y: number; vx: number; vy: number;
  fx: number | null; fy: number | null;
  nbAgents: number;
  nbUnites: number;
  ministere?: string;
  /** Logo (ministère) ou photo (agent), une fois chargé */
  image?: HTMLImageElement;
  imageUrl?: string;
  initiales: string;
  /** Instant (ms après la construction) où le nœud commence à apparaître */
  delai: number;
}

interface Lien { a: Noeud; b: Noeud; longueur: number; force: number; phase: number; }

/** Durée d'apparition d'un nœud (ms) */
const DUREE_APPARITION = 520;
/** Au-delà, les flux ne parcourent plus les liens vers les agents (fluidité) */
const MAX_LIENS_ANIMES = 260;

/** Courbe « ease-out-back » : léger rebond en fin d'apparition */
function rebond(t: number): number {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Au-delà, les agents sont masqués par défaut pour garder un graphe lisible */
const SEUIL_AGENTS_AFFICHES = 350;

/** Teintes des ministères (distinctes, lisibles sur fond clair) */
const PALETTE = ['#059669', '#2563eb', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#dc2626', '#4f46e5', '#ca8a04', '#0d9488', '#9333ea'];

/**
 * Graphe de l'organisation (tableau de bord du super administrateur) :
 * ministères, unités administratives (reliées à leur unité parente) et
 * agents, reliés comme un arbre et disposés par une simulation de forces.
 * Glisser un nœud le déplace, glisser le fond déplace la vue, la molette
 * zoome ; survol = voisins mis en évidence, clic = fiche à droite.
 * Dessin sur canevas, sans bibliothèque ni connexion Internet.
 */
@Component({
  standalone: true,
  selector: 'app-graphe-organisation',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="grid gap-4 lg:grid-cols-[1fr_260px]">
      <!-- Graphe -->
      <div class="relative overflow-hidden rounded-2xl border border-slate-200 shadow-inner">
        <canvas #canevas class="block h-[320px] w-full touch-none" [style.cursor]="curseur"
          (mousedown)="appui($event)" (mousemove)="deplacement($event)" (mouseup)="relache($event)" (mouseleave)="sortie()"
          (wheel)="molette($event)" (dblclick)="recentrer()"
          role="img" aria-label="Graphe des ministères, unités administratives et agents"></canvas>

        <!-- Info-bulle -->
        <div *ngIf="survol && survol !== selection" class="pointer-events-none absolute z-10 max-w-[240px] rounded-xl bg-slate-900/95 px-3 py-2 text-xs text-white shadow-lg"
             [style.left.px]="bulleX" [style.top.px]="bulleY">
          <div class="flex items-center gap-2">
            <img *ngIf="survol.imageUrl" [src]="survol.imageUrl" alt="" class="h-9 w-9 flex-shrink-0 bg-white"
              [class.rounded-full]="survol.type === 'agent'" [class.object-cover]="survol.type === 'agent'"
              [class.rounded-lg]="survol.type !== 'agent'" [class.object-contain]="survol.type !== 'agent'" [class.p-0.5]="survol.type !== 'agent'" />
            <div class="min-w-0">
              <p class="font-semibold">{{ survol.titre }}</p>
              <p class="mt-0.5 text-slate-300">{{ survol.sousTitre }}</p>
            </div>
          </div>
        </div>

        <!-- Commandes -->
        <div class="absolute left-3 top-3 flex flex-col overflow-hidden rounded-xl bg-white/95 shadow ring-1 ring-slate-200">
          <button type="button" (click)="zoomer(1.3)" class="h-8 w-8 text-lg font-semibold text-slate-700 hover:bg-slate-100" title="Zoomer" aria-label="Zoomer">+</button>
          <button type="button" (click)="zoomer(1 / 1.3)" class="h-8 w-8 border-t border-slate-200 text-lg font-semibold text-slate-700 hover:bg-slate-100" title="Dézoomer" aria-label="Dézoomer">−</button>
          <button type="button" (click)="recentrer()" class="h-8 w-8 border-t border-slate-200 text-slate-700 hover:bg-slate-100" title="Recentrer" aria-label="Recentrer">
            <svg xmlns="http://www.w3.org/2000/svg" class="mx-auto h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
          </button>
          <button type="button" (click)="basculerAnimation()" class="h-8 w-8 border-t border-slate-200 hover:bg-slate-100"
            [class.text-emerald-600]="animation" [class.text-slate-400]="!animation"
            [title]="titreAnimation" [attr.aria-pressed]="animation" aria-label="Animation du graphe">
            <svg *ngIf="animation" xmlns="http://www.w3.org/2000/svg" class="mx-auto h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
            <svg *ngIf="!animation" xmlns="http://www.w3.org/2000/svg" class="mx-auto h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>
          </button>
        </div>
        <p class="pointer-events-none absolute bottom-2 left-3 text-[11px] text-slate-400">Glisser pour déplacer · molette pour zoomer · double-clic pour recentrer</p>
      </div>

      <!-- Panneau -->
      <aside class="flex flex-col gap-2.5 lg:h-[320px] lg:overflow-y-auto lg:pr-1">
        <div class="grid grid-cols-3 gap-2">
          <div class="rounded-2xl bg-slate-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Ministères</p>
            <p class="text-lg font-bold text-slate-900">{{ ministeres.length }}</p>
          </div>
          <div class="rounded-2xl bg-slate-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Unités</p>
            <p class="text-lg font-bold text-slate-900">{{ unites.length }}</p>
          </div>
          <div class="rounded-2xl bg-slate-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Agents</p>
            <p class="text-lg font-bold text-slate-900">{{ agents.length }}</p>
          </div>
        </div>

        <!-- Filtres -->
        <div class="space-y-2 rounded-2xl border border-slate-200 p-3">
          <select [(ngModel)]="filtreMinistere" (ngModelChange)="construire()" aria-label="Ministère affiché"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none">
            <option value="">Tous les ministères</option>
            <option *ngFor="let m of ministeresTries" [value]="m.code">{{ m.sigle || m.code }} — {{ m.nom }}</option>
          </select>
          <label class="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" [(ngModel)]="avecAgents" (ngModelChange)="construire()" class="h-4 w-4 accent-emerald-600" />
            Afficher les agents
          </label>
          <div class="relative">
            <input [(ngModel)]="recherche" (ngModelChange)="chercher()" type="text" placeholder="Rechercher un ministère, une unité, un agent..."
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none" />
            <ul *ngIf="resultats.length" class="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
              <li *ngFor="let n of resultats">
                <button type="button" (click)="allerA(n)" class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-emerald-50">
                  <span class="h-2.5 w-2.5 flex-shrink-0 rounded-full" [style.background]="n.couleur"></span>
                  <span class="min-w-0 flex-1 truncate">{{ n.titre }}</span>
                  <span class="flex-shrink-0 text-[10px] uppercase text-slate-400">{{ libelleType[n.type] }}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        <!-- Fiche du nœud sélectionné -->
        <div class="rounded-2xl border border-slate-200 p-3">
          <ng-container *ngIf="selection as n; else invite">
            <div class="flex items-center gap-2">
              <span class="h-3 w-3 rounded-full" [style.background]="n.couleur"></span>
              <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{{ libelleType[n.type] }}</span>
            </div>
            <img *ngIf="n.imageUrl" [src]="n.imageUrl" [alt]="n.titre" class="mt-2 h-16 w-16 bg-white ring-1 ring-slate-200"
              [class.rounded-full]="n.type === 'agent'" [class.object-cover]="n.type === 'agent'"
              [class.rounded-xl]="n.type !== 'agent'" [class.object-contain]="n.type !== 'agent'" [class.p-1]="n.type !== 'agent'" />
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ n.titre }}</p>
            <p class="text-xs text-slate-500">{{ n.sousTitre }}</p>
            <div *ngIf="n.type !== 'agent'" class="mt-3 grid grid-cols-2 gap-2 text-center">
              <div class="rounded-xl bg-emerald-50 p-2">
                <p class="text-lg font-bold text-emerald-700">{{ n.nbUnites }}</p>
                <p class="text-[11px] text-slate-500">{{ n.type === 'unite' ? 'sous-unités' : 'unités' }}</p>
              </div>
              <div class="rounded-xl bg-emerald-50 p-2">
                <p class="text-lg font-bold text-emerald-700">{{ n.nbAgents }}</p>
                <p class="text-[11px] text-slate-500">agents</p>
              </div>
            </div>
            <p class="mt-3 text-xs text-slate-500">{{ voisinsSelection }} élément{{ voisinsSelection > 1 ? 's' : '' }} relié{{ voisinsSelection > 1 ? 's' : '' }} directement.</p>
          </ng-container>
          <ng-template #invite>
            <p class="text-sm text-slate-500">Cliquez sur un élément du graphe pour afficher sa fiche et mettre en évidence ses liens.</p>
          </ng-template>
        </div>

        <!-- Légende -->
        <details class="text-[11px] text-slate-500">
          <summary class="cursor-pointer select-none font-semibold text-slate-600">Légende</summary>
          <div class="mt-1.5 space-y-1.5">
          <p class="flex items-center gap-2"><span class="h-3.5 w-3.5 rounded-full bg-slate-800"></span> Ensemble des ministères</p>
          <p class="flex items-center gap-2"><span class="h-3 w-3 rounded-full bg-emerald-600"></span> Ministère : son logo, sinon son sigle</p>
          <p class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-emerald-400"></span> Unité administrative, reliée à son unité parente</p>
          <p class="flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-emerald-300"></span> Agent : sa photo, sinon ses initiales</p>
          <p>La taille d'un nœud suit son nombre d'agents.</p>
          </div>
        </details>
        <p *ngIf="agentsMasquesParDefaut" class="text-[11px] text-amber-700">Agents masqués par défaut ({{ agents.length }}) pour garder le graphe lisible : filtrez un ministère puis cochez « Afficher les agents ».</p>
      </aside>
    </div>
  `,
  styles: [':host { display: block; }']
})
export class GrapheOrganisationComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() ministeres: GrapheMinistere[] = [];
  @Input() unites: GrapheUnite[] = [];
  @Input() agents: GrapheAgent[] = [];
  @ViewChild('canevas', { static: true }) canevasRef!: ElementRef<HTMLCanvasElement>;

  readonly libelleType: Record<TypeNoeud, string> = { racine: 'Ensemble', ministere: 'Ministère', unite: 'Unité administrative', agent: 'Agent' };

  filtreMinistere = '';
  avecAgents = true;
  agentsMasquesParDefaut = false;
  recherche = '';
  resultats: Noeud[] = [];
  ministeresTries: GrapheMinistere[] = [];

  survol: Noeud | null = null;
  selection: Noeud | null = null;
  voisinsSelection = 0;
  bulleX = 0;
  bulleY = 0;
  curseur = 'grab';

  private noeuds: Noeud[] = [];
  private liens: Lien[] = [];
  private voisins = new Map<string, Set<string>>();
  private ctx!: CanvasRenderingContext2D;
  private largeur = 0;
  private hauteur = 0;
  private dpr = 1;
  private vue = { k: 1, x: 0, y: 0 };
  private alpha = 1;
  private anim = 0;
  private observateur?: ResizeObserver;
  private navigateur: boolean;
  private choixAgentsFait = false;

  // Animation : apparition en cascade, flux sur les liens, pulsation
  animation = true;
  private mouvementReduit = false;
  private debutApparition = 0;
  private finApparition = 0;
  private maintenant = 0;
  private enVue = true;
  private observateurVue?: IntersectionObserver;

  // Interactions
  private glisse: Noeud | null = null;
  private panoramique: { x: number; y: number; vx: number; vy: number } | null = null;
  private aBouge = false;

  /** Clés ayant un logo / une photo (chargées une fois) */
  private logos = new Set<string>();
  private photos = new Set<string>();
  private imagesChargees = new Map<string, HTMLImageElement>();

  constructor(private cdr: ChangeDetectorRef, private images: ImageReferentielService, @Inject(PLATFORM_ID) platformId: object) {
    this.navigateur = isPlatformBrowser(platformId);
    if (this.navigateur) {
      // Respecte le réglage système « réduire les animations »
      this.mouvementReduit = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      this.animation = !this.mouvementReduit;
    }
  }

  ngOnChanges(): void {
    this.ministeresTries = [...this.ministeres].sort((a, b) => (a.sigle || a.code).localeCompare(b.sigle || b.code));
    // Choix par défaut fait une seule fois, à l'arrivée des données
    if (!this.choixAgentsFait && this.agents.length) {
      this.choixAgentsFait = true;
      this.agentsMasquesParDefaut = this.agents.length > SEUIL_AGENTS_AFFICHES;
      this.avecAgents = !this.agentsMasquesParDefaut;
    }
    if (this.ctx) this.construire();
  }

  ngAfterViewInit(): void {
    if (!this.navigateur) return;
    const c = this.canevasRef.nativeElement;
    this.ctx = c.getContext('2d')!;
    this.observateur = new ResizeObserver(() => this.redimensionner());
    this.observateur.observe(c);
    // Hors de l'écran, l'animation continue est suspendue (économie de CPU)
    this.observateurVue = new IntersectionObserver(e => {
      this.enVue = e[0]?.isIntersecting ?? true;
      if (this.enVue) this.demarrerBoucle();
    });
    this.observateurVue.observe(c);
    this.redimensionner();
    this.construire();
    // Quels ministères ont un logo, quels agents ont une photo : puis on redessine avec les images
    forkJoin({
      logos: this.images.listerCles('ministeres').pipe(catchError(() => of([] as string[]))),
      photos: this.images.listerCles('agents').pipe(catchError(() => of([] as string[])))
    }).subscribe(r => {
      this.logos = new Set(r.logos);
      this.photos = new Set(r.photos);
      this.noeuds.forEach(n => {
        if (n.type === 'ministere') this.attacherImage(n, 'ministeres', n.id.slice(2));
        if (n.type === 'agent') this.attacherImage(n, 'agents', n.id.slice(2));
      });
    });
  }

  /** Charge le logo / la photo du nœud s'il en a un, puis redessine */
  private attacherImage(n: Noeud, categorie: 'ministeres' | 'agents', cle: string): void {
    const existe = categorie === 'ministeres' ? this.logos.has(cle) : this.photos.has(cle);
    if (!existe) return;
    const k = `${categorie}:${cle}`;
    const deja = this.imagesChargees.get(k);
    if (deja) { n.image = deja; n.imageUrl = deja.src; return; }
    this.images.url(categorie, cle).subscribe(url => {
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        this.imagesChargees.set(k, img);
        // Le graphe a pu être reconstruit entre-temps : on rattache au nœud courant
        const courant = this.noeuds.find(x => x.id === n.id) || n;
        courant.image = img;
        courant.imageUrl = url;
        this.dessiner();
      };
      img.src = url;
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.anim);
    this.anim = 0;
    this.observateur?.disconnect();
    this.observateurVue?.disconnect();
  }

  // ================= CONSTRUCTION DU GRAPHE =================

  construire(): void {
    if (!this.ctx) return;
    const noeuds: Noeud[] = [];
    const liens: Lien[] = [];
    const parId = new Map<string, Noeud>();
    const ajouter = (n: Noeud) => { noeuds.push(n); parId.set(n.id, n); return n; };
    const relier = (a: Noeud, b: Noeud, longueur: number, force: number) => liens.push({ a, b, longueur, force, phase: Math.random() });

    const ministeres = this.filtreMinistere ? this.ministeres.filter(m => m.code === this.filtreMinistere) : this.ministeres;
    const codesMin = new Set(ministeres.map(m => m.code));
    const unites = this.unites.filter(u => codesMin.has(u.codeMinistere));
    const agents = this.avecAgents ? this.agents.filter(a => a.codeMinistere && codesMin.has(a.codeMinistere)) : [];

    // Comptages
    const agentsParUnite = new Map<string, number>();
    const agentsParMinistere = new Map<string, number>();
    this.agents.forEach(a => {
      if (a.codeUnite) agentsParUnite.set(a.codeUnite, (agentsParUnite.get(a.codeUnite) || 0) + 1);
      if (a.codeMinistere) agentsParMinistere.set(a.codeMinistere, (agentsParMinistere.get(a.codeMinistere) || 0) + 1);
    });
    const unitesParMinistere = new Map<string, number>();
    const enfantsParUnite = new Map<string, number>();
    this.unites.forEach(u => {
      unitesParMinistere.set(u.codeMinistere, (unitesParMinistere.get(u.codeMinistere) || 0) + 1);
      if (u.idUniteParent) enfantsParUnite.set(u.idUniteParent, (enfantsParUnite.get(u.idUniteParent) || 0) + 1);
    });
    const maxMin = Math.max(1, ...ministeres.map(m => agentsParMinistere.get(m.code) || 0));
    const maxUnite = Math.max(1, ...unites.map(u => agentsParUnite.get(u.code) || 0));

    // Racine (seulement en vue d'ensemble)
    const racine = this.filtreMinistere ? null : ajouter(this.noeud('racine', 'racine', 'Ministères', 'Ensemble des ministères',
      `${this.ministeres.length} ministères · ${this.agents.length} agents`, '#1e293b', 22, this.agents.length, this.ministeres.length));

    // Ministères, disposés en cercle autour de la racine
    const couleurMin = new Map<string, string>();
    this.ministeresTries.forEach((m, i) => couleurMin.set(m.code, PALETTE[i % PALETTE.length]));
    ministeres.forEach((m, i) => {
      const nbA = agentsParMinistere.get(m.code) || 0;
      const n = ajouter(this.noeud(`m:${m.code}`, 'ministere', m.sigle || m.code, m.nom,
        `${unitesParMinistere.get(m.code) || 0} unités · ${nbA} agents`, couleurMin.get(m.code)!,
        17 + 11 * Math.sqrt(nbA / maxMin), nbA, unitesParMinistere.get(m.code) || 0, m.code));
      n.initiales = (m.sigle || m.code).slice(0, 4).toUpperCase();
      this.attacherImage(n, 'ministeres', m.code);
      const angle = (2 * Math.PI * i) / Math.max(1, ministeres.length);
      const rayon = racine ? 260 : 0;
      n.x = Math.cos(angle) * rayon; n.y = Math.sin(angle) * rayon;
      n.delai = 120 + i * (500 / Math.max(1, ministeres.length));
      if (racine) relier(racine, n, 190, 0.7);
    });

    // Unités administratives : reliées à leur parente, sinon à leur ministère
    const uniteParId = new Map<string, Noeud>();
    unites.forEach(u => {
      const nbA = agentsParUnite.get(u.code) || 0;
      const n = ajouter(this.noeud(`u:${u.id}`, 'unite', u.code, u.libelle,
        `${u.typeUniteLibelle ? u.typeUniteLibelle + ' · ' : ''}${nbA} agents`, this.eclaircir(couleurMin.get(u.codeMinistere) || '#64748b', 0.3),
        5 + 7 * Math.sqrt(nbA / maxUnite), nbA, enfantsParUnite.get(u.id) || 0, u.codeMinistere));
      uniteParId.set(u.id, n);
    });
    unites.forEach(u => {
      const n = uniteParId.get(u.id)!;
      const parent = (u.idUniteParent && uniteParId.get(u.idUniteParent)) || parId.get(`m:${u.codeMinistere}`);
      if (!parent) return;
      relier(parent, n, parent.type === 'ministere' ? 75 : 50, 0.9);
      n.delai = parent.delai + 260 + Math.random() * 260;
      n.x = parent.x + (Math.random() - 0.5) * 80; n.y = parent.y + (Math.random() - 0.5) * 80;
    });

    // Agents : feuilles de leur unité (ou du ministère)
    const uniteParCode = new Map<string, Noeud>();
    unites.forEach(u => uniteParCode.set(u.code, uniteParId.get(u.id)!));
    agents.forEach(a => {
      const parent = (a.codeUnite && uniteParCode.get(a.codeUnite)) || parId.get(`m:${a.codeMinistere}`);
      if (!parent) return;
      const n = ajouter(this.noeud(`a:${a.matricule}`, 'agent', '', `${a.prenoms} ${a.nom}`.trim(),
        `${a.matricule}${a.libelleProfil ? ' · ' + a.libelleProfil : ''}`, this.eclaircir(couleurMin.get(a.codeMinistere!) || '#64748b', 0.55),
        6, 0, 0, a.codeMinistere));
      n.initiales = ((a.prenoms || '').charAt(0) + (a.nom || '').charAt(0)).toUpperCase();
      this.attacherImage(n, 'agents', a.matricule);
      relier(parent, n, 34, 1);
      n.delai = parent.delai + 220 + Math.random() * 380;
      n.x = parent.x + (Math.random() - 0.5) * 40; n.y = parent.y + (Math.random() - 0.5) * 40;
    });

    this.noeuds = noeuds;
    this.liens = liens;
    this.voisins.clear();
    liens.forEach(l => {
      if (!this.voisins.has(l.a.id)) this.voisins.set(l.a.id, new Set());
      if (!this.voisins.has(l.b.id)) this.voisins.set(l.b.id, new Set());
      this.voisins.get(l.a.id)!.add(l.b.id);
      this.voisins.get(l.b.id)!.add(l.a.id);
    });
    this.selection = null;
    this.survol = null;
    this.resultats = [];
    this.recherche = '';

    // Pré-calcul hors écran pour un affichage déjà stable, puis animation
    this.alpha = 1;
    for (let i = 0; i < 120; i++) this.pas();
    this.recentrer(false);
    this.debutApparition = performance.now();
    this.finApparition = this.animation
      ? Math.max(0, ...noeuds.map(n => n.delai)) + DUREE_APPARITION
      : 0;
    this.relancer(0.3);
    this.cdr.detectChanges();
  }

  private noeud(id: string, type: TypeNoeud, libelle: string, titre: string, sousTitre: string, couleur: string,
                r: number, nbAgents: number, nbUnites: number, ministere?: string): Noeud {
    return { id, type, libelle, titre, sousTitre, couleur, r, x: (Math.random() - 0.5) * 50, y: (Math.random() - 0.5) * 50,
      vx: 0, vy: 0, fx: null, fy: null, nbAgents, nbUnites, ministere, initiales: '', delai: 0 };
  }

  // ================= SIMULATION DE FORCES =================

  private relancer(alpha = 0.5): void {
    this.alpha = Math.max(this.alpha, alpha);
    this.demarrerBoucle();
  }

  /**
   * Boucle d'affichage unique : tourne tant que la simulation bouge, que
   * l'apparition est en cours ou que l'animation continue est active
   * (et le graphe visible). S'arrête seule sinon.
   */
  private demarrerBoucle(): void {
    if (this.anim || !this.ctx) return;
    const boucle = () => {
      const simulation = this.alpha > 0.004 || !!this.glisse;
      if (simulation) this.pas();
      this.dessiner();
      const apparition = performance.now() - this.debutApparition < this.finApparition;
      const continu = this.animation && this.enVue && !document.hidden;
      this.anim = simulation || apparition || continu ? requestAnimationFrame(boucle) : 0;
    };
    this.anim = requestAnimationFrame(boucle);
  }

  get titreAnimation(): string {
    return this.animation ? "Arrêter l'animation" : 'Animer le graphe';
  }

  basculerAnimation(): void {
    this.animation = !this.animation;
    if (this.animation) this.demarrerBoucle();
    else this.dessiner();
  }

  /** Avancement de l'apparition d'un nœud, de 0 (absent) à ~1 (rebond compris) */
  private echelle(n: Noeud): number {
    if (!this.finApparition) return 1;
    const t = (this.maintenant - this.debutApparition - n.delai) / DUREE_APPARITION;
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return rebond(t);
  }

  private pas(): void {
    const ns = this.noeuds;
    const a = this.alpha;
    // Répulsion entre nœuds (avec anti-chevauchement)
    for (let i = 0; i < ns.length; i++) {
      const p = ns[i];
      for (let j = i + 1; j < ns.length; j++) {
        const q = ns[j];
        let dx = q.x - p.x, dy = q.y - p.y;
        let d2 = dx * dx + dy * dy;
        if (d2 > 160000) continue; // au-delà de 400 px, effet négligeable
        if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        const charge = (p.type === 'agent' || q.type === 'agent' ? 60 : 420) * a / d2;
        let fx = dx * charge, fy = dy * charge;
        const min = p.r + q.r + 3;
        if (d < min) { const c = (min - d) / d * 0.5; fx += dx * c; fy += dy * c; }
        p.vx -= fx; p.vy -= fy; q.vx += fx; q.vy += fy;
      }
    }
    // Liens (ressorts)
    for (const l of this.liens) {
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = ((d - l.longueur) / d) * l.force * a * 0.5;
      l.a.vx += dx * k; l.a.vy += dy * k;
      l.b.vx -= dx * k; l.b.vy -= dy * k;
    }
    // Centrage léger, frottement, intégration
    for (const n of ns) {
      n.vx -= n.x * 0.002 * a; n.vy -= n.y * 0.002 * a;
      if (n.fx !== null) { n.x = n.fx; n.vx = 0; } else { n.vx *= 0.6; n.x += n.vx; }
      if (n.fy !== null) { n.y = n.fy; n.vy = 0; } else { n.vy *= 0.6; n.y += n.vy; }
    }
    this.alpha *= 0.985;
  }

  // ================= DESSIN =================

  private redimensionner(): void {
    const c = this.canevasRef.nativeElement;
    const r = c.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.largeur = r.width; this.hauteur = r.height;
    c.width = Math.round(r.width * this.dpr);
    c.height = Math.round(r.height * this.dpr);
    // La zone a changé de taille (premier affichage, fenêtre, panneau) : on recadre
    this.recentrer(false);
    this.dessiner();
  }

  private dessiner(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { k, x, y } = this.vue;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.dessinerFond(k, x, y);
    ctx.translate(this.largeur / 2 + x, this.hauteur / 2 + y);
    ctx.scale(k, k);

    this.maintenant = performance.now();
    const temps = this.maintenant / 1000;
    const focus = this.selection || this.survol;
    const proches = focus ? this.voisins.get(focus.id) || new Set<string>() : null;
    const actif = (n: Noeud) => !focus || n === focus || proches!.has(n.id);

    // Liens : tracés progressivement pendant l'apparition de leur nœud enfant
    for (const l of this.liens) {
      const e = Math.min(1, this.echelle(l.b));
      if (e <= 0 || this.echelle(l.a) <= 0) continue;
      const enEvidence = focus && (l.a === focus || l.b === focus);
      ctx.strokeStyle = enEvidence ? focus!.couleur : focus ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.55)';
      ctx.lineWidth = (enEvidence ? 2.2 : l.b.type === 'agent' ? 0.7 : 1.2) / Math.sqrt(k);
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.a.x + (l.b.x - l.a.x) * e, l.a.y + (l.b.y - l.a.y) * e); ctx.stroke();
    }

    if (this.animation) {
      this.dessinerPulsations(temps, focus, k);
      this.dessinerFlux(temps, focus, k);
    }

    // Nœuds : logo / photo dans un médaillon, sinon pastille avec sigle ou initiales
    for (const n of this.noeuds) {
      const e = this.echelle(n);
      if (e <= 0) continue;
      ctx.globalAlpha = (actif(n) ? 1 : 0.2) * Math.min(1, e * 1.6);
      if (e !== 1) {
        ctx.save();
        ctx.translate(n.x, n.y); ctx.scale(e, e); ctx.translate(-n.x, -n.y);
        this.dessinerNoeud(n, n === focus, k);
        ctx.restore();
      } else {
        this.dessinerNoeud(n, n === focus, k);
      }
    }

    // Libellés (selon le zoom, toujours pour le nœud survolé et ses voisins)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const n of this.noeuds) {
      const visible = n.type === 'racine' || n.type === 'ministere'
        || (n.type === 'unite' && (k > 1.15 || (focus && actif(n))))
        || (n.type === 'agent' && (k > 2.4 || n === focus));
      if (!visible || !actif(n)) continue;
      const e = Math.min(1, this.echelle(n));
      if (e < 0.6) continue;
      const texte = n.type === 'agent' ? n.titre : n.libelle;
      const taille = (n.type === 'racine' ? 14 : n.type === 'ministere' ? 12.5 : 10.5) / Math.max(1, Math.sqrt(k));
      ctx.globalAlpha = (e - 0.6) / 0.4;
      ctx.font = `${n.type === 'unite' || n.type === 'agent' ? 500 : 700} ${taille}px system-ui, sans-serif`;
      ctx.lineWidth = 3 / k;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.strokeText(texte, n.x, n.y + n.r + 3 / k);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(texte, n.x, n.y + n.r + 3 / k);
    }
    ctx.globalAlpha = 1;
  }

  /** Halo qui s'élargit et s'estompe autour de la racine, des ministères et du nœud ciblé */
  private dessinerPulsations(temps: number, focus: Noeud | null, k: number): void {
    const ctx = this.ctx;
    for (const n of this.noeuds) {
      const cible = n === focus;
      if (!cible && n.type !== 'racine' && n.type !== 'ministere') continue;
      if (this.echelle(n) < 1) continue;
      if (focus && !cible && !(this.voisins.get(focus.id)?.has(n.id))) continue;
      const periode = cible ? 1.4 : 2.8;
      // Décalage par nœud pour que les ministères ne battent pas à l'unisson
      const decalage = (n.delai / 1000) % periode;
      const p = ((temps + decalage) % periode) / periode;
      const rayon = n.r + (cible ? 18 : 14) * p;
      ctx.globalAlpha = (1 - p) * (cible ? 0.55 : 0.35);
      ctx.beginPath(); ctx.arc(n.x, n.y, rayon, 0, Math.PI * 2);
      ctx.lineWidth = (cible ? 2.5 : 2) / Math.sqrt(k);
      ctx.strokeStyle = n.type === 'racine' ? '#10b981' : n.couleur;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Petites lueurs qui circulent du parent vers l'enfant le long des liens.
   * Calcul sans état (position = temps + phase du lien), donc gratuit à
   * maintenir ; les liens vers les agents ne sont animés que s'ils sont
   * peu nombreux ou mis en évidence.
   */
  private dessinerFlux(temps: number, focus: Noeud | null, k: number): void {
    const ctx = this.ctx;
    const liensAgents = this.liens.length > MAX_LIENS_ANIMES;
    const rayon = 2.4 / Math.sqrt(k);
    for (const l of this.liens) {
      const enEvidence = !!focus && (l.a === focus || l.b === focus);
      if (focus && !enEvidence) continue;
      if (!enEvidence && liensAgents && l.b.type === 'agent') continue;
      if (this.echelle(l.b) < 1 || this.echelle(l.a) < 1) continue;
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y;
      const longueur = Math.sqrt(dx * dx + dy * dy) || 1;
      // Vitesse constante en pixels : les longs liens ne paraissent pas plus rapides
      const vitesse = (enEvidence ? 90 : 45) / longueur;
      const t = (temps * vitesse + l.phase) % 1;
      // On ne dessine pas la lueur à l'intérieur des médaillons
      const debut = l.a.r / longueur, fin = 1 - l.b.r / longueur;
      if (t < debut || t > fin) continue;
      const x = l.a.x + dx * t, y = l.a.y + dy * t;
      const couleur = l.b.couleur;
      ctx.globalAlpha = Math.sin(Math.PI * (t - debut) / Math.max(0.0001, fin - debut)) * (enEvidence ? 1 : 0.8);
      const lueur = ctx.createRadialGradient(x, y, 0, x, y, rayon * 3);
      lueur.addColorStop(0, couleur);
      lueur.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lueur;
      ctx.beginPath(); ctx.arc(x, y, rayon * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, rayon * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private dessinerNoeud(n: Noeud, estFocus: boolean, k: number): void {
    const ctx = this.ctx;
    // Ombre douce sous les médaillons
    if (n.type !== 'agent' || k > 1.5) {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
    }
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = n.image ? '#ffffff' : n.couleur;
    ctx.fill();
    if (n.type !== 'agent' || k > 1.5) ctx.restore();

    if (n.image) {
      ctx.save();
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r - 1, 0, Math.PI * 2); ctx.clip();
      const img = n.image, iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
      if (n.type === 'agent') {
        // Photo : remplit le médaillon
        const e = Math.max((2 * n.r) / iw, (2 * n.r) / ih);
        ctx.drawImage(img, n.x - (iw * e) / 2, n.y - (ih * e) / 2, iw * e, ih * e);
      } else {
        // Logo : entier, avec une marge
        const c = n.r * 1.4, e = Math.min(c / iw, c / ih);
        ctx.drawImage(img, n.x - (iw * e) / 2, n.y - (ih * e) / 2, iw * e, ih * e);
      }
      ctx.restore();
    } else if (n.initiales && (n.type === 'ministere' || (n.type === 'agent' && n.r * k >= 7))) {
      // Sigle ou initiales au centre de la pastille
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const t = n.initiales;
      const taille = Math.min(n.r * 0.85, (n.r * 1.55) / Math.max(2, t.length * 0.66));
      ctx.font = `700 ${taille}px system-ui, sans-serif`;
      ctx.fillText(t, n.x, n.y + 0.5);
    }

    // Anneau : couleur du ministère autour des images, blanc autour des pastilles
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.lineWidth = (estFocus ? 3.5 : n.image ? 2.5 : n.type === 'agent' ? 1 : 2) / Math.sqrt(k);
    ctx.strokeStyle = estFocus ? '#0f172a' : n.image ? n.couleur : '#ffffff';
    ctx.stroke();
  }

  /**
   * Arrière-plan : dégradé doux vert-ardoise, halo central et grille de
   * points qui suit le déplacement et le zoom (effet « espace de travail »).
   */
  private dessinerFond(k: number, x: number, y: number): void {
    const ctx = this.ctx, w = this.largeur, h = this.hauteur;
    const fond = ctx.createLinearGradient(0, 0, w, h);
    fond.addColorStop(0, '#f0fdf4');
    fond.addColorStop(0.55, '#f8fafc');
    fond.addColorStop(1, '#ecfeff');
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, w, h);

    const halo = ctx.createRadialGradient(w / 2 + x, h / 2 + y, 0, w / 2 + x, h / 2 + y, Math.max(w, h) * 0.6);
    halo.addColorStop(0, 'rgba(16, 185, 129, 0.10)');
    halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Grille de points (espacement adapté au zoom pour rester discrète)
    let pas = 26 * k;
    while (pas < 14) pas *= 2;
    while (pas > 52) pas /= 2;
    const ox = ((w / 2 + x) % pas + pas) % pas, oy = ((h / 2 + y) % pas + pas) % pas;
    ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
    for (let gx = ox; gx < w; gx += pas) {
      for (let gy = oy; gy < h; gy += pas) {
        ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
      }
    }

    // Légère ombre sur les bords
    const bord = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
    bord.addColorStop(0, 'rgba(15, 23, 42, 0)');
    bord.addColorStop(1, 'rgba(15, 23, 42, 0.06)');
    ctx.fillStyle = bord;
    ctx.fillRect(0, 0, w, h);
  }

  // ================= INTERACTIONS =================

  private versMonde(ev: MouseEvent): { x: number; y: number; sx: number; sy: number } {
    const r = this.canevasRef.nativeElement.getBoundingClientRect();
    const sx = ev.clientX - r.left, sy = ev.clientY - r.top;
    return { sx, sy, x: (sx - this.largeur / 2 - this.vue.x) / this.vue.k, y: (sy - this.hauteur / 2 - this.vue.y) / this.vue.k };
  }

  private noeudSous(x: number, y: number): Noeud | null {
    for (let i = this.noeuds.length - 1; i >= 0; i--) {
      const n = this.noeuds[i];
      const marge = Math.max(n.r, 6 / this.vue.k);
      if ((n.x - x) ** 2 + (n.y - y) ** 2 <= marge * marge) return n;
    }
    return null;
  }

  appui(ev: MouseEvent): void {
    const p = this.versMonde(ev);
    this.aBouge = false;
    const n = this.noeudSous(p.x, p.y);
    if (n) {
      this.glisse = n;
      n.fx = n.x; n.fy = n.y;
      this.curseur = 'grabbing';
      this.relancer(0.3);
    } else {
      this.panoramique = { x: p.sx, y: p.sy, vx: this.vue.x, vy: this.vue.y };
      this.curseur = 'grabbing';
    }
  }

  deplacement(ev: MouseEvent): void {
    const p = this.versMonde(ev);
    if (this.glisse) {
      this.aBouge = true;
      this.glisse.fx = p.x; this.glisse.fy = p.y;
      this.alpha = Math.max(this.alpha, 0.25);
      return;
    }
    if (this.panoramique) {
      this.aBouge = true;
      this.vue.x = this.panoramique.vx + (p.sx - this.panoramique.x);
      this.vue.y = this.panoramique.vy + (p.sy - this.panoramique.y);
      this.dessiner();
      return;
    }
    const n = this.noeudSous(p.x, p.y);
    if (n !== this.survol) {
      this.survol = n;
      this.curseur = n ? 'pointer' : 'grab';
      this.dessiner();
    }
    if (n) {
      this.bulleX = Math.min(p.sx + 14, this.largeur - 250);
      this.bulleY = Math.max(p.sy - 10, 4);
    }
    this.cdr.detectChanges();
  }

  relache(ev: MouseEvent): void {
    if (this.glisse) {
      const n = this.glisse;
      n.fx = null; n.fy = null;
      this.glisse = null;
      if (!this.aBouge) this.selectionner(n);
      this.relancer(0.1);
    } else if (this.panoramique && !this.aBouge) {
      this.selectionner(null); // clic sur le fond
    }
    this.panoramique = null;
    this.curseur = this.survol ? 'pointer' : 'grab';
    this.cdr.detectChanges();
  }

  sortie(): void {
    if (this.glisse) { this.glisse.fx = null; this.glisse.fy = null; this.glisse = null; }
    this.panoramique = null;
    this.survol = null;
    this.curseur = 'grab';
    this.dessiner();
    this.cdr.detectChanges();
  }

  molette(ev: WheelEvent): void {
    ev.preventDefault();
    const p = this.versMonde(ev);
    this.zoomer(ev.deltaY < 0 ? 1.15 : 1 / 1.15, p.sx, p.sy);
  }

  zoomer(facteur: number, sx = this.largeur / 2, sy = this.hauteur / 2): void {
    const k = Math.min(6, Math.max(0.2, this.vue.k * facteur));
    const f = k / this.vue.k;
    // Zoom centré sur le point visé
    this.vue.x = (sx - this.largeur / 2) - f * (sx - this.largeur / 2 - this.vue.x);
    this.vue.y = (sy - this.hauteur / 2) - f * (sy - this.hauteur / 2 - this.vue.y);
    this.vue.k = k;
    this.dessiner();
  }

  /** Cadre tout le graphe dans la zone visible */
  recentrer(redessiner = true): void {
    if (!this.noeuds.length || !this.largeur) return;
    const xs = this.noeuds.map(n => n.x), ys = this.noeuds.map(n => n.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(2, 0.9 * Math.min(this.largeur / Math.max(80, x1 - x0 + 60), this.hauteur / Math.max(80, y1 - y0 + 60)));
    this.vue = { k, x: -((x0 + x1) / 2) * k, y: -((y0 + y1) / 2) * k };
    if (redessiner) this.dessiner();
  }

  // ================= RECHERCHE ET SÉLECTION =================

  chercher(): void {
    const t = this.recherche.trim().toLowerCase();
    this.resultats = t.length < 2 ? [] : this.noeuds
      .filter(n => n.type !== 'racine' && (n.titre.toLowerCase().includes(t) || n.libelle.toLowerCase().includes(t) || n.sousTitre.toLowerCase().includes(t)))
      .slice(0, 8);
  }

  allerA(n: Noeud): void {
    this.resultats = [];
    this.recherche = n.titre;
    const k = Math.max(this.vue.k, n.type === 'agent' ? 2.6 : 1.6);
    this.vue = { k, x: -n.x * k, y: -n.y * k };
    this.selectionner(n);
    this.cdr.detectChanges();
  }

  private selectionner(n: Noeud | null): void {
    this.selection = n;
    this.voisinsSelection = n ? (this.voisins.get(n.id)?.size || 0) : 0;
    this.dessiner();
  }

  private eclaircir(hex: string, t: number): string {
    const v = parseInt(hex.slice(1), 16);
    const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(x => Math.round(x + (255 - x) * t));
    return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  }
}
