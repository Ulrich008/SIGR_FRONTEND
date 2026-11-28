import { ChangeDetectorRef, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageReferentielService } from '../../core/services/image-referentiel.service';

/**
 * Avatar d'un agent : sa photo si elle existe, sinon ses initiales.
 * `avecPhoto` évite d'interroger le serveur pour les agents sans photo
 * (la liste des matricules ayant une photo est chargée une fois par la page).
 */
@Component({
  standalone: true,
  selector: 'app-avatar-agent',
  imports: [CommonModule],
  template: `
    <span class="inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-100 font-bold text-emerald-700 ring-2 ring-white"
          [style.width.px]="taille" [style.height.px]="taille" [style.fontSize.px]="taille * 0.38">
      <img *ngIf="url; else init" [src]="url" [alt]="'Photo de ' + prenoms + ' ' + nom" class="h-full w-full object-cover" />
      <ng-template #init>{{ initiales }}</ng-template>
    </span>
  `,
  styles: [':host { display: inline-flex; }']
})
export class AvatarAgentComponent implements OnChanges {
  @Input({ required: true }) matricule!: string;
  @Input() nom = '';
  @Input() prenoms = '';
  @Input() avecPhoto = false;
  @Input() taille = 36;

  url: string | null = null;

  constructor(private images: ImageReferentielService, private cdr: ChangeDetectorRef) {}

  get initiales(): string {
    return ((this.prenoms || '').charAt(0) + (this.nom || '').charAt(0)).toUpperCase() || '?';
  }

  ngOnChanges(): void {
    this.url = null;
    if (!this.avecPhoto || !this.matricule) return;
    const demande = this.matricule;
    this.images.url('agents', demande).subscribe(u => {
      if (demande !== this.matricule) return; // ligne réutilisée entre-temps (pagination)
      this.url = u;
      this.cdr.detectChanges();
    });
  }
}
