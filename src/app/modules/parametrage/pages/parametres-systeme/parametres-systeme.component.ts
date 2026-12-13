import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';
import { ParametreSysteme, ParametreSystemeService } from '../../../../core/services/parametre-systeme.service';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
/** DGI : délais des alertes et relances réglables par l'administrateur */
@Component({
  standalone: true,
  selector: 'app-parametres-systeme',
  imports: [ChargementComponent, CommonModule, FormsModule, MainLayoutComponent, PageHeaderComponent],
  templateUrl: './parametres-systeme.component.html'
})
export class ParametresSystemeComponent implements OnInit {
  menuItems: MenuItem[];
  loading = false;
  error: string | null = null;
  parametres: ParametreSysteme[] = [];
  valeurs: Record<string, string> = {};
  enCours: string | null = null;

  constructor(private menuService: MenuService, private service: ParametreSystemeService, private cdr: ChangeDetectorRef) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    this.charger();
  }

  /** Calculés une seule fois au chargement : des getters recréant les
   *  tableaux à chaque détection de changements faisaient reconstruire
   *  les lignes (et leurs ngModel) en boucle, figeant la page. */
  groupes: { titre: string; liste: ParametreSysteme[] }[] = [];

  charger(): void {
    this.loading = true;
    this.service.getAll().subscribe({
      next: p => {
        this.parametres = p;
        this.valeurs = Object.fromEntries(p.map(x => [x.cle, x.valeur]));
        // Les délais de session restent à leurs valeurs par défaut, non affichés
        this.groupes = [
          { titre: 'Alertes et relances', liste: p.filter(x => !x.cle.startsWith('SESSION_')) }
        ];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger les paramètres';
        this.cdr.detectChanges();
      }
    });
  }

  parCle = (_: number, p: ParametreSysteme) => p.cle;

  modifie(p: ParametreSysteme): boolean {
    return String(this.valeurs[p.cle] ?? '') !== p.valeur;
  }

  enregistrer(p: ParametreSysteme): void {
    this.enCours = p.cle;
    this.service.update(p.cle, String(this.valeurs[p.cle])).subscribe({
      next: () => {
        this.enCours = null;
        Swal.fire({
          title: 'Paramètre enregistré',
          icon: 'success', timer: 2000, showConfirmButton: false
        });
        this.charger();
      },
      error: e => {
        this.enCours = null;
        Swal.fire({ title: 'Valeur refusée', text: e?.message, icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }
}
