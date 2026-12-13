import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { PartageEvaluationService } from '../../../../core/services/partage-evaluation.service';
import { PartageEvaluationResponse, PiecePartage, STYLE_STATUT_PARTAGE, StatutPartage } from '../../../../core/models/partage-evaluation.model';
import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';

type Onglet = 'recus' | 'envoyes';

/**
 * Évaluations partagées : parts de risques confiées à ma structure (à
 * accepter ou refuser) et parts confiées par ma structure à d'autres.
 */
@Component({
  standalone: true,
  selector: 'app-evaluations-partages',
  imports: [CommonModule, FormsModule, RouterModule, MainLayoutComponent, ChargementComponent],
  templateUrl: './evaluations-partages.component.html'
})
export class EvaluationsPartagesComponent implements OnInit {
  menuItems: MenuItem[];
  onglet: Onglet = 'recus';
  recus: PartageEvaluationResponse[] = [];
  envoyes: PartageEvaluationResponse[] = [];
  loading = false;
  error: string | null = null;
  filtreStatut: StatutPartage | '' = '';
  readonly styleStatut = STYLE_STATUT_PARTAGE;
  readonly libelleFiltre: Record<StatutPartage, string> = {
    EN_ATTENTE: 'En attente', ACCEPTE: 'Acceptés', REFUSE: 'Refusés', ANNULE: 'Annulés', TRANSMIS: 'Hors système'
  };

  /** « Hors système » n'existe que pour les partages envoyés */
  get statutsFiltre(): StatutPartage[] {
    const base: StatutPartage[] = ['EN_ATTENTE', 'ACCEPTE', 'REFUSE', 'ANNULE'];
    return this.onglet === 'envoyes' ? [...base.slice(0, 2), 'TRANSMIS', ...base.slice(2)] : base;
  }

  // Réponse (accepter / refuser)
  enReponse: PartageEvaluationResponse | null = null;
  accepte = true;
  commentaire = '';
  envoi = false;
  erreurReponse: string | null = null;

  constructor(
    private service: PartageEvaluationService,
    private menuService: MenuService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (this.route.snapshot.paramMap.get('onglet') === 'envoyes') this.onglet = 'envoyes';
    this.charger();
  }

  charger(): void {
    this.loading = true;
    this.error = null;
    let restants = 2;
    const fin = () => { if (--restants === 0) { this.loading = false; this.cdr.markForCheck(); } };
    this.service.recus().subscribe({
      next: r => { this.recus = r; fin(); },
      error: err => { this.error = err?.message || 'Impossible de charger les partages'; fin(); }
    });
    this.service.envoyes().subscribe({
      next: r => { this.envoyes = r; fin(); },
      error: err => { this.error = err?.message || 'Impossible de charger les partages'; fin(); }
    });
  }

  get liste(): PartageEvaluationResponse[] {
    const l = this.onglet === 'recus' ? this.recus : this.envoyes;
    return this.filtreStatut ? l.filter(p => p.statut === this.filtreStatut) : l;
  }

  get enAttenteRecus(): number {
    return this.recus.filter(p => p.statut === 'EN_ATTENTE').length;
  }

  compter(statut: StatutPartage): number {
    return (this.onglet === 'recus' ? this.recus : this.envoyes).filter(p => p.statut === statut).length;
  }

  choisirOnglet(o: Onglet): void {
    this.onglet = o;
    this.filtreStatut = '';
  }

  statutClasse(s: StatutPartage): string {
    return this.styleStatut[s];
  }

  // ---------- Réponse ----------

  ouvrirReponse(p: PartageEvaluationResponse, accepte: boolean): void {
    this.enReponse = p;
    this.accepte = accepte;
    this.commentaire = '';
    this.erreurReponse = null;
  }

  fermerReponse(): void {
    if (!this.envoi) this.enReponse = null;
  }

  get reponseValide(): boolean {
    return this.accepte || this.commentaire.trim().length > 0;
  }

  envoyerReponse(): void {
    if (!this.enReponse || !this.reponseValide || this.envoi) return;
    this.envoi = true;
    this.erreurReponse = null;
    this.service.repondre(this.enReponse.code, { accepte: this.accepte, commentaire: this.commentaire.trim() || null }).subscribe({
      next: maj => {
        this.envoi = false;
        this.enReponse = null;
        this.recus = this.recus.map(x => x.code === maj.code ? maj : x);
        this.cdr.markForCheck();
        Swal.fire({ icon: 'success', title: maj.statut === 'ACCEPTE' ? 'Partage accepté' : 'Partage refusé',
          text: `${maj.libelleUniteOrigine} en est informée.`, timer: 3000, showConfirmButton: false });
      },
      error: err => {
        this.envoi = false;
        this.erreurReponse = err?.message || 'La réponse a échoué';
        this.cdr.markForCheck();
      }
    });
  }

  annuler(p: PartageEvaluationResponse): void {
    Swal.fire({
      icon: 'warning', title: 'Annuler ce partage ?',
      text: p.externe ? `Le transfert à ${p.libelleUniteDestinataire} sera annulé.` : `${p.libelleUniteDestinataire} ne pourra plus y répondre.`,
      showCancelButton: true, confirmButtonText: 'Annuler le partage', cancelButtonText: 'Retour', confirmButtonColor: '#dc2626'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.service.annuler(p.code).subscribe({
        next: maj => { this.envoyes = this.envoyes.map(x => x.code === maj.code ? maj : x); this.cdr.markForCheck(); },
        error: err => Swal.fire({ icon: 'error', title: 'Annulation impossible', text: err?.message })
      });
    });
  }

  telechargerPiece(piece: PiecePartage): void {
    this.service.telechargerPiece(piece).subscribe({
      error: err => Swal.fire({ icon: 'error', title: 'Téléchargement impossible', text: err?.message })
    });
  }
}
