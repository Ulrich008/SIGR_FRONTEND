import { AvisRisqueRequest } from '../models/risque.model';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PlanMitigationRequest, GenerationPlanMitigationRequest, PlanMitigationResponse } from '../models/plan-mitigation.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class PlanMitigationService {
  private readonly apiUrl = `${environment.apiUrl}/api/plans-mitigation`;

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

  getAll(): Observable<PlanMitigationResponse[]> {
    return this.http.get<PlanMitigationResponse[]>(this.apiUrl, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  getByCode(code: string): Observable<PlanMitigationResponse> {
    return this.http.get<PlanMitigationResponse>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  create(request: PlanMitigationRequest): Observable<PlanMitigationResponse> {
    return this.http.post<PlanMitigationResponse>(this.apiUrl, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  updateByCode(code: string, request: PlanMitigationRequest): Observable<PlanMitigationResponse> {
    return this.http.put<PlanMitigationResponse>(`${this.apiUrl}/${code}`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Crée un plan à partir des processus, actions et indicateurs choisis */
  generer(request: GenerationPlanMitigationRequest): Observable<PlanMitigationResponse> {
    return this.http.post<PlanMitigationResponse>(`${this.apiUrl}/generer`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Régénère un plan existant avec une nouvelle sélection */
  regenerer(code: string, request: GenerationPlanMitigationRequest): Observable<PlanMitigationResponse> {
    return this.http.put<PlanMitigationResponse>(`${this.apiUrl}/${code}/generer`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  deleteByCode(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Clôturer un plan de mitigation (réservé au CCI) */
  cloturer(code: string): Observable<PlanMitigationResponse> {
    return this.http.patch<PlanMitigationResponse>(`${this.apiUrl}/${code}/cloturer`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  // ================= CIRCUIT DE VALIDATION (IGF 2.3) =================

  /** Manager Risque : transmettre au CCI pour pré-validation */
  transmettre(code: string): Observable<PlanMitigationResponse> {
    return this.http.patch<PlanMitigationResponse>(`${this.apiUrl}/${code}/transmettre`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** CCI (pré-validation) ou DG (validation) : Valider / Différer / Rejeter */
  validerAvis(code: string, request: AvisRisqueRequest): Observable<PlanMitigationResponse> {
    return this.http.patch<PlanMitigationResponse>(`${this.apiUrl}/${code}/avis`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }
}
