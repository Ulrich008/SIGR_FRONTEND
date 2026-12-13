import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErrorHandlerService } from './error-handler.service';
import {
  RecommandationExterneRequest, RecommandationExterneResponse,
  SourceRecommandation, SuiviRecommandationExterneRequest
} from '../models/recommandation-externe.model';

/** Recommandations externes : audit externe, IGFR, IGF, Cour des comptes, PTF (INStaD n° 9) */
@Injectable({ providedIn: 'root' })
export class RecommandationExterneService {
  private readonly apiUrl = `${environment.apiUrl}/api/recommandations-externes`;

  constructor(private http: HttpClient, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  lister(source: SourceRecommandation): Observable<RecommandationExterneResponse[]> {
    return this.http.get<RecommandationExterneResponse[]>(this.apiUrl, { params: { source } })
      .pipe(catchError(e => this.handleError(e)));
  }

  creer(req: RecommandationExterneRequest): Observable<RecommandationExterneResponse> {
    return this.http.post<RecommandationExterneResponse>(this.apiUrl, req)
      .pipe(catchError(e => this.handleError(e)));
  }

  modifier(code: string, req: RecommandationExterneRequest): Observable<RecommandationExterneResponse> {
    return this.http.put<RecommandationExterneResponse>(`${this.apiUrl}/${code}`, req)
      .pipe(catchError(e => this.handleError(e)));
  }

  suivi(code: string, req: SuiviRecommandationExterneRequest): Observable<RecommandationExterneResponse> {
    return this.http.patch<RecommandationExterneResponse>(`${this.apiUrl}/${code}/suivi`, req)
      .pipe(catchError(e => this.handleError(e)));
  }

  supprimer(code: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${code}`)
      .pipe(catchError(e => this.handleError(e)));
  }
}
