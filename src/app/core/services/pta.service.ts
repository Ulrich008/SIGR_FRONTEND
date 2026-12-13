import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErrorHandlerService } from './error-handler.service';
import { PtaCriteres, PtaPerimetre, PtaResponse } from '../models/pta.model';

/** Plan de Travail Annuel relatif aux risques : aperçu puis génération Excel / PDF */
@Injectable({ providedIn: 'root' })
export class PtaService {
  private readonly apiUrl = `${environment.apiUrl}/api/pta`;

  constructor(private http: HttpClient, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  private params(c: PtaCriteres): HttpParams {
    let p = new HttpParams().set('codeMinistere', c.codeMinistere).set('annee', String(c.annee));
    if (c.codeUnite) p = p.set('codeUnite', c.codeUnite);
    return p;
  }

  perimetre(): Observable<PtaPerimetre[]> {
    return this.http.get<PtaPerimetre[]>(`${this.apiUrl}/perimetre`).pipe(catchError(e => this.handleError(e)));
  }

  apercu(c: PtaCriteres): Observable<PtaResponse> {
    return this.http.get<PtaResponse>(this.apiUrl, { params: this.params(c) }).pipe(catchError(e => this.handleError(e)));
  }

  /** Génère le fichier et l'enregistre sur le poste */
  generer(c: PtaCriteres, format: 'excel' | 'pdf'): Observable<void> {
    return this.http.get(`${this.apiUrl}/${format}`, { params: this.params(c), responseType: 'blob', observe: 'response' }).pipe(
      map((r: HttpResponse<Blob>) => {
        const nom = this.nomFichier(r.headers.get('Content-Disposition'))
          ?? `PTA_Risques_${c.annee}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
        const url = URL.createObjectURL(r.body as Blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nom;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }),
      catchError(e => this.handleError(e))
    );
  }

  private nomFichier(disposition: string | null): string | null {
    if (!disposition) return null;
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (utf8) return decodeURIComponent(utf8[1]);
    const simple = /filename="?([^";]+)"?/i.exec(disposition);
    return simple ? simple[1] : null;
  }
}
