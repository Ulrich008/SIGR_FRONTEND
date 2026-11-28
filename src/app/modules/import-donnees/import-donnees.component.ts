import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../layout/sidebar/sidebar.component';
import { MenuService } from '../../core/services/menu.service';
import { AuthService } from '../../core/services/auth.service';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { SigrSwal as Swal } from '../../core/utils/sigr-swal';
import { ImportDonneesService, ImportRapport, TypeImport } from '../../core/services/import-donnees.service';

interface TypeImportDef {
  type: TypeImport;
  libelle: string;
  description: string;
  lien: string;
  roles: string[];
}

/**
 * DGI (import de fichiers existants) : téléchargement des modèles,
 * analyse du fichier (rapport des anomalies), puis import « tout ou rien ».
 */
@Component({
  standalone: true,
  selector: 'app-import-donnees',
  imports: [CommonModule, RouterModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent],
  templateUrl: './import-donnees.component.html'
})
export class ImportDonneesComponent {
  /** Pagination du tableau des anomalies */
  pageAnomalies = 1;
  anomaliesParPage = 20;

  get anomaliesPage() {
    const debut = (this.pageAnomalies - 1) * this.anomaliesParPage;
    return this.rapport?.anomalies.slice(debut, debut + this.anomaliesParPage) ?? [];
  }

  menuItems: MenuItem[];

  readonly tous: TypeImportDef[] = [
    { type: 'PROCESSUS', libelle: 'Processus', description: 'Liste des processus / missions, avec leurs finalités, unité et pilote.', lien: '/processus',
      roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE'] },
    { type: 'RISQUES', libelle: 'Risques (cartographie)', description: 'Risques identifiés rattachés aux processus et catégories existants.', lien: '/risques',
      roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE'] },
    { type: 'PLANS_MITIGATION', libelle: 'Plans de mitigation', description: 'Plans couvrant un ou plusieurs risques existants.', lien: '/plans-mitigation',
      roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION'] },
    { type: 'ACTIONS', libelle: 'Actions de mitigation', description: 'Actions des plans : délais, responsables, coûts.', lien: '/actions',
      roles: ['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_ACTION'] }
  ];
  types: TypeImportDef[];

  selection: TypeImportDef;
  fichier: File | null = null;
  rapport: ImportRapport | null = null;
  enCours = false;

  constructor(
    private menuService: MenuService,
    private authService: AuthService,
    private service: ImportDonneesService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
    this.types = this.tous.filter(t => this.authService.hasAnyRole(t.roles));
    this.selection = this.types[0] ?? this.tous[0];
  }

  choisir(t: TypeImportDef): void {
    this.selection = t;
    this.fichier = null;
    this.rapport = null;
  }

  telechargerModele(): void {
    this.service.modele(this.selection.type).subscribe({
      next: blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `modele_import_${this.selection.type.toLowerCase()}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      },
      error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Modèle indisponible', icon: 'error' })
    });
  }

  onFichier(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fichier = input.files?.[0] ?? null;
    this.rapport = null;
    if (this.fichier) this.lancer(true);
    input.value = '';
  }

  /** Analyse (simulation) puis, si aucune anomalie, import réel */
  lancer(simulation: boolean): void {
    if (!this.fichier) return;
    this.enCours = true;
    this.service.importer(this.selection.type, this.fichier, simulation).subscribe({
      next: r => {
        this.rapport = r;
        this.pageAnomalies = 1;
        this.enCours = false;
        this.cdr.detectChanges();
        if (!simulation && r.importees > 0) {
          Swal.fire({ title: 'Import terminé', text: `${r.importees} élément(s) importé(s).`, icon: 'success' });
          this.fichier = null;
        }
      },
      error: e => {
        this.enCours = false;
        Swal.fire({ title: 'Fichier refusé', text: e?.message || 'Import impossible', icon: 'error' });
        this.cdr.detectChanges();
      }
    });
  }

  confirmerImport(): void {
    if (!this.rapport) return;
    Swal.fire({
      title: 'Importer ces données ?',
      text: `${this.rapport.lignesValides} ligne(s) seront enregistrées.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Importer',
      cancelButtonText: 'Annuler'
    }).then(r => { if (r.isConfirmed) this.lancer(false); });
  }

  /** Rapport des anomalies à corriger, au format CSV (Excel) */
  telechargerAnomalies(): void {
    if (!this.rapport) return;
    const echapper = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`;
    const lignes = ['Ligne;Colonne;Anomalie', ...this.rapport.anomalies.map(a =>
      [a.ligne, echapper(a.colonne || ''), echapper(a.message)].join(';'))];
    const blob = new Blob(['﻿' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anomalies_import_${this.selection.type.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
}
