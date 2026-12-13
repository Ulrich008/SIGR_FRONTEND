import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { RepertoireProcessusLigne } from '../models/repertoire-processus.model';
import { ErrorHandlerService } from './error-handler.service';

/** Répertoire des processus et synoptique des risques par structure (INStaD n° 3) */
@Injectable({ providedIn: 'root' })
export class RepertoireProcessusService {
  private readonly apiUrl = `${environment.apiUrl}/api/repertoire-processus`;

  constructor(private http: HttpClient, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  lignes(codeMinistere?: string): Observable<RepertoireProcessusLigne[]> {
    return this.http.get<RepertoireProcessusLigne[]>(this.apiUrl, {
      params: codeMinistere ? { codeMinistere } : undefined
    }).pipe(catchError(error => this.handleError(error)));
  }

  exportExcel(codeMinistere?: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export/excel`, {
      params: codeMinistere ? { codeMinistere } : undefined,
      responseType: 'blob'
    }).pipe(catchError(error => this.handleError(error)));
  }
}
