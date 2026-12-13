import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { CategorieNotification, NotificationResponse, TypeNotification } from '../../../../core/models/notification.model';
import { CATEGORIES, libelleTypeNotification, lienNotification } from '../../../../core/utils/notification-libelles';
import { AuthService } from '../../../../core/services/auth.service';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-alertes-detail',
  imports: [ChargementComponent, CommonModule, RouterModule, MainLayoutComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './alertes-detail.component.html'
})
export class AlertesDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  notification: NotificationResponse | null = null;
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  categorie: CategorieNotification = 'ALERTE';

  get textes() {
    return CATEGORIES[this.categorie];
  }

  constructor(
    private notificationService: NotificationService,
    private authService: AuthService,
    private menuService: MenuService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
    this.categorie = this.route.snapshot.data['categorie'] ?? 'ALERTE';
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate([this.textes.base]);
      return;
    }
    this.loadNotification(id);
  }

  loadNotification(id: string): void {
    this.loading = true;
    this.error = null;
    this.notificationService.getById(id).subscribe({
      next: (notification) => {
        this.notification = notification;
        this.loading = false;
        this.cdr.detectChanges();

        // Une notification est lue à l'ouverture ; une alerte reste à traiter
        // tant que l'utilisateur ne l'a pas marquée comme traitée.
        if (!notification.lu && this.categorie === 'NOTIFICATION') {
          this.notificationService.markAsRead(id).subscribe({
            next: (updated) => {
              this.notification = updated;
              this.cdr.detectChanges();
            }
          });
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger cette notification';
        this.cdr.detectChanges();
      }
    });
  }

  /** Lien vers l'élément concerné, selon le type de notification. */
  get lienElement(): string[] | null {
    return this.notification ? lienNotification(this.notification) : null;
  }

  /** Alerte : l'utilisateur indique l'avoir traitée */
  marquerTraitee(): void {
    if (!this.notification || this.notification.lu) return;
    this.notificationService.markAsRead(this.notification.id).subscribe({
      next: (updated) => { this.notification = updated; this.cdr.detectChanges(); }
    });
  }

  getSeveriteBadgeClass(severite: string): string {
    switch (severite) {
      case 'CRITIQUE': return 'bg-red-100 text-red-700';
      case 'HAUTE':    return 'bg-orange-100 text-orange-700';
      case 'MOYENNE':  return 'bg-violet-100 text-violet-700';
      case 'FAIBLE':   return 'bg-blue-100 text-blue-700';
      default:         return 'bg-slate-100 text-slate-600';
    }
  }

  getSeveriteIcon(severite: string): string {
    switch (severite) {
      case 'CRITIQUE': return '🔴';
      case 'HAUTE':    return '🟠';
      case 'MOYENNE':  return '🟡';
      case 'FAIBLE':   return '🔵';
      default:         return '⚪';
    }
  }

  getTypeLabel(type: TypeNotification | string): string {
    return libelleTypeNotification(type);
  }

  retour(): void {
    this.router.navigate([this.textes.base]);
  }
}
