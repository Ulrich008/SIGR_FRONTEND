import { AvisRisqueRequest } from '../models/risque.model';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProcessusRequest, ProcessusResponse } from '../models/processus.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class ProcessusService {
  private readonly apiUrl = `${environment.apiUrl}/api/processus`;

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

  getAll(): Observable<ProcessusResponse[]> {
    return this.http.get<ProcessusResponse[]>(this.apiUrl, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  getByCode(code: string): Observable<ProcessusResponse> {
    return this.http.get<ProcessusResponse>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  create(request: ProcessusRequest): Observable<ProcessusResponse> {
    return this.http.post<ProcessusResponse>(this.apiUrl, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  update(code: string, request: ProcessusRequest): Observable<ProcessusResponse> {
    return this.http.put<ProcessusResponse>(`${this.apiUrl}/${code}`, request, this.headers).pipe(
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
  transmettre(code: string): Observable<ProcessusResponse> {
    return this.http.patch<ProcessusResponse>(`${this.apiUrl}/${code}/transmettre`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** CCI (pré-validation) ou DG (validation) : Valider / Différer / Rejeter */
  validerAvis(code: string, request: AvisRisqueRequest): Observable<ProcessusResponse> {
    return this.http.patch<ProcessusResponse>(`${this.apiUrl}/${code}/avis`, request, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }
}
