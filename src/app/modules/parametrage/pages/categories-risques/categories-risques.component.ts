import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../../../shared/pagination/pagination.component';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { CategorieRisqueService } from '../../../../core/services/categorie-risque.service';
import { CategorieRisqueResponse } from '../../../../core/models/categorie-risque.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/**
 * DGI (menu Formulation) : référentiel des catégories de risques. Les
 * catégories communes sont gérées par le super administrateur ; chaque
 * administrateur ajoute celles propres à son ministère.
 */
@Component({
  standalone: true,
  selector: 'app-categories-risques',
  imports: [ChargementComponent, CommonModule, FormsModule, RouterLink, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './categories-risques.component.html'
})
export class CategoriesRisquesComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  error: string | null = null;

  categories: CategorieRisqueResponse[] = [];
  /** Catégories correspondant à la recherche */
  filtrees: CategorieRisqueResponse[] = [];
  searchTerm = '';
  /** Catégories de la page affichée */
  categoriesPage: CategorieRisqueResponse[] = [];
  currentPage = 1;
  itemsPerPage = 10;
  superAdmin = false;

  constructor(
    private menuService: MenuService,
    private authService: AuthService,
    private service: CategorieRisqueService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.superAdmin = this.authService.hasRole('SUPER_ADMIN');
    this.charger();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    this.service.getAll().subscribe({
      next: categories => {
        this.categories = categories;
        this.paginer();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger les catégories';
        this.cdr.detectChanges();
      }
    });
  }

  applyFilter(): void {
    this.currentPage = 1;
    this.paginer();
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

  /** Recalcule la page affichée (et revient à la dernière page si elle a disparu) */
  private paginer(): void {
    const t = this.searchTerm.trim().toLowerCase();
    this.filtrees = !t ? this.categories : this.categories.filter(c =>
      [c.code, c.libelle, c.description, c.libelleMinistere, c.codeMinistere ? '' : 'commune', c.libelleUniteSuivi]
        .some(v => (v || '').toLowerCase().includes(t)));
    const pages = Math.max(1, Math.ceil(this.filtrees.length / this.itemsPerPage));
    if (this.currentPage > pages) this.currentPage = pages;
    const debut = (this.currentPage - 1) * this.itemsPerPage;
    this.categoriesPage = this.filtrees.slice(debut, debut + this.itemsPerPage);
  }

  peutModifier(c: CategorieRisqueResponse): boolean {
    return this.superAdmin || !!c.codeMinistere;
  }

  basculerActif(c: CategorieRisqueResponse): void {
    this.service.update(c.code, {
      libelle: c.libelle, description: c.description, actif: !c.actif,
      codeMinistere: c.codeMinistere || null, codeUniteSuivi: c.codeUniteSuivi || null
    }).subscribe({
      next: () => this.charger(),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message, icon: 'error' })
    });
  }

  supprimer(c: CategorieRisqueResponse): void {
    Swal.fire({
      title: 'Supprimer cette catégorie ?',
      text: `« ${c.libelle} » sera supprimée définitivement.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.service.delete(c.code).subscribe({
        next: () => this.charger(),
        error: e => Swal.fire({ title: 'Suppression impossible', text: e?.message, icon: 'error' })
      });
    });
  }
}
