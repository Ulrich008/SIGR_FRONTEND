import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { ApercuPreuveComponent, PreuveAApercevoir } from '../../../../shared/apercu-preuve/apercu-preuve.component';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { IndicateurPerformanceService } from '../../../../core/services/indicateur-performance.service';
import { IndicateurPerformanceResponse } from '../../../../core/models/indicateur-performance.model';
import { AuthService } from '../../../../core/services/auth.service';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { PreuveIndicateurService } from '../../../../core/services/preuve-indicateur.service';
import { PreuveIndicateurResponse } from '../../../../core/models/preuve-indicateur.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-indicateurs-detail',
  imports: [ChargementComponent, CommonModule, FormsModule, RouterModule, MainLayoutComponent, ApercuPreuveComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './indicateurs-detail.component.html'
})
export class IndicateursDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  indicateur: IndicateurPerformanceResponse | null = null;
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];

  // ─── Preuves de mise en œuvre (IGF 1.4) ──────────────────────────────────
  preuves: PreuveIndicateurResponse[] = [];
  preuvesLoading = false;
  preuvesError: string | null = null;
  fichierSelectionne: File | null = null;
  descriptionPreuve = '';
  depotEnCours = false;
  readonly extensionsAcceptees = PreuveIndicateurService.EXTENSIONS_ACCEPTEES;

  constructor(
    private indicateurService: IndicateurPerformanceService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private preuveService: PreuveIndicateurService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.loadIndicateur();
  }

  loadIndicateur(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.router.navigate(['/indicateurs']);
      return;
    }

    this.loading = true;
    this.error = null;
    this.indicateurService.getByCode(code).subscribe({
      next: (indicateur) => {
        this.indicateur = indicateur;
        this.loading = false;
        this.cdr.detectChanges();
        this.chargerPreuves();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger l\'indicateur';
        this.cdr.detectChanges();
      }
    });
  }

  editIndicateur(): void {
    if (this.indicateur) {
      this.router.navigate(['/indicateurs', this.indicateur.code, 'edit']);
    }
  }

  // ─── Preuves ─────────────────────────────────────────────────────────────

  /** Mêmes profils que l'autorisation backend du dépôt/suppression */
  /** Preuve ouverte dans la fenêtre d'aperçu */
  apercu: PreuveAApercevoir | null = null;

  previsualisable(preuve: PreuveIndicateurResponse): boolean {
    return PreuveIndicateurService.estPrevisualisable(preuve.typeMime);
  }

  apercevoir(preuve: PreuveIndicateurResponse): void {
    if (!this.indicateur) return;
    this.apercu = { id: preuve.id, nomFichier: preuve.nomFichier, typeMime: preuve.typeMime, codeIndicateur: this.indicateur.code };
  }

  get peutGererPreuves(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION']);
  }

  chargerPreuves(): void {
    if (!this.indicateur) return;
    this.preuvesLoading = true;
    this.preuvesError = null;
    this.preuveService.lister(this.indicateur.code).subscribe({
      next: preuves => {
        this.preuves = preuves;
        this.preuvesLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.preuvesLoading = false;
        this.preuvesError = err?.message || 'Impossible de charger les preuves';
        this.cdr.detectChanges();
      }
    });
  }

  onFichierChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichier = input.files?.[0] ?? null;
    this.preuvesError = null;
    if (fichier && fichier.size > PreuveIndicateurService.TAILLE_MAX) {
      this.preuvesError = 'Le fichier dépasse la taille maximale de 5 Mo';
      input.value = '';
      this.fichierSelectionne = null;
      return;
    }
    this.fichierSelectionne = fichier;
  }

  deposerPreuve(input: HTMLInputElement): void {
    if (!this.indicateur || !this.fichierSelectionne) return;
    this.depotEnCours = true;
    this.preuvesError = null;
    this.preuveService.deposer(this.indicateur.code, this.fichierSelectionne, this.descriptionPreuve).subscribe({
      next: preuve => {
        this.preuves = [preuve, ...this.preuves];
        this.fichierSelectionne = null;
        this.descriptionPreuve = '';
        input.value = '';
        this.depotEnCours = false;
        this.cdr.detectChanges();
        Swal.fire({ title: 'Preuve ajoutée', icon: 'success', timer: 1500, showConfirmButton: false });
      },
      error: err => {
        this.depotEnCours = false;
        this.preuvesError = err?.message || 'Le téléversement a échoué';
        this.cdr.detectChanges();
      }
    });
  }

  telechargerPreuve(preuve: PreuveIndicateurResponse): void {
    if (!this.indicateur) return;
    this.preuveService.telecharger(this.indicateur.code, preuve.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const lien = document.createElement('a');
        lien.href = url;
        lien.download = preuve.nomFichier;
        lien.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.preuvesError = err?.message || 'Le téléchargement a échoué';
        this.cdr.detectChanges();
      }
    });
  }

  supprimerPreuve(preuve: PreuveIndicateurResponse): void {
    if (!this.indicateur) return;
    const code = this.indicateur.code;
    Swal.fire({
      title: 'Supprimer cette preuve ?',
      text: preuve.nomFichier,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      reverseButtons: true
    }).then(result => {
      if (!result.isConfirmed) return;
      this.preuveService.supprimer(code, preuve.id).subscribe({
        next: () => {
          this.preuves = this.preuves.filter(p => p.id !== preuve.id);
          this.cdr.detectChanges();
        },
        error: err => {
          this.preuvesError = err?.message || 'La suppression a échoué';
          this.cdr.detectChanges();
        }
      });
    });
  }

  formatTaille(octets: number): string {
    if (octets < 1024) return `${octets} o`;
    if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
    return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
  }

  goBack(): void {
    this.router.navigate(['/indicateurs']);
  }

  // ─── Utilitaires ─────────────────────────────────────────────────────────

  toNumber(value: string | undefined, defaultValue: number): number {
    if (!value) return defaultValue;
    const num = parseFloat(value);
    return isNaN(num) ? defaultValue : num;
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'Objectif atteint':
        return 'bg-emerald-100 text-emerald-700';
      case 'Plan de mitigation en cours conformément au calendrier':
        return 'bg-green-100 text-green-700';
      case 'Attention : échéance proche, suivi renforcé requis':
        return 'bg-amber-100 text-amber-700';
      case 'Échéance dépassée - Action de mitigation en retard':
        return 'bg-red-100 text-red-700';
      case 'Informations de suivi non disponibles':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  getPerformanceColor(valeurObtenue: string | number | undefined, valeurCible: string | number | undefined): string {
    const percentage = this.getPerformancePercentage(valeurObtenue, valeurCible);
    if (percentage >= 100) return 'bg-green-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-red-500';
  }

  getPerformancePercentage(valeurObtenue: string | number | undefined, valeurCible: string | number | undefined): number {
    const obtenueNum = typeof valeurObtenue === 'string' ? this.toNumber(valeurObtenue, 0) : (valeurObtenue ?? 0);
    const cibleNum = typeof valeurCible === 'string' ? this.toNumber(valeurCible, 100) : (valeurCible ?? 100);
    // Cible = 0 : une valeur obtenue également nulle atteint exactement la
    // cible (100%), plutôt que 0% comme le renvoyait l'ancienne garde.
    if (cibleNum === 0) return obtenueNum === 0 ? 100 : 0;
    return (obtenueNum / cibleNum) * 100;
  }

  formatDate(date: string | undefined): string {
    if (!date) return 'Non renseignée';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'Non renseignée';
    return d.toLocaleDateString('fr-FR');
  }

  formatValue(value: string | number | undefined, uniteMesure?: string): string {
    const numValue = typeof value === 'string' ? this.toNumber(value, 0) : (value ?? 0);
    if (!uniteMesure) return `${numValue}`;
    
    switch (uniteMesure) {
      case 'Pourcentage':
        return `${numValue}%`;
      case 'Heure':
        return `${numValue}h`;
      case 'Minute':
        return `${numValue}min`;
      case 'Jour':
        return `${numValue}j`;
      case 'Euro':
        return `${numValue}€`;
      case 'Score sur 10':
        return `${numValue}/10`;
      case 'Score sur 100':
        return `${numValue}/100`;
      case 'Mètre cube':
        return `${numValue}m³`;
      case 'Kilogramme':
        return `${numValue}kg`;
      case 'Litre':
        return `${numValue}L`;
      default:
        return `${numValue} ${uniteMesure}`;
    }
  }
}
