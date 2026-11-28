import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

/** 'ministeres' = logos des ministères, 'agents' = photos des agents */
export type CategorieImage = 'ministeres' | 'agents';

/**
 * Logos des ministères et photos des agents. Les images sont protégées par
 * le jeton : elles sont récupérées en blob puis exposées par une URL locale
 * (blob:), gardée en cache pour la session.
 */
@Injectable({ providedIn: 'root' })
export class ImageReferentielService {
  private readonly apiUrl = `${environment.apiUrl}/api/images`;
  private cache = new Map<string, Observable<string | null>>();

  /** Formats et taille acceptés, alignés sur ImageReferentielService (backend) */
  static readonly FORMATS = '.png,.jpg,.jpeg';
  static readonly TAILLE_MAX = 3 * 1024 * 1024;

  constructor(private http: HttpClient, private authService: AuthService, private errorHandler: ErrorHandlerService) {}

  private get headers() {
    return { headers: this.authService.getAuthHeaders() };
  }

  private erreur(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  /** Codes (ministères) ou matricules (agents) ayant une image */
  listerCles(categorie: CategorieImage): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/${categorie}`, this.headers).pipe(catchError(e => this.erreur(e)));
  }

  /** URL locale de l'image, ou null s'il n'y en a pas */
  url(categorie: CategorieImage, cle: string): Observable<string | null> {
    const k = `${categorie}:${cle}`;
    if (!this.cache.has(k)) {
      this.cache.set(k, this.http.get(`${this.apiUrl}/${categorie}/${encodeURIComponent(cle)}`,
        { headers: this.authService.getAuthHeaders(), responseType: 'blob' }).pipe(
        map(blob => URL.createObjectURL(blob)),
        catchError(() => of(null)),
        shareReplay(1)
      ));
    }
    return this.cache.get(k)!;
  }

  deposer(categorie: CategorieImage, cle: string, fichier: File): Observable<void> {
    const data = new FormData();
    data.append('fichier', fichier);
    return this.http.put<void>(`${this.apiUrl}/${categorie}/${encodeURIComponent(cle)}`, data, this.headers).pipe(
      tap(() => this.cache.delete(`${categorie}:${cle}`)),
      catchError(e => this.erreur(e))
    );
  }

  supprimer(categorie: CategorieImage, cle: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${categorie}/${encodeURIComponent(cle)}`, this.headers).pipe(
      tap(() => this.cache.delete(`${categorie}:${cle}`)),
      catchError(e => this.erreur(e))
    );
  }
}
