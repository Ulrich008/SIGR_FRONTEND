import { AvisRisqueRequest } from '../models/risque.model';
import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, from } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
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

  /**
   * Télécharge le plan au format PDF ou Excel. Le nom du fichier vient de
   * l'en-tête Content-Disposition ; une erreur renvoyée sous forme de Blob
   * est relue pour afficher le vrai message du backend.
   */
  exporter(code: string, format: 'pdf' | 'excel'): Observable<void> {
    return this.http.get(`${this.apiUrl}/${encodeURIComponent(code)}/export/${format}`, {
      ...this.headers, responseType: 'blob', observe: 'response'
    }).pipe(
      map((r: HttpResponse<Blob>) => {
        const nom = this.nomFichier(r.headers.get('Content-Disposition'))
          ?? `Plan_mitigation_${code}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
        const url = URL.createObjectURL(r.body as Blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nom;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }),
      catchError(error => {
        if (error?.error instanceof Blob) {
          return from((error.error as Blob).text()).pipe(switchMap((texte: string) => {
            let message: string | undefined;
            try { message = JSON.parse(texte)?.message; } catch { /* corps non JSON */ }
            return throwError(() => ({ message: message || this.errorHandler.handleError(error), status: error.status }));
          }));
        }
        return this.handleError(error);
      })
    );
  }

  private nomFichier(disposition: string | null): string | null {
    if (!disposition) return null;
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (utf8) return decodeURIComponent(utf8[1]);
    const simple = /filename="?([^";]+)"?/i.exec(disposition);
    return simple ? simple[1] : null;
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
