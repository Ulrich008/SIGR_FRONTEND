import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SigrSwal as Swal, sigrSwalButtons } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { ActionService } from '../../../../core/services/action.service';
import { ActionResponse, StatutAction } from '../../../../core/models/action.model';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../../../shared/pagination/pagination.component';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-actions-list',
  imports: [ChargementComponent, CommonModule, FormsModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './actions-list.component.html'
})
export class ActionsListComponent implements OnInit {
  actions: ActionResponse[] = [];
  allActions: ActionResponse[] = [];
  filteredActions: ActionResponse[] = [];
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  searchTerm: string = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;
  totalPages = 1;

  constructor(
    private actionService: ActionService,
    private router: Router,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.loadActions();
  }

  loadActions(): void {
    this.loading = true;
    this.error = null;
    this.actionService.getAll().subscribe({
      next: (actions) => {
        // Trier les actions par date de fin (le plus récent en haut)
        this.allActions = actions.sort((a, b) => {
          const dateA = a.dateFin ? new Date(a.dateFin).getTime() : 0;
          const dateB = b.dateFin ? new Date(b.dateFin).getTime() : 0;
          return dateB - dateA;
        });
        
        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les actions';
        this.cdr.detectChanges();
      }
    });
  }

  applyFilter(): void {
    const terme = this.searchTerm.trim().toLowerCase();
    this.filteredActions = !terme
      ? this.allActions
      : this.allActions.filter(a =>
          a.code.toLowerCase().includes(terme) ||
          a.codePlan?.toLowerCase().includes(terme) ||
          a.nomResponsable?.toLowerCase().includes(terme) ||
          a.matriculeResponsable?.toLowerCase().includes(terme) ||
          a.libelles?.some(l => l.toLowerCase().includes(terme))
        );
    this.currentPage = 1;
    this.updatePagination();
  }

  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredActions.length / this.itemsPerPage);
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    this.actions = this.filteredActions.slice(startIndex, endIndex);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagination();
    this.cdr.detectChanges();
  }

  onItemsPerPageChange(size: number): void {
    this.itemsPerPage = size;
    this.currentPage = 1;
    this.updatePagination();
    this.cdr.detectChanges();
  }

  get canCreateOrDelete(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION']);
  }

  get canEdit(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION']);
  }

  createAction(): void {
    if (!this.canCreateOrDelete) return;
    this.router.navigate(['/actions/nouveau']);
  }

  editAction(code: string): void {
    if (!this.canEdit) return;
    this.router.navigate(['/actions', code, 'edit']);
  }

  viewAction(code: string): void {
    this.router.navigate(['/actions', code]);
  }

  deleteAction(code: string): void {
    if (!this.canCreateOrDelete) return;
    Swal.fire({
      title: 'Supprimer cette action ?',
      text: 'Cette action est irréversible.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      reverseButtons: true,
      customClass: sigrSwalButtons('danger')
    }).then(result => {
      if (result.isConfirmed) {
        this.actionService.delete(code).subscribe({
          next: () => {
            Swal.fire({
              title: 'Supprimé',
              text: 'L\'action a bien été supprimée.',
              icon: 'success',
              timer: 1500,
              showConfirmButton: false
            });
            this.loadActions();
          },
          error: (err) => {
            Swal.fire({
              title: 'Erreur',
              text: err?.message || 'Impossible de supprimer l\'action',
              icon: 'error'
            });
          }
        });
      }
    });
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'EN_COURS': return 'bg-blue-100 text-blue-700';
      case 'TERMINEE': return 'bg-green-100 text-green-700';
      case 'EN_RETARD': return 'bg-red-100 text-red-700';
      case 'ANNULEE': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  countByStatut(statut: string): number {
    return this.actions.filter(a => a.statut === statut).length;
  }

  formatDate(date: string): string {
    if (!date) return 'Non renseignée';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'Non renseignée';
    return d.toLocaleDateString('fr-FR');
  }

  isLate(dateFin: string, statut: string): boolean {
    if (statut === 'TERMINEE' || statut === 'ANNULEE') return false;
    if (!dateFin) return false;
    const fin = new Date(dateFin);
    const aujourd = new Date();
    return fin < aujourd;
  }
}
