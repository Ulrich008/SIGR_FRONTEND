import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MainLayoutComponent } from '../../../../layout/main-layout/main-layout.component';
import { MenuItem } from '../../../../layout/sidebar/sidebar.component';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../../shared/page-header/page-header.component';
import { DETAIL_COMPONENTS, BOUTONS_FICHE } from '../../../../shared/detail/detail.components';
import { ChargementComponent } from '../../../../shared/chargement/chargement.component';
import { SigrSwal as Swal, sigrSwalButtons } from '../../../../core/utils/sigr-swal';
import { ControleSecondNiveauService } from '../../../../core/services/controle-second-niveau.service';
import { ControleSecondNiveauResponse } from '../../../../core/models/controle-interne.model';

/** Un volet du contrôle : titre et ses rubriques (libellé → valeur) */
interface Volet {
  titre: string;
  rubriques: { libelle: string; valeur?: string }[];
}

/**
 * Fiche d'un contrôle de second niveau (consultation) ;
 * la modification se fait sur /controle-interne/controles-second-niveau/:code/edit
 */
@Component({
  standalone: true,
  selector: 'app-controle-second-niveau-detail',
  imports: [ChargementComponent, CommonModule, RouterLink, MainLayoutComponent, PageHeaderComponent, ...DETAIL_COMPONENTS],
  templateUrl: './controle-second-niveau-detail.component.html'
})
export class ControleSecondNiveauDetailComponent implements OnInit {
  readonly btn = BOUTONS_FICHE;

  menuItems: MenuItem[];
  controle: ControleSecondNiveauResponse | null = null;
  loading = false;
  error: string | null = null;

  /** Volets regroupés comme dans le formulaire */
  groupes: { titre: string; volets: Volet[] }[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private menuService: MenuService,
    private authService: AuthService,
    private service: ControleSecondNiveauService,
    private cdr: ChangeDetectorRef
  ) {
    this.menuItems = this.menuService.items;
  }

  get canWrite(): boolean {
    return this.authService.hasAnyRole(['SUPER_ADMIN', 'CONTROLEUR_INTERNE']);
  }

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.retour();
      return;
    }
    this.loading = true;
    this.service.getByCode(code).subscribe({
      next: c => {
        this.controle = c;
        this.groupes = this.construireGroupes(c);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.loading = false;
        this.error = e?.message || 'Impossible de charger le contrôle de second niveau';
        this.cdr.detectChanges();
      }
    });
  }

  private construireGroupes(c: ControleSecondNiveauResponse): { titre: string; volets: Volet[] }[] {
    return [
      {
        titre: 'Contrôle de second niveau',
        volets: [
          { titre: 'Tests', rubriques: [
            { libelle: 'Libellé', valeur: c.testsLibelle }, { libelle: 'Constats', valeur: c.testsConstats },
            { libelle: 'Analyse', valeur: c.testsAnalyse }, { libelle: 'Recommandation', valeur: c.testsRecommandation }] },
          { titre: 'Revues', rubriques: [
            { libelle: 'Libellé', valeur: c.revuesLibelle }, { libelle: 'Constats', valeur: c.revuesConstats },
            { libelle: 'Analyse', valeur: c.revuesAnalyse }, { libelle: 'Recommandation', valeur: c.revuesRecommandation }] },
          { titre: 'Vérification', rubriques: [
            { libelle: 'Libellé des pièces', valeur: c.verificationLibelleDesPieces }, { libelle: 'Constats', valeur: c.verificationConstats },
            { libelle: 'Analyse', valeur: c.verificationAnalyse }, { libelle: 'Recommandation', valeur: c.verificationRecommandation }] }
        ]
      },
      {
        titre: 'Évolution de conformité',
        volets: [
          { titre: '', rubriques: [
            { libelle: 'Intitulé de l\'opération', valeur: c.evolutionIntituleOperation },
            { libelle: 'Procédures internes / Renforcements', valeur: c.evolutionProceduresInternesRenforcements },
            { libelle: 'Résultats de conformité', valeur: c.evolutionResultatsConformite },
            { libelle: 'Analyse', valeur: c.evolutionAnalyse }, { libelle: 'Recommandation', valeur: c.evolutionRecommandation }] }
        ]
      },
      {
        titre: 'Anomalies et faiblesses de contrôles',
        volets: [
          { titre: 'Anomalie', rubriques: [
            { libelle: 'Constat', valeur: c.anomalieConstat }, { libelle: 'Analyse', valeur: c.anomalieAnalyse },
            { libelle: 'Recommandation', valeur: c.anomalieRecommandation }] },
          { titre: 'Faiblesse', rubriques: [
            { libelle: 'Constat', valeur: c.faiblesseConstat }, { libelle: 'Analyse', valeur: c.faiblesseAnalyse },
            { libelle: 'Recommandation', valeur: c.faiblesseRecommandation }] }
        ]
      }
    ];
  }

  texte(v?: string): string {
    return (v ?? '').trim();
  }

  retour(): void {
    this.router.navigate(['/controle-interne/controles-second-niveau']);
  }

  modifier(): void {
    if (this.controle) this.router.navigate(['/controle-interne/controles-second-niveau', this.controle.code, 'edit']);
  }

  supprimer(): void {
    if (!this.controle || !this.canWrite) return;
    const code = this.controle.code;
    Swal.fire({
      title: 'Supprimer ce contrôle ?',
      text: 'Cette action est irréversible.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      reverseButtons: true,
      customClass: sigrSwalButtons('danger')
    }).then(r => {
      if (!r.isConfirmed) return;
      this.service.deleteByCode(code).subscribe({
        next: () => {
          Swal.fire({ title: 'Supprimé', text: 'Le contrôle a bien été supprimé.', icon: 'success', timer: 1500, showConfirmButton: false });
          this.retour();
        },
        error: e => Swal.fire({ title: 'Erreur', text: e?.message || 'Suppression impossible', icon: 'error' })
      });
    });
  }

  formatDate(date?: string): string {
    return date ? new Date(date).toLocaleDateString('fr-FR') : '—';
  }
}
