import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { RisqueService } from '../../../../core/services/risque.service';
import { RisqueResponse, AvisRisque, EtapeValidation } from '../../../../core/models/risque.model';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../../../shared/pagination/pagination.component';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-plans-cartographie-list',
  imports: [ChargementComponent, CommonModule, FormsModule, RouterModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './plans-cartographie-list.component.html'
})
export class PlansCartographieListComponent implements OnInit {
  risques: RisqueResponse[] = [];
  selectedRisques: Set<string> = new Set();
  searchTerm: string = '';
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  AvisRisque = AvisRisque; // Exposer l'enum pour le template

  // Modal state
  showAvisModal = false;
  selectedRisque: RisqueResponse | null = null;
  avisSelectionne: AvisRisque = AvisRisque.EN_ATTENTE;
  motif: string = '';

  constructor(
    private risqueService: RisqueService,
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
    this.loadRisques();
  }

  // Circuit IGF 2.3 : le Manager Risque transmet au CCI ; le CCI
  // (pré-validation) puis le Responsable Risque / DG (validation) rendent
  // un avis. Différer ou rejeter ramène le risque chez le Manager Risque.
  get canTransmettre(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE']);
  }

  get canValiderAvis(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'CCI', 'RESPONSABLE_RISQUES']);
  }

  /** Titre du formulaire d'avis selon l'étape du risque ouvert */
  get titreAvis(): string {
    return this.selectedRisque?.etapeValidation === EtapeValidation.RESPONSABLE
      ? 'Validation (Responsable Risque / DG)'
      : 'Pré-validation (CCI)';
  }

  /** Conséquence de l'avis sélectionné, affichée avant l'enregistrement */
  get effetAvis(): string {
    if (this.avisSelectionne === AvisRisque.VALIDE) {
      return this.selectedRisque?.etapeValidation === EtapeValidation.RESPONSABLE
        ? 'Le risque sera validé. Le CCI et le Manager Risque en seront notifiés.'
        : 'Le risque sera transmis au Responsable Risque (DG) pour validation.';
    }
    return 'Le risque reviendra en formulation chez le Manager Risque, avec votre motif.'
      + (this.selectedRisque?.etapeValidation === EtapeValidation.RESPONSABLE ? ' Le CCI sera aussi notifié.' : '');
  }

  get filteredRisques(): RisqueResponse[] {
    const terme = this.searchTerm.trim().toLowerCase();
    if (!terme) return this.risques;
    return this.risques.filter(r =>
      r.code.toLowerCase().includes(terme) ||
      r.libelle?.toLowerCase().includes(terme) ||
      r.nomProcessus?.toLowerCase().includes(terme)
    );
  }

  currentPage = 1;
  itemsPerPage = 10;

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredRisques.length / this.itemsPerPage));
  }

  get pagedRisques(): RisqueResponse[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredRisques.slice(startIndex, startIndex + this.itemsPerPage);
  }

  onSearchChange(): void {
    this.currentPage = 1;
    this.cdr.detectChanges();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.cdr.detectChanges();
  }

  onItemsPerPageChange(size: number): void {
    this.itemsPerPage = size;
    this.currentPage = 1;
    this.cdr.detectChanges();
  }

  loadRisques(): void {
    this.loading = true;
    this.error = null;
    this.risqueService.getAll().subscribe({
      next: (data) => {
        // Chacun ne voit que les dossiers à sa propre étape du circuit
        // (Manager Risque -> CCI -> Responsable Risque / DG).
        this.risques = data.filter(r => this.estAMonEtape(r));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les risques';
        this.cdr.detectChanges();
      }
    });
  }

  private estAMonEtape(risque: RisqueResponse): boolean {
    const etape = risque.etapeValidation ?? EtapeValidation.FORMALISATION;

    if (this.authService.hasAnyRole(['SUPER_ADMIN'])) {
      // Vue d'ensemble : tout ce qui n'est pas encore validé
      return etape !== EtapeValidation.VALIDEE;
    }
    if (this.authService.hasAnyRole(['MANAGER_RISQUE'])) {
      // Risques en formulation : nouveaux, ou revenus d'un différé / rejet
      // du CCI ou du DG (le motif est visible dans le détail). IGF 2.3 : les
      // risques identifiés sont validés AVANT leur évaluation ; seul le
      // processus doit déjà être validé (contrôle côté backend,
      // RisqueServiceImpl.transmettre()).
      return etape === EtapeValidation.FORMALISATION;
    }
    if (this.authService.hasAnyRole(['CCI'])) {
      return etape === EtapeValidation.CCI;
    }
    if (this.authService.hasAnyRole(['RESPONSABLE_RISQUES'])) {
      return etape === EtapeValidation.RESPONSABLE;
    }
    return false;
  }

  toggleRisqueSelection(risqueId: string): void {
    if (this.selectedRisques.has(risqueId)) {
      this.selectedRisques.delete(risqueId);
    } else {
      this.selectedRisques.add(risqueId);
    }
    this.cdr.detectChanges();
  }

  isRisqueSelected(risqueId: string): boolean {
    return this.selectedRisques.has(risqueId);
  }

  voirDetails(risque: RisqueResponse): void {
    // Ouvrir le modal avec les détails du risque
    this.selectedRisque = risque;
    // Aucun avis présélectionné : l'avis affiché sur le risque est celui de
    // l'étape précédente (ex. « Validé » par le CCI quand le DG l'ouvre).
    this.avisSelectionne = AvisRisque.EN_ATTENTE;
    this.motif = '';
    this.showAvisModal = true;
    this.cdr.detectChanges();
  }

  fermerModal(): void {
    this.showAvisModal = false;
    this.selectedRisque = null;
    this.avisSelectionne = AvisRisque.EN_ATTENTE;
    this.motif = '';
    this.cdr.detectChanges();
  }

  enregistrerAvis(): void {
    if (!this.selectedRisque || !this.canValiderAvis) return;

    if (this.avisSelectionne === AvisRisque.EN_ATTENTE) {
      Swal.fire({
        title: 'Avis requis',
        text: 'Choisissez Validé, Différé ou Rejeté.',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    // Valider que le motif est obligatoire pour DIFFERE et REJETE
    if ((this.avisSelectionne === AvisRisque.DIFFERE || this.avisSelectionne === AvisRisque.REJETE) && !this.motif.trim()) {
      Swal.fire({
        title: 'Motif requis',
        text: 'Le motif est obligatoire pour différer ou rejeter un risque.',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    // Action dédiée : ne modifie que l'avis et le motif, jamais le
    // contenu du risque (CCI et DG se prononcent sans pouvoir le modifier).
    this.risqueService.validerAvis(this.selectedRisque!.code, {
      avis: this.avisSelectionne,
      motif: this.motif
    }).subscribe({
      next: () => {
        Swal.fire({
          title: 'Avis enregistré',
          text: 'L\'avis sur le risque a été enregistré avec succès.',
          icon: 'success',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          this.fermerModal();
          this.loadRisques();
        });
      },
      error: (err: any) => {
        Swal.fire({
          title: 'Erreur',
          text: err?.message || 'Impossible d\'enregistrer l\'avis',
          icon: 'error',
          confirmButtonText: 'OK'
        });
      }
    });
  }

  transmettreRisques(): void {
    if (!this.canTransmettre || this.selectedRisques.size === 0) {
      Swal.fire({
        title: 'Aucun risque sélectionné',
        text: 'Veuillez sélectionner au moins un risque à transmettre.',
        icon: 'warning',
        confirmButtonText: 'OK'
      });
      return;
    }

    // Transmettre les risques : fait entrer chaque dossier dans le
    // circuit de validation (pré-validation par le CCI).
    Swal.fire({
      title: 'Confirmer la transmission',
      text: `Êtes-vous sûr de vouloir transmettre ${this.selectedRisques.size} risque(s) au CCI pour pré-validation ?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Oui, transmettre',
      cancelButtonText: 'Annuler'
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.loading = true;
      const codes = Array.from(this.selectedRisques);
      const requetes = codes.map(code => this.risqueService.transmettre(code));

      Promise.all(requetes.map(r => r.toPromise())).then(() => {
        this.loading = false;
        this.selectedRisques.clear();
        Swal.fire({
          title: 'Transmission réussie',
          text: 'Les risques ont été transmis au CCI pour pré-validation.',
          icon: 'success',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          this.loadRisques();
        });
      }).catch((err: any) => {
        this.loading = false;
        Swal.fire({
          title: 'Erreur',
          text: err?.message || 'Impossible de transmettre les risques',
          icon: 'error',
          confirmButtonText: 'OK'
        });
      });
    });
  }

  getAvisBadgeClass(avis?: AvisRisque): string {
    switch (avis) {
      case AvisRisque.VALIDE: return 'bg-green-100 text-green-700';
      case AvisRisque.DIFFERE: return 'bg-yellow-100 text-yellow-700';
      case AvisRisque.REJETE: return 'bg-red-100 text-red-700';
      case AvisRisque.EN_ATTENTE: return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  getAvisLabel(avis?: AvisRisque): string {
    switch (avis) {
      case AvisRisque.VALIDE: return 'Validé';
      case AvisRisque.DIFFERE: return 'Différé';
      case AvisRisque.REJETE: return 'Rejeté';
      case AvisRisque.EN_ATTENTE: return 'En attente';
      default: return 'Non défini';
    }
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'ACTIF': return 'bg-blue-100 text-blue-700';
      case 'EN_COURS': return 'bg-yellow-100 text-yellow-700';
      case 'MAITRISE': return 'bg-green-100 text-green-700';
      case 'CLOTURE': return 'bg-gray-100 text-gray-700';
      case 'SUPPRIME': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  }

  // ========== Helpers pour les bonnes pratiques typées ==========

  cleanPratiqueText(pratique: string): string {
    return pratique.replace(/^\[(Prévention|Protection)\]\s*/, '');
  }

  isPrevention(pratique: string): boolean {
    return pratique.startsWith('[Prévention]');
  }

  isProtection(pratique: string): boolean {
    return pratique.startsWith('[Protection]');
  }
}

