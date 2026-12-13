import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { NotificationResponse, SeveriteAlerte } from '../../../../core/models/notification.model';
import { depuis, libelleTypeNotification, lienNotification } from '../../../../core/utils/notification-libelles';
import { MinistereService } from '../../../../core/services/ministere.service';
import { SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { AuthService } from '../../../../core/services/auth.service';

interface GroupeSeverite {
  severite: SeveriteAlerte;
  libelle: string;
  alertes: NotificationResponse[];
}

/**
 * Centre d'alertes : chaque alerte est une action attendue de l'utilisateur
 * et non faite dans le délai (72 h par défaut). L'écran est une liste de tâches :
 * « À traiter » / « Traitées », regroupées par sévérité, avec l'action « Traiter ».
 */
@Component({
  standalone: true,
  selector: 'app-alertes-list',
  imports: [CommonModule, FormsModule, RouterModule, MainLayoutComponent, SearchableSelectComponent],
  templateUrl: './alertes-list.component.html'
})
export class AlertesListComponent implements OnInit {
  readonly SEVERITES: { code: SeveriteAlerte; libelle: string }[] = [
    { code: 'CRITIQUE', libelle: 'Critique' },
    { code: 'HAUTE', libelle: 'Haute' },
    { code: 'MOYENNE', libelle: 'Moyenne' },
    { code: 'FAIBLE', libelle: 'Faible' }
  ];

  alertes: NotificationResponse[] = [];
  onglet: 'A_TRAITER' | 'TRAITEES' = 'A_TRAITER';
  severite: SeveriteAlerte | null = null;
  recherche = '';
  groupes: GroupeSeverite[] = [];
  traiteesFiltrees: NotificationResponse[] = [];
  /** Super admin : consultation des messages d'un ministère ('' = mes propres messages) */
  estSuperAdmin = false;
  ministeres: { code: string; nom: string; sigle?: string }[] = [];
  ministereChoisi = '';
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];

  constructor(
    private notificationService: NotificationService,
    private authService: AuthService,
    private ministereService: MinistereService,
    private menuService: MenuService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.estSuperAdmin = this.authService.hasAnyRole(['SUPER_ADMIN']);
    if (this.estSuperAdmin) {
      this.ministereService.getAll().subscribe({
        next: (ms) => {
          this.ministeres = ms.map(m => ({ code: m.code, nom: m.nom, sigle: m.sigle }))
            .sort((a, b) => a.nom.localeCompare(b.nom));
          this.cdr.detectChanges();
        }
      });
    }
    this.charger();
  }

  /** Lecture seule : messages d'autres agents, on ne les marque pas à leur place */
  get lectureSeule(): boolean {
    return !!this.ministereChoisi;
  }

  get ministereLibelle(): string {
    const m = this.ministeres.find(x => x.code === this.ministereChoisi);
    return m ? (m.sigle || m.nom) : '';
  }

  get optionsMinisteres(): SearchableSelectOption[] {
    if (this.optionsCache.source !== this.ministeres) {
      this.optionsCache = {
        source: this.ministeres,
        options: this.ministeres.map(m => ({ value: m.code, label: (m.sigle ? m.sigle + ' — ' : '') + m.nom }))
      };
    }
    return this.optionsCache.options;
  }
  private optionsCache: { source: unknown; options: SearchableSelectOption[] } = { source: null, options: [] };

  choisirMinistere(code: string): void {
    if (code === this.ministereChoisi) return;
    this.ministereChoisi = code;
    this.charger();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    const source = this.ministereChoisi
      ? this.notificationService.getByMinistere(this.ministereChoisi, 'ALERTE')
      : this.notificationService.getAll('ALERTE');
    source.subscribe({
      next: (alertes) => {
        this.alertes = alertes;
        this.filtrer();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les alertes';
        this.cdr.detectChanges();
      }
    });
  }

  get aTraiter(): NotificationResponse[] {
    return this.alertes.filter(a => !a.lu);
  }

  get traitees(): NotificationResponse[] {
    return this.alertes.filter(a => a.lu);
  }

  compter(severite: SeveriteAlerte): number {
    return this.aTraiter.filter(a => a.severite === severite).length;
  }

  /** Plus ancienne alerte encore à traiter */
  get plusAncienne(): string {
    const dates = this.aTraiter.map(a => new Date(a.dateAlerte).getTime());
    return dates.length ? depuis(new Date(Math.min(...dates)).toISOString()) : '';
  }

  choisirOnglet(onglet: 'A_TRAITER' | 'TRAITEES'): void {
    this.onglet = onglet;
    this.filtrer();
  }

  choisirSeverite(severite: SeveriteAlerte | null): void {
    this.severite = this.severite === severite ? null : severite;
    this.onglet = 'A_TRAITER';
    this.filtrer();
  }

  filtrer(): void {
    const terme = this.recherche.trim().toLowerCase();
    const correspond = (a: NotificationResponse) => !terme
      || a.titre.toLowerCase().includes(terme)
      || a.description.toLowerCase().includes(terme)
      || (a.libelleElement || '').toLowerCase().includes(terme)
      || (a.codeElement || '').toLowerCase().includes(terme)
      || (a.libelleProcessus || '').toLowerCase().includes(terme);

    // À traiter : regroupées par sévérité, les plus anciennes d'abord (elles attendent depuis le plus longtemps)
    const ouvertes = this.aTraiter
      .filter(correspond)
      .filter(a => !this.severite || a.severite === this.severite)
      .sort((x, y) => new Date(x.dateAlerte).getTime() - new Date(y.dateAlerte).getTime());
    this.groupes = this.SEVERITES
      .map(s => ({ severite: s.code, libelle: s.libelle, alertes: ouvertes.filter(a => a.severite === s.code) }))
      .filter(g => g.alertes.length > 0);

    // Traitées : les plus récemment traitées d'abord
    this.traiteesFiltrees = this.traitees
      .filter(correspond)
      .sort((x, y) => new Date(y.dateLecture || y.dateAlerte).getTime() - new Date(x.dateLecture || x.dateAlerte).getTime());
  }

  get nombreAffichees(): number {
    return this.groupes.reduce((n, g) => n + g.alertes.length, 0);
  }

  /** Ouvre l'élément concerné pour faire l'action attendue */
  traiter(alerte: NotificationResponse): void {
    const lien = lienNotification(alerte);
    this.router.navigate(lien ?? ['/alertes', alerte.id]);
  }

  voirDetail(alerte: NotificationResponse): void {
    this.router.navigate(['/alertes', alerte.id]);
  }

  marquerTraitee(alerte: NotificationResponse, event?: Event): void {
    event?.stopPropagation();
    this.notificationService.markAsRead(alerte.id).subscribe({
      next: (maj) => {
        this.alertes = this.alertes.map(a => a.id === maj.id ? maj : a);
        this.filtrer();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error = err?.message || 'Impossible de marquer l\'alerte comme traitée';
        this.cdr.detectChanges();
      }
    });
  }

  libelleType(alerte: NotificationResponse): string {
    return libelleTypeNotification(alerte.type);
  }

  depuis(date: string | undefined): string {
    return depuis(date);
  }

  /** Attente au-delà de 7 jours : mise en évidence */
  enSouffrance(alerte: NotificationResponse): boolean {
    return Date.now() - new Date(alerte.dateAlerte).getTime() > 7 * 86_400_000;
  }

  icone(alerte: NotificationResponse): string {
    switch (alerte.type) {
      case 'VALIDATION_EN_RETARD':           return 'fa-hourglass-half';
      case 'CORRECTION_EN_RETARD':
      case 'RISQUE_EN_ATTENTE_TRANSMISSION': return 'fa-pen-to-square';
      case 'RISQUE_SANS_MITIGATION':         return 'fa-shield-halved';
      case 'RISQUE_SANS_ACTIONS_EN_COURS':   return 'fa-list-check';
      case 'INDICATEUR_SEUIL_DEPASSE':       return 'fa-gauge-high';
      case 'ACTION_EN_RETARD':               return 'fa-clock';
      case 'ACTION_ESCALADE':                return 'fa-arrow-trend-up';
      case 'ACTION_FINANCIERE_HORS_PTA':     return 'fa-coins';
      case 'RECOMMANDATION_CI_ECHUE':        return 'fa-clipboard-check';
      case 'CAMPAGNE_A_LANCER':
      case 'CAMPAGNE_ECHUE':                 return 'fa-calendar-xmark';
      default:                               return 'fa-triangle-exclamation';
    }
  }

  /** Couleurs par sévérité : barre latérale, pastille d'icône, badge, compteur */
  style(severite: SeveriteAlerte | string): { barre: string; icone: string; badge: string; carte: string } {
    switch (severite) {
      case 'CRITIQUE': return { barre: 'bg-red-600', icone: 'bg-red-50 text-red-600 ring-red-100', badge: 'bg-red-600 text-white', carte: 'border-red-200 bg-red-50/60 text-red-700' };
      case 'HAUTE':    return { barre: 'bg-orange-500', icone: 'bg-orange-50 text-orange-600 ring-orange-100', badge: 'bg-orange-500 text-white', carte: 'border-orange-200 bg-orange-50/60 text-orange-700' };
      case 'MOYENNE':  return { barre: 'bg-violet-500', icone: 'bg-violet-50 text-violet-600 ring-violet-100', badge: 'bg-violet-500 text-white', carte: 'border-violet-200 bg-violet-50/60 text-violet-700' };
      default:         return { barre: 'bg-sky-500', icone: 'bg-sky-50 text-sky-600 ring-sky-100', badge: 'bg-sky-500 text-white', carte: 'border-sky-200 bg-sky-50/60 text-sky-700' };
    }
  }
}
