import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErrorHandlerService } from './error-handler.service';
import {
  PartageEvaluationRequest, PartageEvaluationResponse, PiecePartage, PratiqueTransferable,
  ReponsePartageRequest, StructurePartage
} from '../models/partage-evaluation.model';

/** Partage d'une évaluation avec une autre structure (transfert d'une partie du risque) */
@Injectable({ providedIn: 'root' })
export class PartageEvaluationService {
  private readonly apiUrl = `${environment.apiUrl}/api/partages-evaluation`;

  constructor(private http: HttpClient, private errorHandler: ErrorHandlerService) {}

  private handleError(error: any) {
    const message = this.errorHandler.handleError(error);
    return throwError(() => ({ message, status: error.status }));
  }

  pourEvaluation(codeEvaluation: string): Observable<PartageEvaluationResponse[]> {
    return this.http.get<PartageEvaluationResponse[]>(`${this.apiUrl}/evaluation/${codeEvaluation}`)
      .pipe(catchError(e => this.handleError(e)));
  }

  structures(codeEvaluation: string): Observable<StructurePartage[]> {
    return this.http.get<StructurePartage[]>(`${this.apiUrl}/evaluation/${codeEvaluation}/structures`)
      .pipe(catchError(e => this.handleError(e)));
  }

  /** Bonnes pratiques inexistantes de l'évaluation (transfert partiel) */
  pratiques(codeEvaluation: string): Observable<PratiqueTransferable[]> {
    return this.http.get<PratiqueTransferable[]>(`${this.apiUrl}/evaluation/${codeEvaluation}/pratiques`)
      .pipe(catchError(e => this.handleError(e)));
  }

  /** Envoi multipart : données JSON + pièces justificatives */
  partager(codeEvaluation: string, req: PartageEvaluationRequest, fichiers: File[] = []): Observable<PartageEvaluationResponse> {
    const corps = new FormData();
    corps.append('donnees', new Blob([JSON.stringify(req)], { type: 'application/json' }));
    fichiers.forEach(f => corps.append('fichiers', f, f.name));
    return this.http.post<PartageEvaluationResponse>(`${this.apiUrl}/evaluation/${codeEvaluation}`, corps)
      .pipe(catchError(e => this.handleError(e)));
  }

  /**
   * Télécharge une pièce justificative et l'enregistre sur le poste (requête
   * HttpClient : le jeton passe par l'intercepteur, un simple lien ne
   * l'enverrait pas).
   */
  telechargerPiece(piece: PiecePartage): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${piece.codePartage}/pieces/${piece.id}`, { responseType: 'blob' })
      .pipe(
        tap(blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = piece.nomFichier;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        }),
        catchError(e => this.handleError(e))
      );
  }

  recus(): Observable<PartageEvaluationResponse[]> {
    return this.http.get<PartageEvaluationResponse[]>(`${this.apiUrl}/recus`)
      .pipe(catchError(e => this.handleError(e)));
  }

  envoyes(): Observable<PartageEvaluationResponse[]> {
    return this.http.get<PartageEvaluationResponse[]>(`${this.apiUrl}/envoyes`)
      .pipe(catchError(e => this.handleError(e)));
  }

  repondre(code: string, req: ReponsePartageRequest): Observable<PartageEvaluationResponse> {
    return this.http.patch<PartageEvaluationResponse>(`${this.apiUrl}/${code}/reponse`, req)
      .pipe(catchError(e => this.handleError(e)));
  }

  annuler(code: string): Observable<PartageEvaluationResponse> {
    return this.http.patch<PartageEvaluationResponse>(`${this.apiUrl}/${code}/annuler`, {})
      .pipe(catchError(e => this.handleError(e)));
  }
}
