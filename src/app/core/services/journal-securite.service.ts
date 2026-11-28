import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';
import { JournalSecuriteEntree, PageResultat, TypeEvenementSecurite } from '../models/journal-securite.model';

@Injectable({ providedIn: 'root' })
export class JournalSecuriteService {
  private readonly apiUrl = `${environment.apiUrl}/api/journal-securite`;

  constructor(private http: HttpClient, private authService: AuthService, private errorHandler: ErrorHandlerService) {}

  rechercher(filtre: { matricule?: string; types?: TypeEvenementSecurite[]; jours?: number; page?: number; taille?: number }):
    Observable<PageResultat<JournalSecuriteEntree>> {
    const params = new URLSearchParams();
    if (filtre.matricule) params.set('matricule', filtre.matricule);
    (filtre.types || []).forEach(t => params.append('types', t));
    if (filtre.jours) params.set('jours', String(filtre.jours));
    params.set('page', String(filtre.page ?? 0));
    params.set('taille', String(filtre.taille ?? 50));
    return this.http.get<PageResultat<JournalSecuriteEntree>>(`${this.apiUrl}?${params.toString()}`,
      { headers: this.authService.getAuthHeaders() }).pipe(
      catchError(error => {
        const message = this.errorHandler.handleError(error);
        return throwError(() => ({ message, status: error.status }));
      })
    );
  }
}
