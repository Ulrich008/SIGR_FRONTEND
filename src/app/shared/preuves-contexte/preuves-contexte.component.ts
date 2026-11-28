import { ChangeDetectorRef, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PreuveIndicateurService } from '../../core/services/preuve-indicateur.service';
import { PreuveIndicateurDetail } from '../../core/models/preuve-indicateur.model';
import { ApercuPreuveComponent, PreuveAApercevoir } from '../apercu-preuve/apercu-preuve.component';

interface GroupeIndicateur {
  codeIndicateur: string;
  libelleIndicateur?: string;
  preuves: PreuveIndicateurDetail[];
}

/**
 * Preuves de mise en œuvre (IGF 1.4) d'un plan de mitigation ou d'une
 * action, regroupées par indicateur, avec aperçu et téléchargement. Le
 * dépôt et la suppression restent sur la fiche de l'indicateur.
 */
@Component({
  standalone: true,
  selector: 'app-preuves-contexte',
  imports: [CommonModule, RouterLink, ApercuPreuveComponent],
  template: `
    <div class="space-y-3">
      <div *ngIf="!masquerTitre" class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-slate-500 uppercase tracking-wide">Preuves de mise en œuvre</h3>
        <span class="text-xs text-slate-500">{{ total }} fichier{{ total > 1 ? 's' : '' }}</span>
      </div>

      <p *ngIf="chargement" class="text-sm text-slate-500">Chargement des preuves...</p>
      <p *ngIf="erreur" class="text-sm text-red-600">{{ erreur }}</p>
      <p *ngIf="!chargement && !erreur && groupes.length === 0" class="rounded-xl bg-slate-50 p-4 text-sm italic text-slate-500">
        Aucune preuve déposée sur les indicateurs {{ codeAction ? 'de cette action' : 'de ce plan' }}.
        Les preuves se déposent depuis la fiche de chaque indicateur.
      </p>

      <div *ngFor="let g of groupes" class="rounded-xl border border-slate-200 bg-white">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
          <a [routerLink]="['/indicateurs', g.codeIndicateur]" class="text-sm font-semibold text-emerald-700 hover:underline">
            {{ g.codeIndicateur }}<span *ngIf="g.libelleIndicateur" class="font-normal text-slate-600"> · {{ g.libelleIndicateur }}</span>
          </a>
          <span class="text-xs text-slate-400">{{ g.preuves.length }}</span>
        </div>
        <ul class="divide-y divide-slate-100">
          <li *ngFor="let p of g.preuves" class="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-slate-800">{{ p.nomFichier }}</p>
              <p *ngIf="p.description" class="text-xs text-slate-600">{{ p.description }}</p>
              <p class="text-xs text-slate-400">
                {{ formatTaille(p.taille) }} · {{ p.dateDepot | date:'dd/MM/yyyy HH:mm' }}<span *ngIf="p.nomDeposant"> · {{ p.nomDeposant }}</span>
                <span *ngIf="!codeAction && p.codeAction"> · action {{ p.codeAction }}</span>
              </p>
            </div>
            <div class="flex flex-shrink-0 gap-2">
              <button *ngIf="previsualisable(p)" type="button" (click)="ouvrir(p)" title="Aperçu" aria-label="Aperçu"
                class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
              <button type="button" (click)="telecharger(p)" title="Télécharger" aria-label="Télécharger"
                class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-200">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
              </button>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <app-apercu-preuve [preuve]="apercu" (fermeture)="apercu = null"></app-apercu-preuve>
  `
})
export class PreuvesContexteComponent implements OnChanges {
  @Input() codePlan?: string;
  @Input() codeAction?: string;
  /** Titre masqué quand le bloc est placé dans une section de fiche */
  @Input() masquerTitre = false;

  groupes: GroupeIndicateur[] = [];
  total = 0;
  chargement = false;
  erreur: string | null = null;
  apercu: PreuveAApercevoir | null = null;

  constructor(private service: PreuveIndicateurService, private cdr: ChangeDetectorRef) {}

  ngOnChanges(): void {
    if (!this.codePlan && !this.codeAction) return;
    this.chargement = true;
    this.erreur = null;
    this.service.listerTout({ codePlan: this.codePlan, codeAction: this.codeAction }).subscribe({
      next: preuves => {
        const parIndicateur = new Map<string, GroupeIndicateur>();
        preuves.forEach(p => {
          const g = parIndicateur.get(p.codeIndicateur)
            ?? { codeIndicateur: p.codeIndicateur, libelleIndicateur: p.libelleIndicateur, preuves: [] };
          g.preuves.push(p);
          parIndicateur.set(p.codeIndicateur, g);
        });
        this.groupes = [...parIndicateur.values()];
        this.total = preuves.length;
        this.chargement = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.chargement = false;
        this.erreur = e?.message || 'Impossible de charger les preuves';
        this.cdr.detectChanges();
      }
    });
  }

  previsualisable(p: PreuveIndicateurDetail): boolean {
    return PreuveIndicateurService.estPrevisualisable(p.typeMime);
  }

  ouvrir(p: PreuveIndicateurDetail): void {
    this.apercu = { id: p.id, nomFichier: p.nomFichier, typeMime: p.typeMime, codeIndicateur: p.codeIndicateur };
  }

  telecharger(p: PreuveIndicateurDetail): void {
    this.service.enregistrerSurPoste(p.codeIndicateur, p).subscribe({
      error: e => {
        this.erreur = e?.message || 'Le téléchargement a échoué';
        this.cdr.detectChanges();
      }
    });
  }

  formatTaille(octets: number): string {
    if (octets < 1024) return `${octets} o`;
    if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
    return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
  }
}
