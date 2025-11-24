import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiConfig } from '../core/api.config';

function norm(path: string): string {
    const p = path?.replace(/^\/+/, '') || '';
    return ApiConfig.api(`/${p}`);
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
    constructor(private http: HttpClient) {}

    // NOTE:
    // Accept `options?: any` so callers can pass observe/params/headers/etc.
    // To keep our return type always Observable<T>, cast the HttpClient call.
    // This avoids the compiler widening to Observable<HttpEvent<T>>.
    get<T>(path: string, options?: any): Observable<T> {
        return this.http.get(norm(path), options) as unknown as Observable<T>;
    }

    post<T>(path: string, body: any, options?: any): Observable<T> {
        return this.http.post(norm(path), body, options) as unknown as Observable<T>;
    }

    put<T>(path: string, body: any, options?: any): Observable<T> {
        return this.http.put(norm(path), body, options) as unknown as Observable<T>;
    }

    patch<T>(path: string, body: any, options?: any): Observable<T> {
        return this.http.patch(norm(path), body, options) as unknown as Observable<T>;
    }

    delete<T = void>(path: string, options?: any): Observable<T> {
        return this.http.delete(norm(path), options) as unknown as Observable<T>;
    }
}
