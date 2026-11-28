import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { PreuveIndicateurDetail, PreuveIndicateurResponse } from '../models/preuve-indicateur.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

/** Preuves de mise en œuvre rattachées à un indicateur (IGF 1.4) */
@Injectable({
  providedIn: 'root'
})
export class PreuveIndicateurService {
  private readonly apiUrl = `${environment.apiUrl}/api/indicateurs-performance`;

  /** Doit rester aligné sur PreuveIndicateurServiceImpl (backend) */
  static readonly EXTENSIONS_ACCEPTEES = '.pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx';
  static readonly TAILLE_MAX = 5 * 1024 * 1024;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private errorHandler: ErrorHandlerService
  ) {}

  private get headers() {
    return { headers: this.authService.getAuthHeaders() };
  }

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  /** Formats affichables directement dans l'application (aperçu) */
  static estPrevisualisable(typeMime?: string): boolean {
    return !!typeMime && (typeMime === 'application/pdf' || typeMime.startsWith('image/'));
  }

  /** Toutes les preuves du périmètre de l'utilisateur, ou celles d'un plan / d'une action */
  listerTout(filtre: { codePlan?: string; codeAction?: string } = {}): Observable<PreuveIndicateurDetail[]> {
    const params = new URLSearchParams();
    if (filtre.codePlan) params.set('codePlan', filtre.codePlan);
    if (filtre.codeAction) params.set('codeAction', filtre.codeAction);
    const q = params.toString();
    return this.http.get<PreuveIndicateurDetail[]>(
      `${environment.apiUrl}/api/preuves-indicateurs${q ? '?' + q : ''}`, this.headers
    ).pipe(catchError(error => this.handleError(error)));
  }

  /** Télécharge le fichier sur le poste de l'utilisateur */
  enregistrerSurPoste(codeIndicateur: string, preuve: { id: string; nomFichier: string }): Observable<void> {
    return new Observable<void>(obs => {
      const sub = this.telecharger(codeIndicateur, preuve.id).subscribe({
        next: blob => {
          const url = URL.createObjectURL(blob);
          const lien = document.createElement('a');
          lien.href = url;
          lien.download = preuve.nomFichier;
          lien.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          obs.next();
          obs.complete();
        },
        error: e => obs.error(e)
      });
      return () => sub.unsubscribe();
    });
  }

  lister(codeIndicateur: string): Observable<PreuveIndicateurResponse[]> {
    return this.http.get<PreuveIndicateurResponse[]>(
      `${this.apiUrl}/${encodeURIComponent(codeIndicateur)}/preuves`, this.headers
    ).pipe(catchError(error => this.handleError(error)));
  }

  deposer(codeIndicateur: string, fichier: File, description?: string): Observable<PreuveIndicateurResponse> {
    const formData = new FormData();
    formData.append('fichier', fichier);
    if (description?.trim()) {
      formData.append('description', description.trim());
    }
    return this.http.post<PreuveIndicateurResponse>(
      `${this.apiUrl}/${encodeURIComponent(codeIndicateur)}/preuves`, formData, this.headers
    ).pipe(catchError(error => this.handleError(error)));
  }

  telecharger(codeIndicateur: string, idPreuve: string): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/${encodeURIComponent(codeIndicateur)}/preuves/${encodeURIComponent(idPreuve)}`,
      { headers: this.authService.getAuthHeaders(), responseType: 'blob' as const }
    ).pipe(catchError(error => this.handleError(error)));
  }

  supprimer(codeIndicateur: string, idPreuve: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(codeIndicateur)}/preuves/${encodeURIComponent(idPreuve)}`, this.headers
    ).pipe(catchError(error => this.handleError(error)));
  }
}
