import {
    HttpContextToken,
    HttpErrorResponse,
    HttpInterceptorFn,
    HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { from, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const SKIP_AUTH_HEADER = new HttpContextToken<boolean>(() => false);
export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);

const AUTH_ENDPOINT_PATTERNS: RegExp[] = [
    /\/login(?:\?|$)/i,
    /\/logout(?:\?|$)/i,
    /\/tokenRefresh(?:\?|$)/i,
    /\/refresh(?:\?|$)/i,
];

function isAuthRequest(url: string): boolean {
    const u = url.toLowerCase();
    return AUTH_ENDPOINT_PATTERNS.some(re => re.test(u));
}

function attachAuth(req: HttpRequest<any>, token?: string): HttpRequest<any> {
    if (!token) return req;
    return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const auth = inject(AuthService);

    const skipHeader = req.context.get(SKIP_AUTH_HEADER) || isAuthRequest(req.url);
    const skipRefresh = req.context.get(SKIP_AUTH_REFRESH) || isAuthRequest(req.url);

    // Normalize possible null to undefined for strict mode
    const tokenNormalized: string | undefined = skipHeader ? undefined : (auth.currentToken ?? undefined);
    const authReq = skipHeader ? req : attachAuth(req, tokenNormalized);

    return next(authReq).pipe(
        catchError((err: HttpErrorResponse) => {
            if (err.status !== 401 || skipRefresh) {
                return throwError(() => err);
            }

            // Guard: no usable refresh token? (treat empty string or null as absent)
            if (auth.currentRefresh == null || auth.currentRefresh === '') {
                return throwError(() => err);
            }

            return from(auth.refreshToken()).pipe(
                switchMap((newToken /* string | null | undefined */) => {
                    // Prefer freshly issued token; fall back to whatever is avialable; normalize to undefined
                    const retryToken: string | undefined = (newToken ?? auth.currentToken) ?? undefined;
                    const retried = skipHeader ? req : attachAuth(req, retryToken);
                    return next(retried);
                }),
                catchError((refreshErr) => {
                    return throwError(() =>
                        refreshErr instanceof HttpErrorResponse ? refreshErr : err
                    );
                })
            );
        })
    );
};
