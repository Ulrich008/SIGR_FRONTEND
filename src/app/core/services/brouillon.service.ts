import { DestroyRef, Injectable } from '@angular/core';
import { FormArray, FormGroup } from '@angular/forms';
import { SigrSwal as Swal } from '../utils/sigr-swal';
import { AuthService } from './auth.service';

/** Brouillon conservé au plus 7 jours */
const DUREE_CONSERVATION_MS = 7 * 24 * 60 * 60 * 1000;
/** Fréquence de la sauvegarde automatique */
const INTERVALLE_SAUVEGARDE_MS = 3000;

interface Brouillon {
  date: number;
  valeur: EtatFormulaire;
}

interface EtatFormulaire {
  form: unknown;
  extra?: unknown;
}

export interface SuiviBrouillon {
  /** Identifiant du formulaire, ex. 'risque:nouveau' ou 'risque:R001' */
  cle: string;
  form: FormGroup;
  destroyRef: DestroyRef;
  /** État du formulaire tenu hors du FormGroup (listes saisies, etc.) */
  extra?: { lire: () => unknown; restaurer: (valeur: any) => void };
}

@Injectable({ providedIn: 'root' })
export class BrouillonService {

  private suivis = new Map<string, ReturnType<typeof setInterval>>();

  constructor(private authService: AuthService) {}

  async demarrer(opts: SuiviBrouillon): Promise<boolean> {
    this.arreter(opts.cle);
    const repris = await this.proposerReprise(opts);

    // Référence : l'état du formulaire prêt (ou repris). Rien n'est
    // sauvegardé tant que l'utilisateur n'a rien changé.
    const reference = repris ? null : this.capturer(opts);
    let dernier = reference;

    const id = setInterval(() => {
      const actuel = this.capturer(opts);
      if (actuel === dernier) return;
      dernier = actuel;
      if (actuel === reference) {
        this.supprimer(opts.cle);
      } else {
        this.enregistrer(opts.cle, JSON.parse(actuel));
      }
    }, INTERVALLE_SAUVEGARDE_MS);

    this.suivis.set(opts.cle, id);
    opts.destroyRef.onDestroy(() => this.arreter(opts.cle));
    return repris;
  }

  /** À appeler après un enregistrement réussi */
  effacer(cle: string): void {
    this.arreter(cle);
    this.supprimer(cle);
  }

  // ---------------------------------------------------------------------

  private async proposerReprise(opts: SuiviBrouillon): Promise<boolean> {
    const brouillon = this.lire(opts.cle);
    if (!brouillon) return false;

    const quand = new Date(brouillon.date).toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
    const result = await Swal.fire({
      title: 'Saisie interrompue',
      html: `<p style="font-size:14px;color:#475569;margin:0;">Une saisie non enregistrée de ce formulaire a été sauvegardée le <b>${quand}</b>. Voulez-vous la reprendre ?</p>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Reprendre ma saisie',
      cancelButtonText: 'Repartir de zéro'
    });

    if (!result.isConfirmed) {
      this.supprimer(opts.cle);
      return false;
    }
    try {
      this.restaurerFormulaire(opts.form, brouillon.valeur.form);
      if (opts.extra && brouillon.valeur.extra !== undefined) {
        opts.extra.restaurer(brouillon.valeur.extra);
      }
      opts.form.markAsDirty();
    } catch (e) {
      console.error('Reprise de la saisie impossible :', e);
    }
    return true;
  }

  private capturer(opts: SuiviBrouillon): string {
    const etat: EtatFormulaire = { form: opts.form.getRawValue() };
    if (opts.extra) etat.extra = opts.extra.lire();
    return JSON.stringify(etat);
  }

  private arreter(cle: string): void {
    const id = this.suivis.get(cle);
    if (id) clearInterval(id);
    this.suivis.delete(cle);
  }

  private enregistrer(cle: string, valeur: EtatFormulaire): void {
    const k = this.cleStockage(cle);
    if (!k) return;
    try {
      localStorage.setItem(k, JSON.stringify({ date: Date.now(), valeur } as Brouillon));
    } catch { /* quota dépassé ou stockage bloqué : on ignore */ }
  }

  private supprimer(cle: string): void {
    const k = this.cleStockage(cle);
    if (!k) return;
    try { localStorage.removeItem(k); } catch { /* stockage indisponible */ }
  }

  private lire(cle: string): Brouillon | null {
    const k = this.cleStockage(cle);
    if (!k) return null;
    try {
      const brut = localStorage.getItem(k);
      if (!brut) return null;
      const b = JSON.parse(brut) as Brouillon;
      if (!b?.date || !b.valeur || Date.now() - b.date > DUREE_CONSERVATION_MS) {
        localStorage.removeItem(k);
        return null;
      }
      return b;
    } catch {
      return null;
    }
  }

  private cleStockage(cle: string): string | null {
    const matricule = this.authService.getCurrentUser()?.matricule;
    return matricule ? `sigr_brouillon:${matricule}:${cle}` : null;
  }

  /**
   * patchValue ignore les éléments en trop d'un FormArray : on agrandit
   * d'abord chaque FormArray en clonant la structure de son premier
   * élément, pour restaurer aussi les lignes ajoutées par l'utilisateur.
   */
  private restaurerFormulaire(form: FormGroup, valeur: unknown): void {
    if (!valeur || typeof valeur !== 'object') return;
    this.ajusterTableaux(form, valeur);
    form.patchValue(valeur as Record<string, unknown>);
  }

  private ajusterTableaux(control: FormGroup | FormArray, valeur: unknown): void {
    if (!valeur || typeof valeur !== 'object') return;
    if (control instanceof FormArray) {
      const items = Array.isArray(valeur) ? valeur : [];
      const modele = control.at(0);
      while (modele && control.length < items.length) {
        control.push(this.cloner(modele));
      }
      items.forEach((v, i) => {
        const c = control.at(i);
        if (c instanceof FormGroup || c instanceof FormArray) this.ajusterTableaux(c, v);
      });
      return;
    }
    Object.entries(valeur as Record<string, unknown>).forEach(([nom, v]) => {
      const c = control.get(nom);
      if (c instanceof FormGroup || c instanceof FormArray) this.ajusterTableaux(c, v);
    });
  }

  private cloner(c: unknown): any {
    if (c instanceof FormGroup) {
      const g = new FormGroup({});
      Object.entries(c.controls).forEach(([k, v]) => g.addControl(k, this.cloner(v)));
      return g;
    }
    if (c instanceof FormArray) {
      return new FormArray(c.controls.map(x => this.cloner(x)));
    }
    const ctrl = c as any;
    return new ctrl.constructor(null, ctrl.validator, ctrl.asyncValidator);
  }
}
