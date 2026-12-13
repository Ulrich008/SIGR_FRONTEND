import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { NotificationService } from '../../core/services/notification.service';
import { MinistereService } from '../../core/services/ministere.service';
import { SearchableSelectComponent, SearchableSelectOption } from '../../shared/searchable-select/searchable-select.component';
import { AuthService } from '../../core/services/auth.service';
import { NotificationResponse } from '../../core/models/notification.model';
import { depuis, libelleTypeNotification, lienNotification } from '../../core/utils/notification-libelles';

type Genre = 'TRANSMISSION' | 'DECISION' | 'CAMPAGNE' | 'RAPPEL';

interface Jour {
  libelle: string;
  notifications: NotificationResponse[];
}

/**
 * Centre de notifications : fil chronologique des événements faits par
 * d'autres profils et qui concernent l'utilisateur (transmissions, décisions,
 * campagnes, rappels). Une notification est lue dès qu'on l'ouvre.
 */
@Component({
  standalone: true,
  selector: 'app-notifications-list',
  imports: [CommonModule, FormsModule, RouterModule, MainLayoutComponent, SearchableSelectComponent],
  templateUrl: './notifications-list.component.html'
})
export class NotificationsListComponent implements OnInit {
  readonly GENRES: { code: Genre; libelle: string }[] = [
    { code: 'TRANSMISSION', libelle: 'Transmissions' },
    { code: 'DECISION', libelle: 'Décisions' },
    { code: 'CAMPAGNE', libelle: 'Campagnes' },
    { code: 'RAPPEL', libelle: 'Rappels' }
  ];

