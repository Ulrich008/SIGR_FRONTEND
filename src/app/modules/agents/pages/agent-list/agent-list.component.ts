import { AvatarAgentComponent } from '../../../../shared/avatar-agent/avatar-agent.component';
import { ImageReferentielService } from '../../../../core/services/image-referentiel.service';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { SigrSwal as Swal, sigrSwalButtons } from '../../../../core/utils/sigr-swal';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AgentService } from '../../../../core/services/agent.service';
import { MinistereService } from '../../../../core/services/ministere.service';
import { AgentResponse } from '../../../../core/models/agent.model';
import { ImportResult } from '../../../../core/models/import-result.model';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { PaginationComponent } from '../../../../shared/pagination/pagination.component';
import { escapeHtml } from '../../../../core/utils/html-escape.util';
import { LIBELLES_EVENEMENT_SECURITE } from '../../../../core/models/journal-securite.model';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
@Component({
  standalone: true,
  selector: 'app-agent-list',
  imports: [ChargementComponent, CommonModule, FormsModule, RouterModule, MainLayoutComponent, PageHeaderComponent, PaginationComponent, AvatarAgentComponent],
  templateUrl: './agent-list.component.html'
})
export class AgentListComponent implements OnInit {
  agents: AgentResponse[] = [];
  allAgents: AgentResponse[] = [];
  /** Agents ayant une photo (chargé une fois, pour ne demander que les photos existantes) */
  matriculesAvecPhoto = new Set<string>();
  filteredAgents: AgentResponse[] = [];
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  searchTerm: string = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;
  totalPages = 1;

  exportingPdf = false;
  importing = false;

  constructor(
    private agentService: AgentService,
    private ministereService: MinistereService,
    private router: Router,
    private authService: AuthService,
    private menuService: MenuService,
    private cdr: ChangeDetectorRef, // ← ajout
    private images: ImageReferentielService
  ) {
    this.menuItems = this.menuService.items;
  }

  get isSuperAdmin(): boolean {
    return this.authService.getCurrentUser()?.role === 'SUPER_ADMIN';
  }

  get canExportPdf(): boolean {
    const role = this.authService.getCurrentUser()?.role;
    return role === 'ADMIN' || role === 'SUPER_ADMIN';
  }

  get canImport(): boolean {
    const role = this.authService.getCurrentUser()?.role;
    return role === 'ADMIN' || role === 'SUPER_ADMIN';
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    this.loadAgents();
    this.images.listerCles('agents').subscribe({
      next: m => { this.matriculesAvecPhoto = new Set(m); this.cdr.detectChanges(); },
      error: () => { /* sans photos : les initiales s'affichent */ }
    });
  }

  loadAgents(): void {
    this.loading = true;
    this.error = null;
    this.agentService.getAll().subscribe({
      next: (agents) => {
        // Trier les agents par date de prise de service (le plus récent en haut)
        this.allAgents = agents.sort((a, b) => {
          const dateA = a.datePriseService ? new Date(a.datePriseService).getTime() : 0;
          const dateB = b.datePriseService ? new Date(b.datePriseService).getTime() : 0;
          return dateB - dateA;
        });
        
        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger les agents';
        this.cdr.detectChanges();
      }
    });
  }

