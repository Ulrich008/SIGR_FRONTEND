import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { SigrSwal as Swal } from '../../core/utils/sigr-swal';

import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { AuthService } from '../../core/services/auth.service';
import { MinistereService } from '../../core/services/ministere.service';
import { MinistereResponse } from '../../core/models/ministere.model';
import { CampagneActualisationService } from '../../core/services/campagne-actualisation.service';
import { CampagneActualisationResponse, SemestreCourant } from '../../core/models/campagne-actualisation.model';
import { DatePickerComponent } from '../../shared/date-picker/date-picker.component';
import { echeanceCampagne, formatDateFr, telechargerBlob, tailleFichier } from './campagnes-utils';
import { OptionsRecherchePipe, SearchableSelectComponent } from '../../shared/searchable-select/searchable-select.component';

interface OptionSemestre { annee: number; semestre: number; libelle: string; }

/**
 * INStaD n° 4 : campagnes semestrielles d'actualisation de la cartographie.
 * Historique des campagnes et lancement par le CMMR (note du SGM jointe).
 */
@Component({
  standalone: true,
  selector: 'app-campagnes-list',
  imports: [CommonModule, FormsModule, RouterModule, MainLayoutComponent, DatePickerComponent, SearchableSelectComponent, OptionsRecherchePipe],
  templateUrl: './campagnes-list.component.html'
})
export class CampagnesListComponent implements OnInit {
  menuItems: MenuItem[];
  campagnes: CampagneActualisationResponse[] = [];
  semestre: SemestreCourant | null = null;
  loading = false;
  error: string | null = null;

  // Lancement
  showLancement = false;
  options: OptionSemestre[] = [];
  choix = 0;
  dateLimite = '';
  noteReference = '';
  instructions = '';
  fichier: File | null = null;
  codeMinistere = '';
  ministeres: MinistereResponse[] = [];
  survol = false;
  envoi = false;
  erreurs: { note?: string; dateLimite?: string; ministere?: string } = {};

  readonly etapes = [
    { i: 'fa-calendar-day', t: 'Déclenchement semestriel', d: 'Le CMMR est alerté au début de chaque semestre, puis tous les 15 jours tant que la campagne n\'est pas lancée.' },
    { i: 'fa-file-signature', t: 'Note du SGM', d: 'La note du SGM, jointe au lancement, est l\'élément déclencheur de la campagne.' },
    { i: 'fa-bell', t: 'Alertes et relances', d: 'Propriétaires et correspondants sont alertés au lancement, puis relancés à J-7 et J-1.' },
    { i: 'fa-clock-rotate-left', t: 'Historique des versions', d: 'À la clôture, la cartographie est figée et reste consultable et exportable.' }
  ];

  readonly formatDate = formatDateFr;
  readonly taille = tailleFichier;
  readonly echeance = echeanceCampagne;

