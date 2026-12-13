import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../../../shared/pagination/pagination.component';
import { JournalSecuriteService } from '../../../../core/services/journal-securite.service';
import {
  GROUPES_EVENEMENT_SECURITE,
  JournalSecuriteEntree,
  LIBELLES_EVENEMENT_SECURITE,
  TypeEvenementSecurite
} from '../../../../core/models/journal-securite.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/**
 * DGI : consultation du journal de sécurité (habilitations, connexions,
 * accès aux données personnelles). L'administrateur ne voit que les
 * comptes de son ministère.
 */
@Component({
  standalone: true,
  selector: 'app-journal-securite',
  imports: [ChargementComponent, CommonModule, FormsModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './journal-securite.component.html'
})
export class JournalSecuriteComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  error: string | null = null;

  entrees: JournalSecuriteEntree[] = [];
  page = 0;
  totalPages = 0;
  total = 0;
  taille = 20;

  matricule = '';
  groupe = '';
  jours = 30;

  groupes = GROUPES_EVENEMENT_SECURITE;
  libelles = LIBELLES_EVENEMENT_SECURITE;

  constructor(private menuService: MenuService, private service: JournalSecuriteService, private cdr: ChangeDetectorRef) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.rechercher(0);
  }

  changerTaille(taille: number): void {
    this.taille = taille;
    // la pagination émet ensuite currentPageChange(1), qui relance la recherche
  }

  rechercher(page = 0): void {
    this.loading = true;
    this.error = null;
    const types: TypeEvenementSecurite[] = this.groupes.find(g => g.libelle === this.groupe)?.types ?? [];
    this.service.rechercher({ matricule: this.matricule.trim(), types, jours: this.jours || undefined, page, taille: this.taille }).subscribe({
      next: r => {
        this.entrees = r.content;
        this.page = r.number;
        this.totalPages = r.totalPages;
        this.total = r.totalElements;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger le journal';
        this.cdr.detectChanges();
      }
    });
  }

  classeType(t: TypeEvenementSecurite): string {
    if (t === 'CONNEXION_ECHOUEE' || t === 'COMPTE_REVOQUE' || t === 'COMPTE_SUPPRIME') return 'bg-red-100 text-red-700';
    if (t === 'COMPTE_SUSPENDU') return 'bg-orange-100 text-orange-700';
    if (t.startsWith('DONNEES_')) return 'bg-sky-100 text-sky-700';
    if (t === 'CONNEXION_REUSSIE') return 'bg-slate-100 text-slate-600';
    return 'bg-emerald-100 text-emerald-700';
  }
}
