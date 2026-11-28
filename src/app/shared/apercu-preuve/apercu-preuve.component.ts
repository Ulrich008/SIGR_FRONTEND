import { ChangeDetectorRef, Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { PreuveIndicateurService } from '../../core/services/preuve-indicateur.service';

export interface PreuveAApercevoir {
  id: string;
  nomFichier: string;
  typeMime: string;
  codeIndicateur: string;
}

/**
 * Aperçu d'une preuve d'indicateur (IGF 1.4) dans une fenêtre : PDF et
 * images s'affichent directement ; les autres formats (Word, Excel) se
 * téléchargent. Le fichier est récupéré avec le jeton de l'utilisateur,
 * puis affiché depuis une URL locale (blob:), révoquée à la fermeture.
 */
@Component({
  standalone: true,
  selector: 'app-apercu-preuve',
  imports: [CommonModule],
  template: `
    <div *ngIf="preuve" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" (click)="fermer()">
      <div class="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl" (click)="$event.stopPropagation()"
           role="dialog" aria-modal="true" [attr.aria-label]="'Aperçu de ' + preuve.nomFichier">
        <div class="flex items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-3">
          <p class="truncate text-sm font-semibold text-white">{{ preuve.nomFichier }}</p>
          <div class="flex flex-shrink-0 items-center gap-2">
            <button type="button" (click)="telecharger()"
              class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500">Télécharger</button>
            <button type="button" (click)="fermer()" aria-label="Fermer l'aperçu" title="Fermer"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="flex flex-1 items-center justify-center overflow-auto bg-slate-100">
          <p *ngIf="chargement" class="text-sm text-slate-500">Chargement de l'aperçu...</p>
          <p *ngIf="erreur" class="px-6 text-center text-sm text-red-600">{{ erreur }}</p>

          <ng-container *ngIf="!chargement && !erreur">
            <iframe *ngIf="estPdf && urlSure" [src]="urlSure" class="h-full w-full border-0" [title]="preuve.nomFichier"></iframe>
            <img *ngIf="estImage && url" [src]="url" [alt]="preuve.nomFichier" class="max-h-full max-w-full object-contain" />
            <div *ngIf="!estPdf && !estImage" class="px-6 text-center">
              <p class="text-sm font-semibold text-slate-700">Aperçu indisponible pour ce format</p>
              <p class="mt-1 text-xs text-slate-500">Les fichiers Word et Excel s'ouvrent après téléchargement.</p>
            </div>
          </ng-container>
        </div>
      </div>
    </div>
  `
})
export class ApercuPreuveComponent implements OnChanges, OnDestroy {
  @Input() preuve: PreuveAApercevoir | null = null;
  @Output() fermeture = new EventEmitter<void>();

  chargement = false;
  erreur: string | null = null;
  url: string | null = null;
  urlSure: SafeResourceUrl | null = null;
  private abonnement?: Subscription;

  constructor(
    private service: PreuveIndicateurService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef
  ) {}

  get estPdf(): boolean { return this.preuve?.typeMime === 'application/pdf'; }
  get estImage(): boolean { return !!this.preuve?.typeMime?.startsWith('image/'); }

  ngOnChanges(): void {
    this.liberer();
    if (!this.preuve || !PreuveIndicateurService.estPrevisualisable(this.preuve.typeMime)) return;
    this.chargement = true;
    this.erreur = null;
    this.abonnement = this.service.telecharger(this.preuve.codeIndicateur, this.preuve.id).subscribe({
      next: blob => {
        // Le type renvoyé fait foi pour l'affichage (iframe PDF / image)
        const fichier = blob.type ? blob : new Blob([blob], { type: this.preuve?.typeMime });
        this.url = URL.createObjectURL(fichier);
        this.urlSure = this.sanitizer.bypassSecurityTrustResourceUrl(this.url);
        this.chargement = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.chargement = false;
        this.erreur = e?.message || 'Impossible de charger la preuve';
        this.cdr.detectChanges();
      }
    });
  }

  telecharger(): void {
    if (!this.preuve) return;
    this.service.enregistrerSurPoste(this.preuve.codeIndicateur, this.preuve).subscribe({
      error: e => {
        this.erreur = e?.message || 'Le téléchargement a échoué';
        this.cdr.detectChanges();
      }
    });
  }

  @HostListener('document:keydown.escape')
  fermer(): void {
    if (!this.preuve) return;
    this.liberer();
    this.fermeture.emit();
  }

  ngOnDestroy(): void {
    this.liberer();
  }

  private liberer(): void {
    this.abonnement?.unsubscribe();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.urlSure = null;
    this.erreur = null;
    this.chargement = false;
  }
}
