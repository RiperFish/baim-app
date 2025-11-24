import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface CopTemplateDetail {
    uuid?: string;
    agriInputName?: string;
    agriInput?: { uuid: string; name: string };
    quantity?: number;
    unit?: { uuid: string; name: string };
    unitUuid?: string;
    unitCost?: number;
    costType?: string;          // VARIABLE | FIXED
    frequency?: number;
    frequencyUnit?: string;     // PER_SEASON | PER_MONTH | ...
    notes?: string;
    isActive?: boolean;
}

export interface CopTemplate {
    uuid: string;
    name: string;
    commodity?: { uuid: string; name: string };
    copType?: string;
    productionSystem?: string;
    season?: string;
    farmSizeCategory?: string;
    farmSizeUnit?: string;
    notes?: string;
    status?: string;            // DRAFT | ACTIVE | INACTIVE
    createdBy?: string;
    updatedBy?: string;
    details?: CopTemplateDetail[];
}

@Injectable({ providedIn: 'root' })
export class CopTemplateService {
    private readonly baseUrl = `${environment.apiUrl}/cop-templates`;

    constructor(private http: HttpClient) {}

    list(params?: {
        q?: string;
        commodityUuid?: string;
        copType?: string;
        productionSystem?: string;
        season?: string;
        status?: string;
        page?: number;
        max?: number;
    }): Observable<any> {
        let httpParams = new HttpParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') {
                    httpParams = httpParams.set(k, String(v));
                }
            });
        }
        return this.http.get<any>(this.baseUrl, { params: httpParams });
    }

    show(id: string): Observable<CopTemplate> {
        return this.http.get<CopTemplate>(`${this.baseUrl}/${id}`);
    }

    create(body: any): Observable<CopTemplate> {
        return this.http.post<CopTemplate>(this.baseUrl, body);
    }

    update(id: string, body: any): Observable<CopTemplate> {
        return this.http.put<CopTemplate>(`${this.baseUrl}/${id}`, body);
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/${id}`);
    }

    addDetail(templateId: string, body: any): Observable<CopTemplateDetail> {
        return this.http.post<CopTemplateDetail>(`${this.baseUrl}/${templateId}/details`, body);
    }

    updateDetail(templateId: string, detailUuid: string, body: any): Observable<CopTemplateDetail> {
        return this.http.put<CopTemplateDetail>(`${this.baseUrl}/${templateId}/details/${detailUuid}`, body);
    }

    deleteDetail(templateId: string, detailUuid: string): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/${templateId}/details/${detailUuid}`);
    }

    instantiate(templateId: string, overrides: any): Observable<{ uuid: string }> {
        return this.http.post<{ uuid: string }>(`${this.baseUrl}/${templateId}/instantiate`, overrides);
    }
}
