import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErrorHandlerService } from './error-handler.service';
import { CampagneActualisationResponse, LancementCampagne, SemestreCourant } from '../models/campagne-actualisation.model';

/** Campagnes semestrielles d'actualisation de la cartographie (INStaD n° 4) */
@Injectable({ providedIn: 'root' })
export class CampagneActualisationService {
  private readonly apiUrl = `${environment.apiUrl}/api/campagnes-actualisation`;

  constructor(private http: HttpClient, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  lister(): Observable<CampagneActualisationResponse[]> {
    return this.http.get<CampagneActualisationResponse[]>(this.apiUrl).pipe(catchError(e => this.handleError(e)));
  }

  semestreCourant(): Observable<SemestreCourant> {
    return this.http.get<SemestreCourant>(`${this.apiUrl}/semestre-courant`).pipe(catchError(e => this.handleError(e)));
  }

  obtenir(code: string): Observable<CampagneActualisationResponse> {
    return this.http.get<CampagneActualisationResponse>(`${this.apiUrl}/${code}`).pipe(catchError(e => this.handleError(e)));
  }

  lancer(l: LancementCampagne): Observable<CampagneActualisationResponse> {
    const data = new FormData();
    data.append('annee', String(l.annee));
    data.append('semestre', String(l.semestre));
    data.append('dateLimite', l.dateLimite);
    if (l.instructions) data.append('instructions', l.instructions);
    if (l.noteReference) data.append('noteReference', l.noteReference);
    if (l.codeMinistere) data.append('codeMinistere', l.codeMinistere);
    data.append('note', l.note);
    return this.http.post<CampagneActualisationResponse>(this.apiUrl, data).pipe(catchError(e => this.handleError(e)));
  }

  cloturer(code: string): Observable<CampagneActualisationResponse> {
    return this.http.patch<CampagneActualisationResponse>(`${this.apiUrl}/${code}/cloture`, {}).pipe(catchError(e => this.handleError(e)));
  }

  note(code: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${code}/note`, { responseType: 'blob' }).pipe(catchError(e => this.handleError(e)));
  }

  exportExcel(code: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${code}/export/excel`, { responseType: 'blob' }).pipe(catchError(e => this.handleError(e)));
  }
}
