import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Briques communes des pages de détail : toutes les fiches suivent la même
 * disposition (en-tête sombre avec les boutons, contenu principal à gauche,
 * informations clés et circuit de validation à droite).
 *
 * <app-detail-section titre="Description" [compteur]="n">
 *   <button actions ...>Ajouter</button>   ← boutons propres à la section
 *   ...contenu...
 * </app-detail-section>
 */
@Component({
  standalone: true,
  selector: 'app-detail-section',
  imports: [CommonModule],
  template: `
    <section class="rounded-3xl bg-white p-5 md:p-6 shadow-sm">
      <header class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="h-5 w-1 rounded-full bg-emerald-500" aria-hidden="true"></span>
          <h2 class="text-base font-semibold text-slate-900">{{ titre }}</h2>
          <span *ngIf="compteur !== undefined && compteur !== null"
            class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">{{ compteur }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2"><ng-content select="[actions]"></ng-content></div>
      </header>
      <ng-content></ng-content>
    </section>
  `,
  styles: [':host { display: block; }']
})
export class DetailSectionComponent {
  @Input() titre = '';
  @Input() compteur?: number | null;
}

/**
 * Une information « libellé : valeur » d'une fiche. À placer dans une
 * grille (ex. class="grid gap-4 sm:grid-cols-2").
 */
@Component({
  standalone: true,
  selector: 'app-detail-champ',
  imports: [CommonModule],
  template: `
    <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">{{ libelle }}</p>
    <div class="mt-1 text-sm text-slate-800 break-words"><ng-content></ng-content></div>
  `,
  styles: [':host { display: block; min-width: 0; }']
})
export class DetailChampComponent {
  @Input() libelle = '';
}

/** Classes des boutons de l'en-tête de fiche (fond sombre) */
export const BOUTONS_FICHE = {
  retour: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20',
  principal: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50',
  secondaire: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 disabled:opacity-50',
  danger: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-500 disabled:opacity-50'
};

export const DETAIL_COMPONENTS = [DetailSectionComponent, DetailChampComponent];
