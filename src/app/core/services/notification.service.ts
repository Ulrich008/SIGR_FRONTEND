import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategorieNotification, NotificationResponse } from '../models/notification.model';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private readonly apiUrl = `${environment.apiUrl}/api/notifications`;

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

  /** Notifications de l'agent connecté, les plus récentes en premier. */
  getAll(categorie?: CategorieNotification): Observable<NotificationResponse[]> {
    const url = categorie ? `${this.apiUrl}?categorie=${categorie}` : this.apiUrl;
    return this.http.get<NotificationResponse[]>(url, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Super admin : notifications ou alertes de tous les agents d'un ministère (lecture seule) */
  getByMinistere(codeMinistere: string, categorie?: CategorieNotification): Observable<NotificationResponse[]> {
    const url = `${this.apiUrl}/ministere/${encodeURIComponent(codeMinistere)}` + (categorie ? `?categorie=${categorie}` : '');
    return this.http.get<NotificationResponse[]>(url, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  /** Non lus : total, notifications et alertes */
  getUnreadCount(): Observable<{ nonLues: number; notifications: number; alertes: number }> {
    return this.http.get<{ nonLues: number; notifications: number; alertes: number }>(`${this.apiUrl}/non-lues/nombre`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  getById(id: string): Observable<NotificationResponse> {
    return this.http.get<NotificationResponse>(`${this.apiUrl}/${id}`, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  markAsRead(id: string): Observable<NotificationResponse> {
    return this.http.patch<NotificationResponse>(`${this.apiUrl}/${id}/lu`, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }

  markAllAsRead(categorie?: CategorieNotification): Observable<void> {
    const url = categorie ? `${this.apiUrl}/tout-lu?categorie=${categorie}` : `${this.apiUrl}/tout-lu`;
    return this.http.patch<void>(url, {}, this.headers).pipe(
      catchError(error => this.handleError(error))
    );
  }
}
