import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

export interface ParametreSysteme {
  cle: string;
  valeur: string;
  libelle: string;
  description?: string;
  min?: number;
  max?: number;
  defaut?: number;
  modifiePar?: string;
  modifieLe?: string;
}

/** DGI : paramètres réglables par l'administrateur (session, alertes, relances) */
@Injectable({ providedIn: 'root' })
export class ParametreSystemeService {
  private readonly apiUrl = `${environment.apiUrl}/api/parametres`;

  constructor(private http: HttpClient, private authService: AuthService, private errorHandler: ErrorHandlerService) {}

  private get headers() {
    return { headers: this.authService.getAuthHeaders() };
  }

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  getAll(): Observable<ParametreSysteme[]> {
    return this.http.get<ParametreSysteme[]>(this.apiUrl, this.headers).pipe(catchError(e => this.handleError(e)));
  }

  update(cle: string, valeur: string): Observable<ParametreSysteme> {
    return this.http.put<ParametreSysteme>(`${this.apiUrl}/${cle}`, { valeur }, this.headers).pipe(catchError(e => this.handleError(e)));
  }
}
