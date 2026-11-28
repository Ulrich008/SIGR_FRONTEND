import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable, of } from 'rxjs';
import { CategorieImage, ImageReferentielService } from '../../core/services/image-referentiel.service';

/**
 * Choix d'un logo (ministère) ou d'une photo (agent) dans un formulaire.
 * - Élément existant (cle connue) : l'image est envoyée dès qu'elle est choisie.
 * - Nouvel élément : l'image est gardée, puis envoyée par le formulaire après
 *   la création, via envoyerEnAttente(cle).
 */
@Component({
  standalone: true,
  selector: 'app-image-upload',
  imports: [CommonModule],
  template: `
    <div class="flex items-center gap-4">
      <div class="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden border-2 border-white bg-slate-100 shadow ring-1 ring-slate-200"
           [class.rounded-full]="forme === 'rond'" [class.rounded-2xl]="forme === 'carre'">
        <img *ngIf="apercu; else initialesTpl" [src]="apercu" [alt]="libelle" class="h-full w-full"
             [class.object-cover]="forme === 'rond'" [class.object-contain]="forme === 'carre'" [class.p-1.5]="forme === 'carre'" />
        <ng-template #initialesTpl><span class="text-lg font-bold text-slate-400">{{ initiales || '?' }}</span></ng-template>
      </div>
      <div class="min-w-0 space-y-1.5">
        <p class="text-sm font-semibold text-slate-700">{{ libelle }}</p>
        <div class="flex flex-wrap gap-2">
          <label class="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                 [class.opacity-50]="enCours" [class.pointer-events-none]="enCours">
            {{ apercu ? 'Changer' : 'Choisir une image' }}
            <input type="file" class="hidden" [accept]="formats" (change)="choisir($event)" />
          </label>
          <button *ngIf="apercu" type="button" (click)="retirer()" [disabled]="enCours"
            class="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50">Retirer</button>
        </div>
        <p class="text-[11px] text-slate-400">PNG ou JPEG, 3 Mo max.{{ !cle && enAttente ? ' Elle sera enregistrée avec la fiche.' : '' }}</p>
        <p *ngIf="erreur" class="text-xs text-red-600">{{ erreur }}</p>
      </div>
    </div>
  `
})
export class ImageUploadComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) categorie!: CategorieImage;
  /** Code du ministère ou matricule ; vide pour un nouvel élément */
  @Input() cle: string | null | undefined;
  @Input() libelle = 'Image';
  @Input() initiales = '';
  @Input() forme: 'rond' | 'carre' = 'rond';

  readonly formats = ImageReferentielService.FORMATS;
  apercu: string | null = null;
  enAttente: File | null = null;
  enCours = false;
  erreur: string | null = null;
  private urlLocale: string | null = null;

  constructor(private service: ImageReferentielService, private cdr: ChangeDetectorRef) {}

  ngOnChanges(): void {
    if (!this.cle || this.enAttente) return;
    this.service.url(this.categorie, this.cle).subscribe(u => { this.apercu = u; this.cdr.detectChanges(); });
  }

  choisir(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const fichier = input.files?.[0];
    input.value = '';
    if (!fichier) return;
    this.erreur = null;
    if (!/\.(png|jpe?g)$/i.test(fichier.name)) { this.erreur = 'Format non pris en charge : PNG ou JPEG.'; return; }
    if (fichier.size > ImageReferentielService.TAILLE_MAX) { this.erreur = 'L’image dépasse 3 Mo.'; return; }

    this.liberer();
    this.urlLocale = URL.createObjectURL(fichier);
    this.apercu = this.urlLocale;

    if (!this.cle) { this.enAttente = fichier; return; }
    this.enCours = true;
    this.service.deposer(this.categorie, this.cle, fichier).subscribe({
      next: () => { this.enCours = false; this.cdr.detectChanges(); },
      error: e => { this.enCours = false; this.erreur = e?.message || 'Envoi impossible'; this.cdr.detectChanges(); }
    });
  }

  retirer(): void {
    this.erreur = null;
    if (!this.cle) { this.enAttente = null; this.liberer(); this.apercu = null; return; }
    this.enCours = true;
    this.service.supprimer(this.categorie, this.cle).subscribe({
      next: () => { this.enCours = false; this.liberer(); this.apercu = null; this.cdr.detectChanges(); },
      error: e => { this.enCours = false; this.erreur = e?.message || 'Suppression impossible'; this.cdr.detectChanges(); }
    });
  }

  /** À appeler par le formulaire après la création de l'élément */
  envoyerEnAttente(cle: string): Observable<void> {
    if (!this.enAttente) return of(undefined);
    const f = this.enAttente;
    this.enAttente = null;
    return this.service.deposer(this.categorie, cle, f);
  }

  private liberer(): void {
    if (this.urlLocale) URL.revokeObjectURL(this.urlLocale);
    this.urlLocale = null;
  }

  ngOnDestroy(): void {
    this.liberer();
  }
}
