import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ErrorHandlerService } from './error-handler.service';

export type TypeImport = 'PROCESSUS' | 'RISQUES' | 'PLANS_MITIGATION' | 'ACTIONS'
  | 'RECO_AUDIT_EXTERNE' | 'RECO_IGFR' | 'RECO_IGF' | 'RECO_COUR_DES_COMPTES' | 'RECO_PTF';

export interface ImportAnomalie {
  ligne: number;
  colonne?: string;
  message: string;
}

export interface ImportRapport {
  type: TypeImport;
  simulation: boolean;
  totalLignes: number;
  lignesValides: number;
  importees: number;
  anomalies: ImportAnomalie[];
  codesCrees: string[];
}

/** DGI : import Excel/CSV à partir de modèles normalisés */
@Injectable({ providedIn: 'root' })
export class ImportDonneesService {
  private readonly apiUrl = `${environment.apiUrl}/api/imports`;

  constructor(private http: HttpClient, private authService: AuthService, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  modele(type: TypeImport): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${type}/modele`, {
      headers: this.authService.getAuthHeaders(), responseType: 'blob'
    }).pipe(catchError(e => this.handleError(e)));
  }

  /** simulation=true : analyse seule, rien n'est enregistré */
  importer(type: TypeImport, fichier: File, simulation: boolean): Observable<ImportRapport> {
    const data = new FormData();
    data.append('file', fichier);
    return this.http.post<ImportRapport>(`${this.apiUrl}/${type}?simulation=${simulation}`, data, {
      headers: this.authService.getAuthHeaders()
    }).pipe(catchError(e => this.handleError(e)));
  }
}
