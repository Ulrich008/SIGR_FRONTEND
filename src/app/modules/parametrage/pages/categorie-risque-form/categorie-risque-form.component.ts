import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { OptionsRecherchePipe, SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { CategorieRisqueService } from '../../../../core/services/categorie-risque.service';
import { UniteAdministrativeService } from '../../../../core/services/unite-administrative.service';
import { MinistereService } from '../../../../core/services/ministere.service';
import { CategorieRisqueRequest, CategorieRisqueResponse } from '../../../../core/models/categorie-risque.model';
import { MinistereResponse } from '../../../../core/models/ministere.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/** Ajout ou modification d'une catégorie de risques (page dédiée) */
@Component({
  standalone: true,
  selector: 'app-categorie-risque-form',
  imports: [ChargementComponent, CommonModule, FormsModule, MainLayoutComponent, PageHeaderComponent, SearchableSelectComponent, OptionsRecherchePipe],
  templateUrl: './categorie-risque-form.component.html'
})
export class CategorieRisqueFormComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  enregistrement = false;
  error: string | null = null;

  ministeres: MinistereResponse[] = [];
  uniteOptions: SearchableSelectOption[] = [];
  superAdmin = false;

  /** Code de la catégorie modifiée (null en ajout) */
  codeEdition: string | null = null;
  edition: (CategorieRisqueRequest & { codeOrigine?: string }) | null = null;

  constructor(
    private menuService: MenuService,
    private authService: AuthService,
    private service: CategorieRisqueService,
    private uniteService: UniteAdministrativeService,
    private ministereService: MinistereService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.superAdmin = this.authService.hasRole('SUPER_ADMIN');
    this.codeEdition = this.route.snapshot.paramMap.get('code');
    this.charger();
  }

  private charger(): void {
    this.loading = true;
    forkJoin({
      categories: this.codeEdition ? this.service.getAll() : of([] as CategorieRisqueResponse[]),
      unites: this.uniteService.getAll().pipe(catchError(() => of([]))),
      ministeres: this.superAdmin ? this.ministereService.getAll().pipe(catchError(() => of([]))) : of([])
    }).subscribe({
      next: d => {
        this.ministeres = d.ministeres as MinistereResponse[];
        this.uniteOptions = (d.unites as { code: string; libelle: string }[])
          .map(u => ({ value: u.code, label: `${u.code} - ${u.libelle}` }));

        if (this.codeEdition) {
          const c = d.categories.find(x => x.code === this.codeEdition);
          if (!c) {
            this.error = 'Catégorie introuvable.';
          } else if (!this.superAdmin && !c.codeMinistere) {
            this.error = 'Cette catégorie commune est gérée par le super administrateur.';
          } else {
            this.edition = {
              codeOrigine: c.code,
              code: c.code,
              libelle: c.libelle,
              description: c.description || '',
              actif: c.actif,
              codeMinistere: c.codeMinistere || null,
              codeUniteSuivi: c.codeUniteSuivi || null
            };
          }
        } else {
          this.edition = { libelle: '', description: '', actif: true, codeMinistere: null, codeUniteSuivi: null };
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger la catégorie';
        this.cdr.detectChanges();
      }
    });
  }

  annuler(): void {
    this.router.navigate(['/categories-risques']);
  }

  enregistrer(): void {
    if (!this.edition) return;
    if (!this.edition.libelle?.trim()) {
      Swal.fire({ title: 'Libellé obligatoire', text: 'Saisissez le libellé de la catégorie.', icon: 'warning' });
      return;
    }
    const { codeOrigine, ...req } = this.edition;
    const appel = codeOrigine ? this.service.update(codeOrigine, req) : this.service.create(req);
    this.enregistrement = true;
    appel.subscribe({
      next: () => {
        this.enregistrement = false;
        Swal.fire({ title: 'Enregistré', text: 'La catégorie a été enregistrée.', icon: 'success', timer: 1500, showConfirmButton: false });
        this.router.navigate(['/categories-risques']);
      },
      error: e => {
        this.enregistrement = false;
        Swal.fire({ title: 'Erreur', text: e?.message || 'Enregistrement impossible', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }
}
