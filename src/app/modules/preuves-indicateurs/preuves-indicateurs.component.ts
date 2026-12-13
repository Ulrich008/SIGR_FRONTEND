import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { ApercuPreuveComponent, PreuveAApercevoir } from '../../shared/apercu-preuve/apercu-preuve.component';
import { PreuveIndicateurService } from '../../core/services/preuve-indicateur.service';
import { PreuveIndicateurDetail } from '../../core/models/preuve-indicateur.model';

import { ChargementComponent } from '../../shared/chargement/chargement.component';
interface Option { value: string; label: string; }

/**
 * IGF 1.4 : toutes les preuves de mise en œuvre du périmètre de
 * l'utilisateur, pour les contrôler sans ouvrir les indicateurs un à un.
 */
import { SearchableSelectComponent } from '../../shared/searchable-select/searchable-select.component';
@Component({
  standalone: true,
  selector: 'app-preuves-indicateurs',
  imports: [SearchableSelectComponent, ChargementComponent, CommonModule, FormsModule, RouterLink, MainLayoutComponent, PageHeaderComponent, PaginationComponent, ApercuPreuveComponent],
  templateUrl: './preuves-indicateurs.component.html'
})
export class PreuvesIndicateursComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  error: string | null = null;

  preuves: PreuveIndicateurDetail[] = [];
  filtrees: PreuveIndicateurDetail[] = [];
  preuvesPage: PreuveIndicateurDetail[] = [];

  // Filtres
  searchTerm = '';
  filtrePlan = '';
  filtreIndicateur = '';
  filtreDeposant = '';
  filtreJours = 0;
  plans: Option[] = [];
  indicateurs: Option[] = [];
  deposants: Option[] = [];

  currentPage = 1;
  itemsPerPage = 10;

  apercu: PreuveAApercevoir | null = null;

  constructor(private menuService: MenuService, private service: PreuveIndicateurService, private cdr: ChangeDetectorRef) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    this.service.listerTout().subscribe({
      next: preuves => {
        this.preuves = preuves;
        this.plans = this.options(preuves, p => p.codePlan, p => p.libellePlan);
        this.indicateurs = this.options(preuves, p => p.codeIndicateur, p => p.libelleIndicateur);
        this.deposants = this.options(preuves, p => p.matriculeDeposant, p => p.nomDeposant?.trim());
        this.loading = false;
        this.applyFilter();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger les preuves';
        this.cdr.detectChanges();
      }
    });
  }

  applyFilter(): void {
    this.currentPage = 1;
    this.paginer();
  }

  reinitialiser(): void {
    this.searchTerm = '';
    this.filtrePlan = '';
    this.filtreIndicateur = '';
    this.filtreDeposant = '';
    this.filtreJours = 0;
    this.applyFilter();
  }

  get filtresActifs(): boolean {
    return !!(this.searchTerm || this.filtrePlan || this.filtreIndicateur || this.filtreDeposant || this.filtreJours);
  }

  goToPage(page: number): void {
    this.currentPage = page;
    this.paginer();
  }

  onItemsPerPageChange(size: number): void {
    this.itemsPerPage = size;
    this.currentPage = 1;
    this.paginer();
  }

  previsualisable(p: PreuveIndicateurDetail): boolean {
    return PreuveIndicateurService.estPrevisualisable(p.typeMime);
  }

  ouvrir(p: PreuveIndicateurDetail): void {
    this.apercu = { id: p.id, nomFichier: p.nomFichier, typeMime: p.typeMime, codeIndicateur: p.codeIndicateur };
  }

  telecharger(p: PreuveIndicateurDetail): void {
    this.service.enregistrerSurPoste(p.codeIndicateur, p).subscribe({
      error: e => {
        this.error = e?.message || 'Le téléchargement a échoué';
        this.cdr.detectChanges();
      }
    });
  }

  formatTaille(octets: number): string {
    if (octets < 1024) return `${octets} o`;
    if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
    return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
  }

  typeCourt(p: PreuveIndicateurDetail): string {
    const ext = p.nomFichier.includes('.') ? p.nomFichier.split('.').pop()! : '';
    return ext.toUpperCase().slice(0, 4) || 'FICHIER';
  }

  private paginer(): void {
    const t = this.searchTerm.trim().toLowerCase();
    const depuis = this.filtreJours ? Date.now() - this.filtreJours * 24 * 60 * 60 * 1000 : 0;
    this.filtrees = this.preuves.filter(p =>
      (!this.filtrePlan || p.codePlan === this.filtrePlan)
      && (!this.filtreIndicateur || p.codeIndicateur === this.filtreIndicateur)
      && (!this.filtreDeposant || p.matriculeDeposant === this.filtreDeposant)
      && (!depuis || new Date(p.dateDepot).getTime() >= depuis)
      && (!t || [p.nomFichier, p.description, p.codeIndicateur, p.libelleIndicateur, p.codePlan, p.libellePlan,
                 p.codeAction, p.libelleAction, p.libelleProcessus, p.nomDeposant]
            .some(v => (v || '').toLowerCase().includes(t))));
    const pages = Math.max(1, Math.ceil(this.filtrees.length / this.itemsPerPage));
    if (this.currentPage > pages) this.currentPage = pages;
    const debut = (this.currentPage - 1) * this.itemsPerPage;
    this.preuvesPage = this.filtrees.slice(debut, debut + this.itemsPerPage);
    this.cdr.detectChanges();
  }

  private options(preuves: PreuveIndicateurDetail[], code: (p: PreuveIndicateurDetail) => string | undefined,
                  libelle: (p: PreuveIndicateurDetail) => string | undefined): Option[] {
    const m = new Map<string, string>();
    preuves.forEach(p => {
      const c = code(p);
      if (c && !m.has(c)) m.set(c, libelle(p) ? `${c} - ${libelle(p)}` : c);
    });
    return [...m.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }
}
