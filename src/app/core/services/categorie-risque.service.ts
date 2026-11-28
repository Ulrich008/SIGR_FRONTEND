import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CategorieRisqueRequest, CategorieRisqueResponse } from '../models/categorie-risque.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({ providedIn: 'root' })
export class CategorieRisqueService {
  private readonly apiUrl = `${environment.apiUrl}/api/categories-risques`;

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

  /** @param actives true pour ne garder que les catégories utilisables sur un nouveau risque */
  getAll(actives = false): Observable<CategorieRisqueResponse[]> {
    return this.http.get<CategorieRisqueResponse[]>(`${this.apiUrl}?actives=${actives}`, this.headers).pipe(
      catchError(e => this.handleError(e))
    );
  }

  create(request: CategorieRisqueRequest): Observable<CategorieRisqueResponse> {
    return this.http.post<CategorieRisqueResponse>(this.apiUrl, request, this.headers).pipe(
      catchError(e => this.handleError(e))
    );
  }

  update(code: string, request: CategorieRisqueRequest): Observable<CategorieRisqueResponse> {
    return this.http.put<CategorieRisqueResponse>(`${this.apiUrl}/${code}`, request, this.headers).pipe(
      catchError(e => this.handleError(e))
    );
  }

  delete(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`, this.headers).pipe(
      catchError(e => this.handleError(e))
    );
  }
}