  constructor(
    private menuService: MenuService,
    private authService: AuthService,
    private service: CampagneActualisationService,
    private ministereService: MinistereService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  get canLancer(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'CMMR']);
  }

  get estSuperAdmin(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN']);
  }

  get enCours(): CampagneActualisationResponse | undefined {
    return this.campagnes.find(c => c.statut === 'EN_COURS');
  }

  get historique(): CampagneActualisationResponse[] {
    return this.campagnes.filter(c => c !== this.enCours);
  }

  get aujourdhui(): string {
    return new Date().toISOString().slice(0, 10);
  }

  /** Première date possible pour la date limite (strictement après aujourd'hui) */
  readonly demain = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    forkJoin({ campagnes: this.service.lister(), semestre: this.service.semestreCourant() }).subscribe({
      next: ({ campagnes, semestre }) => {
        this.campagnes = campagnes;
        this.semestre = semestre;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les campagnes';
        this.cdr.detectChanges();
      }
    });
  }

  // ---------- Lancement ----------

  ouvrirLancement(): void {
    if (!this.semestre) return;
    const { annee, semestre } = this.semestre;
    const suivant = semestre === 1 ? { annee, semestre: 2 } : { annee: annee + 1, semestre: 1 };
    this.options = [
      { annee, semestre, libelle: `Semestre ${semestre} ${annee} (en cours)` },
      { ...suivant, libelle: `Semestre ${suivant.semestre} ${suivant.annee} (à venir)` }
    // Le super admin choisit le ministère dans la fenêtre : le contrôle des doublons se fait côté serveur
    ].filter(o => this.estSuperAdmin || !this.campagnes.some(c => c.annee === o.annee && c.semestre === o.semestre));
    this.choix = 0;
    // Par défaut : 30 jours pour réévaluer
    const d = new Date(); d.setDate(d.getDate() + 30);
    this.dateLimite = d.toISOString().slice(0, 10);
    this.noteReference = '';
    this.instructions = '';
    this.fichier = null;
    this.erreurs = {};
    this.showLancement = true;
    if (this.estSuperAdmin && !this.ministeres.length) {
      this.ministereService.getAll().subscribe({ next: m => { this.ministeres = m; this.cdr.detectChanges(); } });
    }
  }

  fermerLancement(): void {
    this.showLancement = false;
  }

  onFichier(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.choisirFichier(input.files?.[0] ?? null);
    input.value = '';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.survol = false;
    this.choisirFichier(event.dataTransfer?.files?.[0] ?? null);
  }

  private choisirFichier(f: File | null): void {
    this.erreurs.note = undefined;
    if (!f) return;
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['pdf', 'doc', 'docx', 'odt', 'png', 'jpg', 'jpeg'].includes(ext)) {
      this.erreurs.note = 'Format accepté : PDF, Word (doc, docx, odt) ou image (png, jpg).';
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      this.erreurs.note = 'La note ne doit pas dépasser 5 Mo.';
      return;
    }
    this.fichier = f;
  }

  lancer(): void {
    this.erreurs = {};
    if (!this.fichier) this.erreurs.note = 'La note du SGM est obligatoire : c\'est l\'élément déclencheur de la campagne.';
    if (!this.dateLimite || this.dateLimite <= this.aujourdhui) this.erreurs.dateLimite = 'La date limite doit être postérieure à aujourd\'hui.';
    if (this.estSuperAdmin && !this.codeMinistere) this.erreurs.ministere = 'Choisissez le ministère.';
    const option = this.options[this.choix];
    if (Object.keys(this.erreurs).length || !option || !this.fichier) return;

    this.envoi = true;
    this.service.lancer({
      annee: option.annee, semestre: option.semestre, dateLimite: this.dateLimite,
      instructions: this.instructions.trim() || undefined,
      noteReference: this.noteReference.trim() || undefined,
      codeMinistere: this.estSuperAdmin ? this.codeMinistere : undefined,
      note: this.fichier
    }).subscribe({
      next: c => {
        this.envoi = false;
        this.showLancement = false;
        Swal.fire({
          title: 'Campagne lancée',
          html: `${c.libelle} : <b>${c.nbRisques}</b> risque(s) à réévaluer avant le <b>${this.formatDate(c.dateLimite)}</b>.<br>Les propriétaires des risques ont été alertés.`,
          icon: 'success'
        }).then(() => this.router.navigate(['/campagnes-actualisation', c.code]));
      },
      error: err => {
        this.envoi = false;
        Swal.fire({ title: 'Lancement impossible', text: err?.message || 'Erreur', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }

  // ---------- Téléchargements ----------

  telechargerNote(c: CampagneActualisationResponse, event?: Event): void {
    event?.stopPropagation();
    this.service.note(c.code).subscribe({
      next: b => telechargerBlob(b, c.noteNomFichier),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Note indisponible', icon: 'error' })
    });
  }

  exporter(c: CampagneActualisationResponse, event?: Event): void {
    event?.stopPropagation();
    this.service.exportExcel(c.code).subscribe({
      next: b => telechargerBlob(b, `campagne_${c.code.toLowerCase()}.xlsx`),
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Export impossible', icon: 'error' })
    });
  }
}
