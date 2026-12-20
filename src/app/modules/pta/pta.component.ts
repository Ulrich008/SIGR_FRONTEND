import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { PtaService } from '../../core/services/pta.service';
import { PtaCriteres, PtaPerimetre, PtaResponse, STYLE_NIVEAU_PTA } from '../../core/models/pta.model';
import { STYLE_ETAT_PERFORMANCE } from '../../core/models/action.model';
import { OptionsRecherchePipe, SearchableSelectComponent, SearchableSelectOption } from '../../shared/searchable-select/searchable-select.component';
import { ChargementComponent } from '../../shared/chargement/chargement.component';
import { SigrSwal as Swal } from '../../core/utils/sigr-swal';

/**
 * Plan de Travail Annuel relatif aux risques (INStaD n° 7) : choix du
 * ministère, de l'UA et de l'année, aperçu conforme au canevas, puis
 * génération en Excel ou en PDF. Ouvert à tous les profils.
 */
@Component({
  standalone: true,
  selector: 'app-pta',
  imports: [CommonModule, FormsModule, MainLayoutComponent, ChargementComponent, SearchableSelectComponent, OptionsRecherchePipe],
  templateUrl: './pta.component.html'
})
export class PtaComponent implements OnInit {
  menuItems: MenuItem[];
  perimetre: PtaPerimetre[] = [];
  ministereOptions: SearchableSelectOption[] = [];
  chargementPerimetre = true;
  erreur: string | null = null;

  codeMinistere = '';
  codeUnite = '';
  annee = new Date().getFullYear();
  readonly annees: number[];

  apercu: PtaResponse | null = null;
  /** Critères de l'aperçu affiché : la génération porte sur ce qui a été prévisualisé */
  private criteresApercu: PtaCriteres | null = null;
  chargementApercu = false;
  generation: 'excel' | 'pdf' | null = null;

  readonly styleEtat = STYLE_ETAT_PERFORMANCE;
  readonly styleNiveau = STYLE_NIVEAU_PTA;
  readonly colonnes = ['Code budgétaire', 'Résultats / Actions / Activités / Tâches', 'Montant programmé (milliers FCFA)',
    'Période d\'exécution', 'Poids (%)', 'Prévu T1', 'Prévu T2', 'Prévu T3', 'Prévu T4', 'UA responsables',
    'Indicateurs', 'PPG valeurs cibles', 'Mode d\'exécution', 'Commentaires sur les écarts'];

  constructor(private menuService: MenuService, private ptaService: PtaService, private cdr: ChangeDetectorRef) {
    this.menuItems = this.menuService.items;
    const an = new Date().getFullYear();
    this.annees = [an - 2, an - 1, an, an + 1, an + 2];
  }

  ngOnInit(): void {
    this.ptaService.perimetre().subscribe({
      next: p => {
        this.perimetre = p;
        this.ministereOptions = p.map(m => ({ value: m.code, label: this.libelleMinistere(m.sigle, m.nom, m.code) }));
        if (p.length === 1) {
          this.codeMinistere = p[0].code;
          if (p[0].unites.length === 1) this.codeUnite = p[0].unites[0].code;
        }
        this.chargementPerimetre = false;
        this.cdr.markForCheck();
      },
      error: err => {
        this.erreur = err?.message || 'Impossible de charger les ministères';
        this.chargementPerimetre = false;
        this.cdr.markForCheck();
      }
    });
  }

  get ministere(): PtaPerimetre | undefined {
    return this.perimetre.find(m => m.code === this.codeMinistere);
  }

  changerMinistere(): void {
    this.codeUnite = this.ministere?.unites.length === 1 ? this.ministere.unites[0].code : '';
    this.apercu = null;
  }

  /** L'aperçu affiché ne correspond plus aux critères choisis */
  get apercuPerime(): boolean {
    const c = this.criteresApercu;
    return !!this.apercu && !!c && (c.codeMinistere !== this.codeMinistere || (c.codeUnite || '') !== this.codeUnite || c.annee !== +this.annee);
  }

  previsualiser(): void {
    if (!this.codeMinistere || this.chargementApercu) return;
    const criteres: PtaCriteres = { codeMinistere: this.codeMinistere, codeUnite: this.codeUnite || null, annee: +this.annee };
    this.chargementApercu = true;
    this.erreur = null;
    this.ptaService.apercu(criteres).subscribe({
      next: pta => {
        this.apercu = pta;
        this.criteresApercu = criteres;
        this.chargementApercu = false;
        this.cdr.markForCheck();
      },
      error: err => {
        this.erreur = err?.message || 'Impossible de construire le PTAR';
        this.chargementApercu = false;
        this.cdr.markForCheck();
      }
    });
  }

  generer(format: 'excel' | 'pdf'): void {
    if (!this.criteresApercu || this.generation) return;
    this.generation = format;
    this.ptaService.generer(this.criteresApercu, format).subscribe({
      next: () => { this.generation = null; this.cdr.markForCheck(); },
      error: err => {
        this.generation = null;
        this.cdr.markForCheck();
        Swal.fire({ icon: 'error', title: 'Génération impossible', text: err?.message });
      }
    });
  }

  libelleMinistere(sigle?: string | null, nom?: string | null, code?: string): string {
    return sigle && nom && sigle !== nom ? `${sigle} — ${nom}` : (nom || sigle || code || '');
  }

  taux(v?: number | null): string {
    return v === null || v === undefined ? '' : `${v} %`;
  }

  get libelleUnite(): string {
    if (!this.apercu?.codeUnite) return 'Toutes les UA';
    return this.ministere?.unites.find(u => u.code === this.apercu?.codeUnite)?.libelle ?? this.apercu.codeUnite;
  }
}
