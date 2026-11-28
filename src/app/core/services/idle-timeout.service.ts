import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SigrSwal as Swal } from '../utils/sigr-swal';
import { AuthService } from './auth.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

/**
 * Délais par défaut, remplacés au démarrage de la session par ceux que
 * l'administrateur a paramétrés (GET /api/parametres/session, DGI).
 */
const DEFAUT_INACTIVITE_MIN = 30;
const DEFAUT_PREAVIS_MIN = 5;

/** Le jeton est renouvelé quand il lui reste moins de ce délai et que l'utilisateur est actif */
const RENOUVELER_SOUS_MS = 10 * 60 * 1000;
/** Au plus une tentative de renouvellement par minute */
const INTERVALLE_RENOUVELLEMENT_MS = 60 * 1000;

/**
 * Déconnexion automatique pour inactivité, avec avertissement préalable.
 * Instancié une seule fois (providedIn: 'root'), démarré/arrêté au fil
 * des connexions/déconnexions via l'abonnement à AuthService.currentUser$
 * — voir son injection dans AppComponent, qui force cette instanciation
 * dès le démarrage de l'application.
 */
@Injectable({ providedIn: 'root' })
export class IdleTimeoutService {

  private warningTimer: ReturnType<typeof setTimeout> | null = null;
  private logoutTimer: ReturnType<typeof setTimeout> | null = null;
  private countdownInterval: ReturnType<typeof setInterval> | null = null;

  private listening = false;
  private warningDelayMs = (DEFAUT_INACTIVITE_MIN - DEFAUT_PREAVIS_MIN) * 60_000;
  private logoutDelayMs = DEFAUT_INACTIVITE_MIN * 60_000;
  private derniereTentativeRenouvellement = 0;
  private warningShown = false;
  private closingProgrammatically = false;

  private readonly onActivity = (): void => {
    if (this.warningShown) return;
    this.resetTimers();
    this.renouvelerSiNecessaire();
  };

  constructor(
    private authService: AuthService,
    private router: Router,
    private http: HttpClient
  ) {
    this.authService.currentUser$.subscribe(user => {
      if (user) {
        this.start();
      } else {
        this.stop();
      }
    });
  }

  private start(): void {
    if (this.listening) return;
    this.listening = true;
    ACTIVITY_EVENTS.forEach(evt => document.addEventListener(evt, this.onActivity, { passive: true }));
    this.resetTimers();
    this.chargerParametres();
  }

  /** Délais de session paramétrés par l'administrateur */
  private chargerParametres(): void {
    this.http.get<{ inactiviteMinutes: number; preavisMinutes: number }>(
      `${environment.apiUrl}/api/parametres/session`
    ).subscribe({
      next: p => {
        const inactivite = p?.inactiviteMinutes > 0 ? p.inactiviteMinutes : DEFAUT_INACTIVITE_MIN;
        const preavis = p?.preavisMinutes > 0 && p.preavisMinutes < inactivite ? p.preavisMinutes : Math.min(DEFAUT_PREAVIS_MIN, inactivite - 1);
        this.logoutDelayMs = inactivite * 60_000;
        this.warningDelayMs = (inactivite - preavis) * 60_000;
        if (this.listening && !this.warningShown) this.resetTimers();
      },
      error: () => { /* valeurs par défaut conservées */ }
    });
  }

  /**
   * Tant que l'utilisateur est actif, son jeton est renouvelé avant
   * expiration : seule l'inactivité provoque la déconnexion (DGI).
   */
  private renouvelerSiNecessaire(force = false): void {
    const maintenant = Date.now();
    if (!force && maintenant - this.derniereTentativeRenouvellement < INTERVALLE_RENOUVELLEMENT_MS) return;
    if (!force && this.authService.getTokenRemainingMs() > RENOUVELER_SOUS_MS) return;
    if (!this.authService.getToken()) return;
    this.derniereTentativeRenouvellement = maintenant;
    this.authService.renouveler().subscribe({ error: () => { /* l'intercepteur gère un 401 */ } });
  }

  private stop(): void {
    this.listening = false;
    ACTIVITY_EVENTS.forEach(evt => document.removeEventListener(evt, this.onActivity));
    this.clearTimers();
    if (this.warningShown) {
      this.closingProgrammatically = true;
      Swal.close();
    }
  }

  private resetTimers(): void {
    this.clearTimers();
    this.warningTimer = setTimeout(() => this.showWarning(), this.warningDelayMs);
    this.logoutTimer = setTimeout(() => this.forceLogout(), this.logoutDelayMs);
  }

  private clearTimers(): void {
    if (this.warningTimer) clearTimeout(this.warningTimer);
    if (this.logoutTimer) clearTimeout(this.logoutTimer);
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    this.warningTimer = null;
    this.logoutTimer = null;
    this.countdownInterval = null;
  }

  private showWarning(): void {
    this.warningShown = true;
    this.closingProgrammatically = false;
    let secondsLeft = Math.round((this.logoutDelayMs - this.warningDelayMs) / 1000);

    Swal.fire({
      title: 'Toujours là ?',
      html: this.countdownHtml(secondsLeft),
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Rester connecté',
      cancelButtonText: 'Se déconnecter',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        this.countdownInterval = setInterval(() => {
          secondsLeft--;
          const el = document.getElementById('idle-countdown');
          if (el) el.textContent = this.formatTime(secondsLeft);
        }, 1000);
      }
    }).then(result => {
      this.warningShown = false;
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
      }
      // Fermé par forceLogout() (timer de déconnexion écoulé) : déjà géré là-bas.
      if (this.closingProgrammatically) return;

      if (result.isConfirmed) {
        this.resetTimers();
        this.renouvelerSiNecessaire(true);
      } else {
        this.clearTimers();
        this.authService.logout();
        this.router.navigate(['/auth/login']);
      }
    });
  }

  private forceLogout(): void {
    if (this.warningShown) {
      this.closingProgrammatically = true;
      Swal.close();
    }
    this.clearTimers();
    const returnUrl = this.router.url;
    // Déconnexion subie : les saisies en cours sont conservées
    this.authService.logout(true);
    this.router.navigate(['/auth/login'], { queryParams: { returnUrl } }).then(() => {
      Swal.fire({
        title: 'Session expirée',
        text: 'Vous avez été déconnecté(e) après une période d\'inactivité prolongée. Vos saisies en cours ont été sauvegardées : reconnectez-vous pour les reprendre.',
        icon: 'info',
        confirmButtonText: 'OK'
      });
    });
  }

  private countdownHtml(seconds: number): string {
    return `<p style="font-size:14px;color:#475569;margin:0;">Vous allez être déconnecté(e) pour inactivité dans <b id="idle-countdown">${this.formatTime(seconds)}</b>.</p>`;
  }

  private formatTime(totalSeconds: number): string {
    const s = Math.max(0, totalSeconds);
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }
}
