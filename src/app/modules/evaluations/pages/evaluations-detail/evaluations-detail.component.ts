import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { CircuitValidationComponent } from '../../../../shared/circuit-validation/circuit-validation.component';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { EvaluationService } from '../../../../core/services/evaluation.service';
import { EvaluationResponse, libelleFrequenceOperation } from '../../../../core/models/evaluation.model';
import { AuthService } from '../../../../core/services/auth.service';
import { PartageEvaluationService } from '../../../../core/services/partage-evaluation.service';
import {
  EXTENSIONS_PIECES, PartageEvaluationResponse, PiecePartage, PIECES_MAX, PratiqueTransferable,
  STYLE_STATUT_PARTAGE, StatutPartage, TAILLE_PIECE_MAX, TypeTransfert
} from '../../../../core/models/partage-evaluation.model';
import { SearchableSelectComponent, SearchableSelectOption } from '../../../../shared/searchable-select/searchable-select.component';
import { SigrSwal as Swal } from '../../../../core/utils/sigr-swal';

import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
import { DatePickerComponent } from '../../../../shared/date-picker/date-picker.component';
@Component({
  standalone: true,
  selector: 'app-evaluations-detail',
  imports: [DatePickerComponent, ChargementComponent, CommonModule, FormsModule, SearchableSelectComponent, RouterModule, MainLayoutComponent, CircuitValidationComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './evaluations-detail.component.html'
})
export class EvaluationsDetailComponent implements OnInit {
  /** Classes des boutons de l'en-tête de fiche */
  readonly btn = BOUTONS_FICHE;

  evaluation: EvaluationResponse | null = null;
  loading = false;
  error: string | null = null;
  menuItems: MenuItem[];
  
  // ✅ Ajout de Math pour l'utiliser dans le template
  Math = Math;

  // ---- Partage avec une autre structure (transfert de tout ou partie du risque) ----
  partages: PartageEvaluationResponse[] = [];
  structures: SearchableSelectOption[] = [];
  /** Bonnes pratiques inexistantes de l'évaluation (transfert partiel) */
  pratiques: PratiqueTransferable[] = [];
  chargementPratiques = false;
  modalPartage = false;
  envoiPartage = false;
  erreurPartage: string | null = null;
  /** destinataire : code d'une structure du système, ou nom saisi librement */
  formPartage = this.formulaireVide();
  pratiquesChoisies = new Set<string>();
  pieces: File[] = [];
  erreurPieces: string | null = null;
  readonly styleStatut = STYLE_STATUT_PARTAGE;
  readonly extensionsPieces = EXTENSIONS_PIECES.map(e => '.' + e).join(',');
  readonly piecesMax = PIECES_MAX;
  readonly aujourdhui = new Date().toISOString().slice(0, 10);

  constructor(
    private evaluationService: EvaluationService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private menuService: MenuService,
    private partageService: PartageEvaluationService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    // paramMap (et non snapshot) : on passe d'une évaluation à l'autre du
    // même risque depuis l'historique sans quitter la page
    this.route.paramMap.subscribe(() => this.loadEvaluation());
  }

  // ---------- Historique des évaluations du risque ----------

  /** Toutes les évaluations du même risque, la plus récente en premier */
  historique: EvaluationResponse[] = [];
  chargementHistorique = false;

  private dateTri(e: EvaluationResponse): number {
    const d = e.dateFin || e.dateDebut;
    return d ? new Date(d).getTime() : 0;
  }

  chargerHistorique(): void {
    const codeRisque = this.evaluation?.codeRisque;
    if (!codeRisque) { this.historique = []; return; }
    this.chargementHistorique = true;
    this.evaluationService.getByRisque(codeRisque).subscribe({
      next: (liste) => {
        // déjà triée par le backend ; tri conservé par sécurité
        this.historique = [...liste]
          .sort((a, b) => this.dateTri(b) - this.dateTri(a) || b.code.localeCompare(a.code, 'fr', { numeric: true }));
        this.chargementHistorique = false;
        this.cdr.detectChanges();
      },
      error: () => { this.historique = []; this.chargementHistorique = false; this.cdr.detectChanges(); }
    });
  }

  /** La plus récente évaluation du risque */
  get derniereEvaluation(): EvaluationResponse | null {
    return this.historique[0] ?? null;
  }

  /** L'évaluation affichée n'est pas la plus récente du risque */
  get evaluationAnterieure(): boolean {
    return !!this.evaluation && !!this.derniereEvaluation && this.derniereEvaluation.code !== this.evaluation.code;
  }

  /** Évolution du score résiduel par rapport à l'évaluation précédente (plus ancienne) */
  evolution(index: number): number | null {
    const precedente = this.historique[index + 1];
    const courante = this.historique[index];
    if (!precedente || courante?.scoreResiduel == null || precedente.scoreResiduel == null) return null;
    return courante.scoreResiduel - precedente.scoreResiduel;
  }

  loadEvaluation(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.router.navigate(['/evaluations']);
      return;
    }
    this.loading = true;
    this.error = null;
    this.evaluationService.getByCode(code).subscribe({
      next: (evaluation) => {
        this.evaluation = evaluation;
        this.loading = false;
        this.chargerPartages();
        this.chargerHistorique();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.message || 'Impossible de charger l\'évaluation';
        this.cdr.detectChanges();
      }
    });
  }

  // ---------- Partage ----------

  /** Profils qui gèrent les évaluations : Manager, Correspondant, Responsable Risque */
  get canPartager(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'MANAGER_RISQUE', 'CORRESPONDANT_RISQUE', 'RESPONSABLE_RISQUES']);
  }

  private formulaireVide() {
    return { destinataire: '', typeTransfert: null as TypeTransfert | null, echeance: '', message: '' };
  }

  /** Transfert global accepté ou transmis : le risque est entièrement confié */
  get transfertGlobal(): PartageEvaluationResponse | undefined {
    return this.partages.find(p => p.typeTransfert === 'GLOBAL' && (p.statut === 'ACCEPTE' || p.statut === 'TRANSMIS'));
  }

  /** Le destinataire saisi n'est pas une structure de la liste */
  get destinataireExterne(): boolean {
    const d = this.formPartage.destinataire;
    return !!d && !this.structures.some(s => s.value === d);
  }

  get pratiquesDisponibles(): PratiqueTransferable[] {
    return this.pratiques.filter(p => !p.transferee);
  }

  chargerPartages(): void {
    if (!this.evaluation) return;
    this.partageService.pourEvaluation(this.evaluation.code).subscribe({
      next: p => { this.partages = p; this.cdr.markForCheck(); },
      error: () => { this.partages = []; this.cdr.markForCheck(); }
    });
  }

  ouvrirPartage(): void {
    if (!this.evaluation) return;
    this.formPartage = this.formulaireVide();
    this.pratiquesChoisies = new Set();
    this.pieces = [];
    this.erreurPieces = null;
    this.erreurPartage = null;
    this.modalPartage = true;
    if (!this.structures.length) {
      this.partageService.structures(this.evaluation.code).subscribe({
        next: s => {
          this.structures = s.map(u => ({ value: u.code, label: (u.sigleMinistere ? u.sigleMinistere + ' · ' : '') + u.libelle }));
          this.cdr.markForCheck();
        },
        error: err => { this.erreurPartage = err?.message || 'Impossible de charger les structures'; this.cdr.markForCheck(); }
      });
    }
  }

  fermerPartage(): void {
    if (!this.envoiPartage) this.modalPartage = false;
  }

  choisirTypeTransfert(type: TypeTransfert): void {
    this.formPartage.typeTransfert = type;
    if (type === 'PARTIEL' && this.evaluation) {
      // Rechargées à chaque fois : un autre transfert a pu confier des pratiques entre-temps
      this.chargementPratiques = true;
      this.partageService.pratiques(this.evaluation.code).subscribe({
        next: p => {
          this.pratiques = p;
          this.pratiquesChoisies = new Set([...this.pratiquesChoisies].filter(c => p.some(x => x.libelle === c && !x.transferee)));
          this.chargementPratiques = false;
          this.cdr.markForCheck();
        },
        error: err => {
          this.pratiques = [];
          this.chargementPratiques = false;
          this.erreurPartage = err?.message || 'Impossible de charger les bonnes pratiques';
          this.cdr.markForCheck();
        }
      });
    }
  }

  basculerPratique(libelle: string): void {
    if (this.pratiquesChoisies.has(libelle)) this.pratiquesChoisies.delete(libelle);
    else this.pratiquesChoisies.add(libelle);
  }

  toutesPratiques(): void {
    const dispo = this.pratiquesDisponibles;
    this.pratiquesChoisies = this.pratiquesChoisies.size === dispo.length ? new Set() : new Set(dispo.map(p => p.libelle));
  }

  ajouterPieces(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichiers = Array.from(input.files || []);
    input.value = '';
    this.erreurPieces = null;
    for (const f of fichiers) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!EXTENSIONS_PIECES.includes(ext)) {
        this.erreurPieces = `« ${f.name} » : format non accepté (PDF, PNG, JPG, Word, Excel).`;
        continue;
      }
      if (f.size > TAILLE_PIECE_MAX) {
        this.erreurPieces = `« ${f.name} » dépasse 5 Mo.`;
        continue;
      }
      if (this.pieces.length >= PIECES_MAX) {
        this.erreurPieces = `${PIECES_MAX} pièces au plus.`;
        break;
      }
      if (!this.pieces.some(p => p.name === f.name && p.size === f.size)) this.pieces = [...this.pieces, f];
    }
  }

  retirerPiece(f: File): void {
    this.pieces = this.pieces.filter(p => p !== f);
    this.erreurPieces = null;
  }

  taille(octets: number): string {
    return octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toFixed(1)} Mo`;
  }

  get partageValide(): boolean {
    const f = this.formPartage;
    if (!f.destinataire.trim() || !f.typeTransfert) return false;
    return f.typeTransfert === 'GLOBAL' || this.pratiquesChoisies.size > 0;
  }

  envoyerPartage(): void {
    if (!this.evaluation || !this.partageValide || this.envoiPartage) return;
    const f = this.formPartage;
    const externe = this.destinataireExterne;
    this.envoiPartage = true;
    this.erreurPartage = null;
    this.partageService.partager(this.evaluation.code, {
      codeUniteDestinataire: externe ? null : f.destinataire,
      structureExterne: externe ? f.destinataire.trim() : null,
      typeTransfert: f.typeTransfert!,
      pratiques: f.typeTransfert === 'PARTIEL'
        ? this.pratiquesDisponibles.map(p => p.libelle).filter(l => this.pratiquesChoisies.has(l))
        : [],
      echeance: f.echeance || null,
      message: f.message.trim() || null
    }, this.pieces).subscribe({
      next: p => {
        this.envoiPartage = false;
        this.modalPartage = false;
        this.partages = [p, ...this.partages];
        this.cdr.markForCheck();
        Swal.fire({ icon: 'success', title: 'Risque partagé',
          text: p.externe
            ? `Le transfert à ${p.libelleUniteDestinataire} est enregistré.`
            : `${p.libelleUniteDestinataire} a été notifiée et doit accepter ou refuser le transfert.`,
          timer: 3500, showConfirmButton: false });
      },
      error: err => {
        this.envoiPartage = false;
        this.erreurPartage = err?.message || 'Le partage a échoué';
        this.cdr.markForCheck();
      }
    });
  }

  annulerPartage(p: PartageEvaluationResponse): void {
    Swal.fire({
      icon: 'warning', title: 'Annuler ce partage ?',
      text: p.externe
        ? `Le transfert à ${p.libelleUniteDestinataire} sera annulé.`
        : `${p.libelleUniteDestinataire} ne pourra plus y répondre.`,
      showCancelButton: true, confirmButtonText: 'Annuler le partage', cancelButtonText: 'Retour', confirmButtonColor: '#dc2626'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.partageService.annuler(p.code).subscribe({
        next: maj => { this.partages = this.partages.map(x => x.code === maj.code ? maj : x); this.cdr.markForCheck(); },
        error: err => Swal.fire({ icon: 'error', title: 'Annulation impossible', text: err?.message })
      });
    });
  }

  telechargerPiece(piece: PiecePartage): void {
    this.partageService.telechargerPiece(piece).subscribe({
      error: err => Swal.fire({ icon: 'error', title: 'Téléchargement impossible', text: err?.message })
    });
  }

  statutClasse(s: StatutPartage): string {
    return this.styleStatut[s];
  }

  editEvaluation(): void {
    if (this.evaluation) {
      this.router.navigate(['/evaluations', this.evaluation.code, 'edit']);
    }
  }

  goBack(): void {
    this.router.navigate(['/evaluations']);
  }

  // --- Méthodes pour les scores ---

  getScoreBadgeClass(score: number): string {
    if (score >= 15) return 'bg-red-100 text-red-700';
    if (score >= 10) return 'bg-orange-100 text-orange-700';
    if (score >= 5)  return 'bg-yellow-100 text-yellow-700';
    return 'bg-green-100 text-green-700';
  }

  getScoreLabel(score: number): string {
    if (score >= 15) return 'Critique';
    if (score >= 10) return 'Élevé';
    if (score >= 5)  return 'Moyen';
    return 'Faible';
  }

  // --- Méthodes utilitaires pour l'affichage ---

  formatDate(date?: string): string {
    if (!date) return 'Non définie';
    const d = new Date(date);
    return isNaN(d.getTime()) ? 'Date invalide' : d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  getAgentLabel(): string {
    if (!this.evaluation) return 'Non assigné';
    if (this.evaluation.nomAgent && this.evaluation.matriculeAgent) {
      return `${this.evaluation.matriculeAgent} - ${this.evaluation.nomAgent}`;
    }
    return this.evaluation.nomAgent || this.evaluation.matriculeAgent || 'Non assigné';
  }

  getRiskLabel(): string {
    if (!this.evaluation) return '';
    return `${this.evaluation.code} - ${this.evaluation.libelleRisque}`;
  }

  getControlesExistants(): string {
    return this.evaluation?.controleExistants || 'Aucun contrôle existant renseigné';
  }

  getControlesInexistants(): string {
    return this.evaluation?.controleInexistants || 'Aucun contrôle inexistant renseigné';
  }

  getDejaSurvenuLabel(): string {
    return this.evaluation?.dejaSurvenu ? 'Oui' : 'Non';
  }

  libelleFrequence = libelleFrequenceOperation;

  getStrategieRisqueLabel(strategie: string): string {
    switch(strategie) {
      case 'TRAITER': return 'Traiter (ou réduire)';
      case 'TRANSFERER': return 'Transférer (ou partager)';
      case 'TOLERER': return 'Tolérer (ou accepter)';
      case 'TERMINER': return 'Terminer (ou supprimer)';
      default: return strategie;
    }
  }

  // --- Méthodes pour les couleurs des niveaux ---

  getNiveauColor(niveau: number): string {
    switch(niveau) {
      case 1: return 'bg-green-100 text-green-700';
      case 2: return 'bg-emerald-100 text-emerald-700';
      case 3: return 'bg-yellow-100 text-yellow-700';
      case 4: return 'bg-orange-100 text-orange-700';
      case 5: return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  }

  getNiveauLabel(niveau: number): string {
    switch(niveau) {
      case 1: return 'Très faible';
      case 2: return 'Faible';
      case 3: return 'Moyen';
      case 4: return 'Élevé';
      case 5: return 'Très élevé';
      default: return 'Non défini';
    }
  }

  // --- Méthodes pour les pourcentages de maîtrise ---

  calculateMaitrisePourcentage(): number {
    if (!this.evaluation) return 0;
    const totalControles = this.evaluation.protection + this.evaluation.prevention;
    const maxControles = 10; // 5 + 5
    return Math.round((totalControles / maxControles) * 100);
  }

  getMaitriseColor(pourcentage: number): string {
    if (pourcentage >= 80) return 'text-green-600';
    if (pourcentage >= 60) return 'text-emerald-600';
    if (pourcentage >= 40) return 'text-yellow-600';
    if (pourcentage >= 20) return 'text-orange-600';
    return 'text-red-600';
  }

  // --- Méthodes pour l'amélioration potentielle ---

  getAmeliorationPotentielle(): number {
    if (!this.evaluation) return 0;
    const scoreMax = 25; // 5 * 5
    const amelioration = scoreMax - this.evaluation.scoreResiduel;
    return Math.max(0, amelioration);
  }

  getAmeliorationPourcentage(): number {
    if (!this.evaluation) return 0;
    const scoreMax = 25;
    const amelioration = scoreMax - this.evaluation.scoreResiduel;
    return Math.round((amelioration / scoreMax) * 100);
  }
}