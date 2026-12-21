import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CartographieRisquesRequest, CartographieRisquesResponse } from '../models/cartographie-risques.model';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class CartographieRisquesService {
  private readonly apiUrl = `${environment.apiUrl}/api/cartographies`;

  constructor(
    private http: HttpClient,
    private errorHandler: ErrorHandlerService
  ) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  /**
   * Export Excel (responseType blob) : en cas d'erreur, le corps JSON du
   * backend arrive lui aussi sous forme de Blob ; on le relit pour afficher
   * le vrai message au lieu du générique « Données invalides ».
   */
  private handleBlobError(error: any) {
    if (error?.error instanceof Blob) {
      return from((error.error as Blob).text()).pipe(
        switchMap((texte: string) => {
          let message: string | undefined;
          try { message = JSON.parse(texte)?.message; } catch { /* corps non JSON */ }
          return throwError(() => ({
            message: message || this.errorHandler.handleError(error),
            status: error.status
          }));
        })
      );
    }
    return this.handleError(error);
  }

  getAll(): Observable<CartographieRisquesResponse[]> {
    return this.http.get<CartographieRisquesResponse[]>(this.apiUrl).pipe(
      catchError(error => this.handleError(error))
    );
  }

  getByCode(code: string): Observable<CartographieRisquesResponse> {
    return this.http.get<CartographieRisquesResponse>(`${this.apiUrl}/${code}`).pipe(
      catchError(error => this.handleError(error))
    );
  }

  create(request: CartographieRisquesRequest): Observable<CartographieRisquesResponse> {
    return this.http.post<CartographieRisquesResponse>(this.apiUrl, request).pipe(
      catchError(error => this.handleError(error))
    );
  }

  update(code: string, request: CartographieRisquesRequest): Observable<CartographieRisquesResponse> {
    return this.http.put<CartographieRisquesResponse>(`${this.apiUrl}/${code}`, request).pipe(
      catchError(error => this.handleError(error))
    );
  }

  delete(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`).pipe(
      catchError(error => this.handleError(error))
    );
  }

  exportExcel(annee?: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export/excel`, {
      params: typeof annee === 'number' && Number.isInteger(annee) ? { annee } : undefined,
      responseType: 'blob'
    }).pipe(
      catchError(error => this.handleBlobError(error))
    );
  }

  exportExcelByUnite(codeUnite: string, annee?: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export/excel/unite/${encodeURIComponent(codeUnite)}`, {
      params: typeof annee === 'number' && Number.isInteger(annee) ? { annee } : undefined,
      responseType: 'blob'
    }).pipe(
      catchError(error => this.handleBlobError(error))
    );
  }
}