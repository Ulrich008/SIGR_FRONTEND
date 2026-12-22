import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AvisRisqueRequest, RisqueResponse } from '../models/risque.model';
import {
  EtatConsolidation,
  ValidationGlobaleRequest,
  ValidationGlobaleResponse
} from '../models/circuit-validation.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

/** Validation globale (IGF 2.3) : consolidation CCI -> DG -> SGM / CMMR */
@Injectable({ providedIn: 'root' })
export class ValidationGlobaleService {
  private readonly apiUrl = `${environment.apiUrl}/api/validations-globales`;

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

  lister(): Observable<ValidationGlobaleResponse[]> {
    return this.http.get<ValidationGlobaleResponse[]>(this.apiUrl, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  etatConsolidation(): Observable<EtatConsolidation> {
    return this.http.get<EtatConsolidation>(`${this.apiUrl}/consolidation`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  creer(request: ValidationGlobaleRequest): Observable<ValidationGlobaleResponse> {
    return this.http.post<ValidationGlobaleResponse>(this.apiUrl, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  transmettre(code: string): Observable<ValidationGlobaleResponse> {
    return this.http.patch<ValidationGlobaleResponse>(`${this.apiUrl}/${code}/transmettre`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  rendreAvis(code: string, request: AvisRisqueRequest): Observable<ValidationGlobaleResponse> {
    return this.http.patch<ValidationGlobaleResponse>(`${this.apiUrl}/${code}/avis`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Risques du bloc : entrés en cartographie définitive (bloc validé) ou à transmettre (bloc en cours) */
  risques(code: string): Observable<RisqueResponse[]> {
    return this.http.get<RisqueResponse[]>(`${this.apiUrl}/${encodeURIComponent(code)}/risques`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  supprimer(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }
}