  notifications: NotificationResponse[] = [];
  jours: Jour[] = [];
  onglet: 'NON_LUES' | 'LUES' = 'NON_LUES';
  genreFiltre: Genre | null = null;
  recherche = '';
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
      ? this.notificationService.getByMinistere(this.ministereChoisi, 'NOTIFICATION')
      : this.notificationService.getAll('NOTIFICATION');
    source.subscribe({
      next: (notifications) => {
        this.notifications = notifications;
        this.regrouper();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les notifications';
        this.cdr.detectChanges();
      }
    });
  }

  get nonLues(): number {
    return this.notifications.filter(n => !n.lu).length;
  }

  /** Ancienneté de la notification la plus récente */
  get derniereRecue(): string {
    const dates = this.notifications.map(n => new Date(n.dateAlerte).getTime());
    return dates.length ? depuis(new Date(Math.max(...dates)).toISOString()) : '';
  }

  get lues(): number {
    return this.notifications.filter(n => n.lu).length;
  }

  /** Compteur de l'en-tête : notifications non lues de ce genre */
  compter(genre: Genre): number {
    return this.notifications.filter(n => !n.lu && this.genre(n) === genre).length;
  }

  choisirOnglet(onglet: 'NON_LUES' | 'LUES'): void {
    this.onglet = onglet;
    this.regrouper();
  }

  choisirGenre(genre: Genre | null): void {
    this.genreFiltre = this.genreFiltre === genre ? null : genre;
    this.regrouper();
  }

  libelleGenre(genre: Genre): string {
    return this.GENRES.find(g => g.code === genre)?.libelle ?? genre;
  }

  get nombreAffichees(): number {
    return this.jours.reduce((n, j) => n + j.notifications.length, 0);
  }

  genre(n: NotificationResponse): Genre {
    const t = n.type;
    if (t.endsWith('_EN_ATTENTE_VALIDATION')) return 'TRANSMISSION';
    if (t.endsWith('_DECISION_VALIDATION') || t === 'PARTAGE_EVALUATION_REPONSE') return 'DECISION';
    if (t === 'PARTAGE_EVALUATION_RECU') return 'TRANSMISSION';
    if (t === 'CAMPAGNE_LANCEE' || t === 'CAMPAGNE_CLOTUREE') return 'CAMPAGNE';
    return 'RAPPEL';
  }

  private correspond(n: NotificationResponse): boolean {
    if (this.onglet === 'NON_LUES' ? n.lu : !n.lu) return false;
    if (this.genreFiltre && this.genre(n) !== this.genreFiltre) return false;
    const terme = this.recherche.trim().toLowerCase();
    return !terme
      || n.titre.toLowerCase().includes(terme)
      || n.description.toLowerCase().includes(terme)
      || (n.libelleElement || '').toLowerCase().includes(terme)
      || (n.codeElement || '').toLowerCase().includes(terme)
      || (n.libelleProcessus || '').toLowerCase().includes(terme);
  }

  /** Fil groupé par jour, du plus récent au plus ancien */
  regrouper(): void {
    const liste = this.notifications
      .filter(n => this.correspond(n))
      .sort((a, b) => new Date(b.dateAlerte).getTime() - new Date(a.dateAlerte).getTime());
    const parJour = new Map<string, NotificationResponse[]>();
    for (const n of liste) {
      const cle = this.libelleJour(n.dateAlerte);
      if (!parJour.has(cle)) parJour.set(cle, []);
      parJour.get(cle)!.push(n);
    }
    this.jours = [...parJour.entries()].map(([libelle, notifications]) => ({ libelle, notifications }));
  }

  private libelleJour(date: string): string {
    const d = new Date(date);
    const debut = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const ecart = Math.round((debut(new Date()) - debut(d)) / 86_400_000);
    if (ecart === 0) return 'Aujourd\'hui';
    if (ecart === 1) return 'Hier';
    const texte = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return texte.charAt(0).toUpperCase() + texte.slice(1);
  }

  /** Ouvre l'élément concerné et marque la notification comme lue */
  ouvrir(n: NotificationResponse): void {
    if (!n.lu && !this.lectureSeule) {
      this.notificationService.markAsRead(n.id).subscribe();
      n.lu = true;
    }
    this.router.navigate(lienNotification(n) ?? ['/notifications', n.id]);
  }

  voirDetail(n: NotificationResponse, event: Event): void {
    event.stopPropagation();
    this.router.navigate(['/notifications', n.id]);
  }

  basculerLu(n: NotificationResponse, event: Event): void {
    event.stopPropagation();
    if (n.lu) return;
    this.notificationService.markAsRead(n.id).subscribe({
      next: (maj) => {
        this.notifications = this.notifications.map(x => x.id === maj.id ? maj : x);
        this.regrouper();
        this.cdr.detectChanges();
      }
    });
  }

  toutLire(): void {
    if (this.nonLues === 0) return;
    this.notificationService.markAllAsRead('NOTIFICATION').subscribe({
      next: () => this.charger(),
      error: (err) => {
        this.error = err?.message || 'Impossible de marquer les notifications comme lues';
        this.cdr.detectChanges();
      }
    });
  }

  libelleType(n: NotificationResponse): string {
    return libelleTypeNotification(n.type);
  }

  depuis(date: string): string {
    return depuis(date);
  }

  /** Décision : refus / demande de correction si le titre ou le message l'indique */
  estDefavorable(n: NotificationResponse): boolean {
    const texte = (n.titre + ' ' + n.description).toLowerCase();
    return this.genre(n) === 'DECISION' && /(rejet|refus|défavorable|correction|retourn)/.test(texte);
  }

  /** Couleur d'un genre : pastille de l'en-tête et barre latérale des cartes */
  barre(genre: Genre): string {
    switch (genre) {
      case 'TRANSMISSION': return 'bg-sky-500';
      case 'DECISION':     return 'bg-emerald-500';
      case 'CAMPAGNE':     return 'bg-violet-500';
      default:             return 'bg-slate-400';
    }
  }

  icone(n: NotificationResponse): { classe: string; couleur: string } {
    switch (this.genre(n)) {
      case 'TRANSMISSION': return { classe: 'fa-paper-plane', couleur: 'bg-sky-50 text-sky-600 ring-sky-100' };
      case 'DECISION':
        return this.estDefavorable(n)
          ? { classe: 'fa-rotate-left', couleur: 'bg-rose-50 text-rose-600 ring-rose-100' }
          : { classe: 'fa-gavel', couleur: 'bg-emerald-50 text-emerald-600 ring-emerald-100' };
      case 'CAMPAGNE': return { classe: n.type === 'CAMPAGNE_CLOTUREE' ? 'fa-flag-checkered' : 'fa-calendar-days', couleur: 'bg-violet-50 text-violet-600 ring-violet-100' };
      default:         return { classe: 'fa-bell', couleur: 'bg-slate-50 text-slate-600 ring-slate-100' };
    }
  }
}
