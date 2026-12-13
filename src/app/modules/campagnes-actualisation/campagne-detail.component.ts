import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SigrSwal as Swal } from '../../core/utils/sigr-swal';

import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { AuthService } from '../../core/services/auth.service';
import { CampagneActualisationService } from '../../core/services/campagne-actualisation.service';
import { CampagneActualisationResponse, LigneCampagne } from '../../core/models/campagne-actualisation.model';
import { echeanceCampagne, formatDateFr, telechargerBlob, tailleFichier } from './campagnes-utils';

type FiltreEtat = 'TOUS' | 'A_ACTUALISER' | 'ACTUALISES';

/** Suivi d'une campagne d'actualisation, ou version figée si clôturée (INStaD n° 4) */
import { SearchableSelectComponent, OptionsRecherchePipe } from '../../shared/searchable-select/searchable-select.component';
@Component({
  standalone: true,
  selector: 'app-campagne-detail',
  imports: [SearchableSelectComponent, OptionsRecherchePipe, CommonModule, FormsModule, RouterModule, MainLayoutComponent, PageHeaderComponent],
  templateUrl: './campagne-detail.component.html'
})
export class CampagneDetailComponent implements OnInit {
  menuItems: MenuItem[];
  campagne: CampagneActualisationResponse | null = null;
  loading = false;
  error: string | null = null;
  cloture = false;

  filtre: FiltreEtat = 'TOUS';
  recherche = '';
  filtreUnite = '';
  lignes: LigneCampagne[] = [];

  readonly formatDate = formatDateFr;
  readonly taille = tailleFichier;
  readonly echeance = echeanceCampagne;

  constructor(
    private route: ActivatedRoute,
    private menuService: MenuService,
    private authService: AuthService,
    private service: CampagneActualisationService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  get canCloturer(): boolean {
    return this.campagne?.statut === 'EN_COURS' && this.authService.hasAnyRole(['SUPER_ADMIN', 'CMMR']);
  }

  /** Lien « Réévaluer » pour les profils qui saisissent les évaluations */
  get canEvaluer(): boolean {
    return this.campagne?.statut === 'EN_COURS'
      && this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE']);
  }

  get toutes(): LigneCampagne[] {
    return this.campagne?.lignes ?? [];
  }

  get unites(): { code: string; libelle: string }[] {
    const m = new Map<string, string>();
    this.toutes.forEach(l => l.codeUnite && m.set(l.codeUnite, l.libelleUnite ?? ''));
    return [...m.entries()].map(([code, libelle]) => ({ code, libelle })).sort((a, b) => a.code.localeCompare(b.code));
  }

  /** Avancement par structure, pour repérer les retardataires */
  get parUnite(): { code: string; libelle: string; total: number; faits: number; taux: number }[] {
    return this.unites.map(u => {
      const l = this.toutes.filter(x => x.codeUnite === u.code);
      const faits = l.filter(x => x.actualise).length;
      return { ...u, total: l.length, faits, taux: l.length ? Math.round(faits * 100 / l.length) : 0 };
    }).sort((a, b) => a.taux - b.taux || a.code.localeCompare(b.code));
  }

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) return;
    this.loading = true;
    this.error = null;
    this.service.obtenir(code).subscribe({
      next: c => {
        this.campagne = c;
        this.appliquerFiltres();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Campagne introuvable';
        this.cdr.detectChanges();
      }
    });
  }

  compter(f: FiltreEtat): number {
    if (f === 'TOUS') return this.toutes.length;
    return this.toutes.filter(l => l.actualise === (f === 'ACTUALISES')).length;
  }

  appliquerFiltres(): void {
    const t = this.recherche.trim().toLowerCase();
    this.lignes = this.toutes
      .filter(l => this.filtre === 'TOUS' || l.actualise === (this.filtre === 'ACTUALISES'))
      .filter(l => !this.filtreUnite || l.codeUnite === this.filtreUnite)
      .filter(l => !t || [l.codeRisque, l.libelleRisque, l.libelleProcessus, l.codeUnite, l.proprietaire]
        .some(v => v?.toLowerCase().includes(t)));
  }

  classeCriticite(c: string): string {
    switch (c) {
      case 'Critique': return 'bg-red-50 text-red-700 ring-red-200';
      case 'Moyen': return 'bg-amber-50 text-amber-700 ring-amber-200';
      case 'Faible': return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
      default: return 'bg-slate-50 text-slate-500 ring-slate-200';
    }
  }

  pointCriticite(c: string): string {
    switch (c) {
      case 'Critique': return 'bg-red-500';
      case 'Moyen': return 'bg-amber-500';
      case 'Faible': return 'bg-emerald-500';
      default: return 'bg-slate-400';
    }
  }

  /** Circonférence de l'anneau d'avancement (r = 52) */
  readonly circonference = 2 * Math.PI * 52;

  get offsetAnneau(): number {
    return this.circonference * (1 - (this.campagne?.tauxActualisation ?? 0) / 100);
  }

  telechargerNote(): void {
    const c = this.campagne;
    if (!c) return;
    this.service.note(c.code).subscribe({
      next: b => telechargerBlob(b, c.noteNomFichier),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Note indisponible', icon: 'error' })
    });
  }

  exporter(): void {
    const c = this.campagne;
    if (!c) return;
    this.service.exportExcel(c.code).subscribe({
      next: b => telechargerBlob(b, `campagne_${c.code.toLowerCase()}.xlsx`),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Export impossible', icon: 'error' })
    });
  }

  cloturer(): void {
    const c = this.campagne;
    if (!c) return;
    const restants = c.nbRisques - c.nbActualises;
    Swal.fire({
      title: 'Clôturer la campagne ?',
      html: (restants > 0
        ? `<b>${restants}</b> risque(s) n'ont pas encore été réévalués.<br>`
        : 'Tous les risques ont été réévalués.<br>')
        + 'La cartographie sera figée à la date d\'aujourd\'hui et conservée dans l\'historique des versions.',
      icon: restants > 0 ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: 'Clôturer',
      cancelButtonText: 'Annuler'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.cloture = true;
      this.service.cloturer(c.code).subscribe({
        next: maj => {
          this.cloture = false;
          this.campagne = maj;
          this.appliquerFiltres();
          this.cdr.detectChanges();
          Swal.fire({ title: 'Campagne clôturée', text: 'La version de la cartographie est conservée.', icon: 'success', timer: 1800, showConfirmButton: false });
        },
        error: err => {
          this.cloture = false;
          Swal.fire({ title: 'Clôture impossible', text: err?.message || 'Erreur', icon: 'error' });
          this.cdr.detectChanges();
        }
      });
    });
  }
}
