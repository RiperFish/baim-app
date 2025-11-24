import {
    HttpInterceptorFn,
    HttpRequest,
    HttpHandlerFn,
    HttpErrorResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { AuthService } from '../services/auth.service';

const SKIP_TOAST_HEADER = 'X-Skip-Error-Toast';

export const errorInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next: HttpHandlerFn) => {
    const toast = inject(ToastService);
    const auth = inject(AuthService);

    return next(req).pipe(
        catchError((err: any) => {
            if (req.headers.has(SKIP_TOAST_HEADER)) {
                return throwError(() => err);
            }
            if (err instanceof HttpErrorResponse) {
                if (err.status === 0) {
                    toast.error('Network error', 'Cannot reach the server.');
                } else if (err.status === 401) {
                    // Check if this is a session expiration issue
                    const isExpired = auth.isTokenExpired();
                    const timeRemaining = auth.getTimeUntilExpiration();
                    
                    // Only show toast if token is actually expired or about to expire
                    // The auth interceptor will handle token refresh attempts
                    if (isExpired || timeRemaining <= 0) {
                        toast.error(
                            'Session Expired', 
                            'Your session has expired. Please sign in again to continue.'
                        );
                    } else {
                        // Token refresh might be in progress, don't show error yet
                        // The auth interceptor will handle it
                    }
                } else if (err.status >= 500) {
                    toast.error('Server error', 'Something went wrong on the server.');
                }
            }
            return throwError(() => err);
        })
    );
};