  applyFilter(): void {
    const terme = this.searchTerm.trim().toLowerCase();
    this.filteredAgents = !terme
      ? this.allAgents
      : this.allAgents.filter(a =>
          a.matricule.toLowerCase().includes(terme) ||
          a.nom?.toLowerCase().includes(terme) ||
          a.prenoms?.toLowerCase().includes(terme) ||
          a.npi?.toLowerCase().includes(terme) ||
          a.role?.toLowerCase().includes(terme) ||
          a.codeProfil?.toLowerCase().includes(terme) ||
          a.libelleProfil?.toLowerCase().includes(terme) ||
          a.codeUnite?.toLowerCase().includes(terme) ||
          a.libelleUnite?.toLowerCase().includes(terme)
        );
    this.currentPage = 1;
    this.updatePagination();
  }

  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredAgents.length / this.itemsPerPage);
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    this.agents = this.filteredAgents.slice(startIndex, endIndex);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagination();
    this.cdr.detectChanges();
  }

  onItemsPerPageChange(size: number): void {
    this.itemsPerPage = size;
    this.currentPage = 1;
    this.updatePagination();
    this.cdr.detectChanges();
  }

  createAgent(): void {
    this.router.navigate(['/agents/nouveau']);
  }

  editAgent(matricule: string): void {
    this.router.navigate(['/agents', matricule, 'edit']);
  }

  /**
   * DGI : suspension (motif facultatif, tracé au journal) ou réactivation.
   * Un compte révoqué ne peut plus être réactivé.
   */
  toggleStatus(matricule: string, currentStatus: boolean): void {
    const suspendre = currentStatus;
    Swal.fire({
      title: suspendre ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?',
      text: suspendre
        ? "L'agent ne pourra plus se connecter et ses sessions en cours seront coupées. La suspension est réversible."
        : "L'agent pourra de nouveau se connecter.",
      input: suspendre ? 'textarea' : undefined,
      inputPlaceholder: 'Motif de la suspension (facultatif)',
      inputAttributes: { maxlength: '500' },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: suspendre ? 'Suspendre' : 'Réactiver',
      cancelButtonText: 'Annuler',
      reverseButtons: true
    }).then(result => {
      if (!result.isConfirmed) return;
      const motif = typeof result.value === 'string' ? result.value.trim() : undefined;
      this.loading = true;
      this.agentService.changeStatus(matricule, !currentStatus, motif || undefined).subscribe({
        next: () => {
          this.loadAgents();
          Swal.fire({
            title: 'Succès',
            text: suspendre ? 'Le compte a été suspendu.' : 'Le compte a été réactivé.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          });
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de modifier le statut du compte';
          this.cdr.detectChanges();
        }
      });
    });
  }

  /** DGI : révocation définitive d'un compte, motif obligatoire */
  revoquer(agent: AgentResponse): void {
    Swal.fire({
      title: 'Révoquer ce compte ?',
      html: `<p style="font-size:14px;color:#475569;margin:0 0 8px;">Le compte de <b>${escapeHtml(agent.nom + ' ' + agent.prenoms)}</b> sera <b>définitivement</b> désactivé : il ne pourra plus être réactivé.</p>`,
      input: 'textarea',
      inputPlaceholder: 'Motif de la révocation (obligatoire)',
      inputAttributes: { maxlength: '500' },
      inputValidator: (v: string) => (!v || !v.trim()) ? 'Le motif est obligatoire' : null,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Révoquer',
      cancelButtonText: 'Annuler',
      reverseButtons: true,
      customClass: sigrSwalButtons('danger')
    }).then(result => {
      if (!result.isConfirmed) return;
      this.loading = true;
      this.agentService.revoquer(agent.matricule, String(result.value).trim()).subscribe({
        next: () => {
          this.loadAgents();
          Swal.fire({ title: 'Compte révoqué', icon: 'success', timer: 1500, showConfirmButton: false });
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de révoquer le compte';
          this.cdr.detectChanges();
        }
      });
    });
  }

  /** DGI : historique des habilitations du compte (auteur, date, nature) */
  voirHistorique(agent: AgentResponse): void {
    this.agentService.historiqueHabilitations(agent.matricule).subscribe({
      next: (page) => {
        const lignes = page.content.map(e => `
          <tr style="border-top:1px solid #e2e8f0;">
            <td style="padding:6px 8px;white-space:nowrap;">${escapeHtml(new Date(e.date).toLocaleString('fr-FR'))}</td>
            <td style="padding:6px 8px;">${escapeHtml(LIBELLES_EVENEMENT_SECURITE[e.type] || e.type)}</td>
            <td style="padding:6px 8px;">${escapeHtml(e.details || '')}</td>
            <td style="padding:6px 8px;white-space:nowrap;">${escapeHtml(e.matriculeAuteur || '—')}</td>
          </tr>`).join('');
        Swal.fire({
          title: `Habilitations de ${escapeHtml(agent.nom)} ${escapeHtml(agent.prenoms)}`,
          width: 900,
          html: page.content.length === 0
            ? '<p style="font-size:14px;color:#64748b;">Aucun changement enregistré depuis la mise en place du journal.</p>'
            : `<div style="max-height:420px;overflow:auto;text-align:left;font-size:13px;">
                <table style="width:100%;border-collapse:collapse;">
                  <thead><tr style="color:#64748b;text-transform:uppercase;font-size:11px;">
                    <th style="padding:6px 8px;text-align:left;">Date</th>
                    <th style="padding:6px 8px;text-align:left;">Nature</th>
                    <th style="padding:6px 8px;text-align:left;">Détail</th>
                    <th style="padding:6px 8px;text-align:left;">Auteur</th>
                  </tr></thead>
                  <tbody>${lignes}</tbody>
                </table></div>`,
          confirmButtonText: 'Fermer'
        });
      },
      error: (err) => Swal.fire({ title: 'Erreur', text: err?.message || 'Historique indisponible', icon: 'error' })
    });
  }

  deleteAgent(matricule: string): void {
    Swal.fire({
      title: 'Supprimer cet agent ?',
      text: 'Cette action est irréversible.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      reverseButtons: true,
      customClass: sigrSwalButtons('danger')
    }).then(result => {
      if (!result.isConfirmed) return;
      this.loading = true;
      this.agentService.delete(matricule).subscribe({
        next: () => {
          this.loadAgents();
          Swal.fire({
            title: 'Supprimé',
            text: 'L\'agent a bien été supprimé.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          });
        },
        error: (err) => {
          this.loading = false;
          this.error = err?.message || 'Impossible de supprimer l\'agent';
          this.cdr.detectChanges(); // ← ajout
        }
      });
    });
  }

  exportPdf(): void {
    if (this.isSuperAdmin) {
      this.demanderMinistereEtExporter();
    } else {
      this.telechargerPdf();
    }
  }

  private demanderMinistereEtExporter(): void {
    this.ministereService.getAll().subscribe({
      next: (ministeres) => {
        const libelle = (m: { code: string; nom: string }) => `${m.code} - ${m.nom}`.trim();
        const options = ministeres
          .map(m => `<option value="${escapeHtml(libelle(m))}"></option>`)
          .join('');

        Swal.fire({
          title: 'Choisir un ministère',
          html: `
            <input id="ministere-select" list="ministere-options" autocomplete="off" placeholder="Rechercher un ministère..." class="swal2-input" style="width: 100%; margin: 0; padding: 8px; font-size: 14px; border: 1px solid #d1d5db; border-radius: 8px;" />
            <datalist id="ministere-options">${options}</datalist>
          `,
          showCancelButton: true,
          confirmButtonText: 'Générer le PDF',
          cancelButtonText: 'Annuler',
          preConfirm: () => {
            const saisie = (document.getElementById('ministere-select') as HTMLInputElement)?.value.trim();
            const choisi = ministeres.find(m => libelle(m) === saisie);
            if (!choisi) {
              Swal.showValidationMessage('Veuillez choisir un ministère dans la liste');
              return false;
            }
            return choisi.code;
          }
        }).then(result => {
          if (result.isConfirmed && result.value) {
            this.telechargerPdf(result.value);
          }
        });
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: err?.message || 'Impossible de charger la liste des ministères',
          customClass: sigrSwalButtons('danger')
        });
      }
    });
  }

  private telechargerPdf(codeMinistere?: string): void {
    this.exportingPdf = true;
    this.agentService.exportPdf(codeMinistere).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'agents.pdf';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        this.exportingPdf = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.exportingPdf = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: err?.message || 'Impossible de générer le PDF',
          customClass: sigrSwalButtons('danger')
        });
      }
    });
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'SUPER_ADMIN': return 'bg-red-100 text-red-700';
      case 'ADMIN':       return 'bg-purple-100 text-purple-700';
      case 'AGENT':       return 'bg-green-100 text-green-700';
      default:            return 'bg-gray-100 text-gray-700';
    }
  }

  getStatusBadgeClass(enabled: boolean): string {
    return enabled ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700';
  }

  triggerImport(fileInput: HTMLInputElement): void {
    fileInput.value = '';
    fileInput.click();
  }

  onImportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.importing = true;
    this.agentService.importExcel(file).subscribe({
      next: (result) => {
        this.importing = false;
        this.loadAgents();
        this.afficherResultatImport(result);
      },
      error: (err) => {
        this.importing = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: err?.message || "Impossible d'importer le fichier",
          customClass: sigrSwalButtons('danger')
        });
      }
    });
  }

  private afficherResultatImport(result: ImportResult): void {
    const listeErreurs = result.echecs.length
      ? `<div style="text-align:left;max-height:200px;overflow-y:auto;margin-top:12px;">
          <ul style="list-style:disc;padding-left:20px;">
            ${result.echecs.map(e => `<li>Ligne ${escapeHtml(e.ligne)} : ${escapeHtml(e.message)}</li>`).join('')}
          </ul>
        </div>`
      : '';

    Swal.fire({
      icon: result.echecs.length ? 'warning' : 'success',
      title: 'Import terminé',
      html: `${escapeHtml(result.succes)} / ${escapeHtml(result.totalLignes)} agent(s) importé(s) avec succès.${listeErreurs}`,
    });
  }

  downloadImportTemplate(): void {
    this.agentService.downloadImportTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'modele_import_agents.xlsx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: err?.message || 'Impossible de télécharger le modèle',
          customClass: sigrSwalButtons('danger')
        });
      }
    });
  }
}