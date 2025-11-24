import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { AgriInput, AgriInputPrice, AgriInputTrader } from '../models/asa.models';
import {Observable} from "rxjs";
import { AsaItem } from '../models/asa.models';

@Injectable({ providedIn: 'root' })
export class AsaApiService {
    private BASE = `${environment.apiUrl}/agriInputs`;

    constructor(private http: HttpClient) {}

    // --- AgriInput
    list(q = '', size = 20, offset = 0, sort = 'name', order: 'asc' | 'desc' = 'asc', commodityUuid?: string, parentUuid?: string) {
        let params = new HttpParams()
            .set('max', size.toString())
            .set('offset', offset.toString())
            .set('sort', sort)
            .set('order', order);
        if (q) params = params.set('q', q);
        if (commodityUuid) params = params.set('commodityUuid', commodityUuid);
        if (parentUuid) params = params.set('parentUuid', parentUuid);
        return this.http.get<{ items?: AgriInput[]; data?: AgriInput[]; total?: number; meta?: { total: number } }>(this.BASE, { params });
    }
    get(uuid: string, noCache = false) {
        // Validate UUID before making request
        if (!uuid || uuid === 'null' || uuid === 'undefined' || uuid.trim() === '') {
            console.error('Invalid UUID provided to get():', uuid);
            throw new Error(`Invalid UUID: ${uuid}`);
        }
        
        const trimmedUuid = uuid.trim();
        let headers = new HttpHeaders();
        if (noCache) {
            headers = headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
                            .set('Pragma', 'no-cache')
                            .set('Expires', '0')
                            .set('X-Request-Time', Date.now().toString()); // Use custom header instead of query param
        }
        // Don't add query parameter to avoid route matching issues
        const url = `${this.BASE}/${trimmedUuid}`;
        return this.http.get<AgriInput>(url, { headers });
    }
    create(payload: { name: string; description?: string; parentUuid?: string; commodityUuid?: string }) {
        return this.http.post<AgriInput>(this.BASE, payload);
    }
    update(uuid: string, payload: Partial<{ name: string; description?: string; parentUuid?: string; commodityUuid?: string }>) {
        return this.http.put<AgriInput>(`${this.BASE}/${uuid}`, payload);
    }
    remove(uuid: string) { return this.http.delete<void>(`${this.BASE}/${uuid}`); }

    // --- Prices
    listPrices(agriInputUuid: string, size = 20) {
        const params = new HttpParams().set('max', size.toString());
        return this.http.get<{ items: AgriInputPrice[]; total: number }>(`${this.BASE}/${agriInputUuid}/prices`, { params });
    }
    addPrice(agriInputUuid: string, body: Omit<AgriInputPrice,'uuid'|'agriInput'>) {
        return this.http.post<AgriInputPrice>(`${this.BASE}/${agriInputUuid}/prices`, body);
    }
    getPrice(uuid: string) { return this.http.get<AgriInputPrice>(`${environment.apiUrl}/agriInputPrices/${uuid}`); }
    updatePrice(uuid: string, body: Partial<AgriInputPrice>) {
        return this.http.put<AgriInputPrice>(`${environment.apiUrl}/agriInputPrices/${uuid}`, body);
    }
    removePrice(uuid: string) { return this.http.delete<void>(`${environment.apiUrl}/agriInputPrices/${uuid}`); }

    // --- Traders
    listTraders(agriInputUuid: string, size = 20) {
        const params = new HttpParams().set('max', size.toString());
        return this.http.get<{ items: AgriInputTrader[]; total: number }>(`${this.BASE}/${agriInputUuid}/traders`, { params });
    }
    addTrader(agriInputUuid: string, body: { traderUuid: string; status: string; description?: string }) {
        return this.http.post<AgriInputTrader>(`${this.BASE}/${agriInputUuid}/traders`, body);
    }
    getTrader(uuid: string) { return this.http.get<AgriInputTrader>(`${environment.apiUrl}/agriInputTraders/${uuid}`); }
    updateTrader(uuid: string, body: Partial<{ traderUuid: string; status: string; description?: string }>) {
        return this.http.put<AgriInputTrader>(`${environment.apiUrl}/agriInputTraders/${uuid}`, body);
    }
    removeTrader(uuid: string) { return this.http.delete<void>(`${environment.apiUrl}/agriInputTraders/${uuid}`); }

    listInputs(): Observable<AsaItem[]> {
        return this.http.get<AsaItem[]>(`${environment.apiUrl}/agriInputs`);
    }

}
