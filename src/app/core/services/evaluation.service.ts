import { AvisRisqueRequest } from '../models/risque.model';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EvaluationRequest, EvaluationResponse } from '../models/evaluation.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class EvaluationService {
  private readonly apiUrl = `${environment.apiUrl}/api/evaluations`;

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

  getAll(): Observable<EvaluationResponse[]> {
    return this.http.get<EvaluationResponse[]>(this.apiUrl, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Évaluations d'un risque, la plus récente en premier */
  getByRisque(codeRisque: string): Observable<EvaluationResponse[]> {
    return this.http.get<EvaluationResponse[]>(`${this.apiUrl}/risque/${encodeURIComponent(codeRisque)}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  getByCode(code: string): Observable<EvaluationResponse> {
    return this.http.get<EvaluationResponse>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  create(request: EvaluationRequest): Observable<EvaluationResponse> {
    return this.http.post<EvaluationResponse>(this.apiUrl, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  update(code: string, request: EvaluationRequest): Observable<EvaluationResponse> {
    return this.http.put<EvaluationResponse>(`${this.apiUrl}/${code}`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  delete(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  // ================= CIRCUIT DE VALIDATION (IGF 2.3) =================

  /** Manager Risque : transmettre au CCI pour pré-validation */
  transmettre(code: string): Observable<EvaluationResponse> {
    return this.http.patch<EvaluationResponse>(`${this.apiUrl}/${code}/transmettre`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** CCI (pré-validation) ou DG (validation) : Valider / Différer / Rejeter */
  validerAvis(code: string, request: AvisRisqueRequest): Observable<EvaluationResponse> {
    return this.http.patch<EvaluationResponse>(`${this.apiUrl}/${code}/avis`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }
}
