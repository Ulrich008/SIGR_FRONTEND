import { Component, HostBinding, Input } from '@angular/core';

/**
 * Indicateur de chargement commun : anneau vert animé (deux arcs en sens
 * contraires). Remplace les textes « Chargement... » ; le libellé reste
 * annoncé aux lecteurs d'écran.
 *
 *   <app-chargement></app-chargement>               bloc de page (par défaut)
 *   <app-chargement taille="petit"></app-chargement> dans une section, une liste
 */
@Component({
  standalone: true,
  selector: 'app-chargement',
  template: `
    <span class="sigr-chargement" [style.width.px]="dim" [style.height.px]="dim" role="status" [attr.aria-label]="libelle">
      <svg viewBox="0 0 50 50" class="sigr-chargement__svg" aria-hidden="true">
        <circle cx="25" cy="25" r="20" fill="none" class="sigr-chargement__piste" [attr.stroke-width]="epaisseur"></circle>
        <circle cx="25" cy="25" r="20" fill="none" class="sigr-chargement__arc" [attr.stroke-width]="epaisseur"
                stroke-linecap="round" stroke-dasharray="40 86"></circle>
      </svg>
      <svg viewBox="0 0 50 50" class="sigr-chargement__svg sigr-chargement__svg--inverse" aria-hidden="true">
        <circle cx="25" cy="25" r="12" fill="none" class="sigr-chargement__arc2" [attr.stroke-width]="epaisseur * 0.8"
                stroke-linecap="round" stroke-dasharray="18 58"></circle>
      </svg>
      <span class="sigr-chargement__point"></span>
    </span>
  `,
  styles: [`
    :host { display: flex; width: 100%; align-items: center; justify-content: center; }
    :host(.sigr-chargement--petit) { padding: 0.5rem 0; }
    :host(.sigr-chargement--moyen) { padding: 1.5rem 0; }
    .sigr-chargement { position: relative; display: inline-block; flex-shrink: 0; }
    .sigr-chargement__svg { position: absolute; inset: 0; width: 100%; height: 100%; animation: sigr-tour 1.1s linear infinite; }
    .sigr-chargement__svg--inverse { animation: sigr-tour-inverse 1.6s linear infinite; }
    .sigr-chargement__piste { stroke: #d1fae5; }
    .sigr-chargement__arc { stroke: #059669; }
    .sigr-chargement__arc2 { stroke: #34d399; }
    .sigr-chargement__point {
      position: absolute; left: 50%; top: 50%; width: 16%; height: 16%;
      transform: translate(-50%, -50%); border-radius: 9999px; background: #047857;
      animation: sigr-pulse 1.1s ease-in-out infinite;
    }
    @keyframes sigr-tour { to { transform: rotate(360deg); } }
    @keyframes sigr-tour-inverse { to { transform: rotate(-360deg); } }
    @keyframes sigr-pulse { 0%, 100% { opacity: .35; transform: translate(-50%, -50%) scale(.7); } 50% { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
    @media (prefers-reduced-motion: reduce) {
      .sigr-chargement__svg, .sigr-chargement__point { animation-duration: 3s; }
    }
  `]
})
export class ChargementComponent {
  @Input() taille: 'petit' | 'moyen' = 'moyen';
  /** Texte annoncé aux lecteurs d'écran (non affiché) */
  @Input() libelle = 'Chargement en cours';

  @HostBinding('class') get classe(): string {
    return 'sigr-chargement--' + this.taille;
  }

  get dim(): number {
    return this.taille === 'petit' ? 28 : 48;
  }

  get epaisseur(): number {
    return this.taille === 'petit' ? 5 : 4;
  }
}
