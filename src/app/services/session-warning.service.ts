import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subscription, interval } from 'rxjs';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';

export interface SessionWarningState {
    showWarning: boolean;
    timeRemaining: number; // seconds
    isExpired: boolean;
}

@Injectable({ providedIn: 'root' })
export class SessionWarningService implements OnDestroy {
    private _warningState$ = new BehaviorSubject<SessionWarningState>({
        showWarning: false,
        timeRemaining: 0,
        isExpired: false
    });
    
    readonly warningState$ = this._warningState$.asObservable();
    
    private checkInterval?: Subscription;
    private authStateSubscription?: Subscription;
    private warningShown = false;
    private readonly WARNING_THRESHOLD = 5 * 60; // 5 minutes in seconds
    private readonly CHECK_INTERVAL = 30; // Check every 30 seconds
    
    constructor(
        private authService: AuthService,
        private router: Router
    ) {
        // Reset warning state when user logs in
        this.authStateSubscription = this.authService.authState$.subscribe(authState => {
            if (authState.isAuthenticated) {
                // User just logged in - reset warning state
                this.resetWarningState();
                this.startMonitoring();
            } else {
                // User logged out - stop monitoring and clear warning
                this.stopMonitoring();
                this._warningState$.next({
                    showWarning: false,
                    timeRemaining: 0,
                    isExpired: false
                });
            }
        });
        
        this.startMonitoring();
    }
    
    ngOnDestroy(): void {
        this.stopMonitoring();
        if (this.authStateSubscription) {
            this.authStateSubscription.unsubscribe();
        }
    }
    
    /**
     * Start monitoring token expiration
     */
    startMonitoring(): void {
        if (this.checkInterval) {
            return; // Already monitoring
        }
        
        this.checkInterval = interval(this.CHECK_INTERVAL * 1000).subscribe(() => {
            if (!this.authService.isAuthenticated) {
                this.stopMonitoring();
                return;
            }
            
            const timeRemaining = this.getTimeUntilExpiration();
            
            if (timeRemaining <= 0) {
                // Session expired
                this._warningState$.next({
                    showWarning: false,
                    timeRemaining: 0,
                    isExpired: true
                });
                this.handleSessionExpired();
            } else if (timeRemaining <= this.WARNING_THRESHOLD && !this.warningShown) {
                // Show warning when 5 minutes or less remaining
                this.warningShown = true;
                this._warningState$.next({
                    showWarning: true,
                    timeRemaining: timeRemaining,
                    isExpired: false
                });
            } else if (timeRemaining > this.WARNING_THRESHOLD) {
                // Reset warning flag if time increased (token refreshed)
                this.warningShown = false;
                this._warningState$.next({
                    showWarning: false,
                    timeRemaining: timeRemaining,
                    isExpired: false
                });
            } else if (this.warningShown) {
                // Update remaining time in warning
                this._warningState$.next({
                    showWarning: true,
                    timeRemaining: timeRemaining,
                    isExpired: false
                });
            }
        });
    }
    
    /**
     * Stop monitoring token expiration
     */
    stopMonitoring(): void {
        if (this.checkInterval) {
            this.checkInterval.unsubscribe();
            this.checkInterval = undefined;
        }
        this.warningShown = false;
    }
    
    /**
     * Get time until token expiration in seconds
     */
    getTimeUntilExpiration(): number {
        const token = this.authService.currentToken;
        if (!token) {
            return 0;
        }
        
        try {
            const [, payloadB64] = token.split('.');
            if (!payloadB64) return 0;
            
            const json = JSON.parse(decodeURIComponent(atob(payloadB64).split('').map(c =>
                '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
            ).join('')));
            
            const exp = json?.exp;
            if (!exp || typeof exp !== 'number') {
                // If no expiration, assume 1 hour default
                return 3600;
            }
            
            const now = Math.floor(Date.now() / 1000);
            const remaining = exp - now;
            return Math.max(0, remaining);
        } catch {
            // If token parsing fails, assume expired
            return 0;
        }
    }
    
    /**
     * Format time remaining as MM:SS
     */
    formatTimeRemaining(seconds: number): string {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    /**
     * Extend session by refreshing token
     * Uses the refresh token to get a new access token without losing user's work
     */
    async extendSession(): Promise<boolean> {
        // Check if refresh token exists before attempting refresh
        const refreshToken = this.authService.currentRefresh;
        if (!refreshToken) {
            console.error('No refresh token available - cannot extend session');
            this._warningState$.next({
                showWarning: false,
                timeRemaining: 0,
                isExpired: true
            });
            // No refresh token - must login again
            this.router.navigate(['/login'], {
                queryParams: { sessionExpired: 'true' }
            });
            return false;
        }

        console.log('Attempting to extend session using refresh token...');
        
        try {
            // Attempt to refresh the access token using the refresh token
            // Pass skipLogoutOnFailure=true to prevent automatic logout on failure
            // This preserves user's work in case of network errors
            const newToken = await this.authService.refreshToken(true);
            
            if (newToken) {
                // Successfully refreshed - reset warning state
                console.log('Session extended successfully');
                this.resetWarningState();
                return true;
            } else {
                // No token returned - refresh failed
                throw new Error('Token refresh returned no token');
            }
        } catch (error: any) {
            console.error('Failed to extend session:', error);
            
            // Check if refresh token still exists (if it was cleared, it means it was invalid/expired)
            const stillHasRefreshToken = this.authService.currentRefresh;
            const stillAuthenticated = this.authService.isAuthenticated;
            
            // Check error status to determine if it's an auth error (401/403) vs network error
            const isAuthError = error?.status === 401 || error?.status === 403;
            
            if (!stillHasRefreshToken || isAuthError) {
                // Refresh token was invalid/expired or server rejected it
                console.log('Refresh token was invalid/expired - cannot extend session');
                this._warningState$.next({
                    showWarning: false,
                    timeRemaining: 0,
                    isExpired: true
                });
                // Must login again - refresh token is gone or invalid
                // Note: This will cause logout, but refresh token is expired so we can't extend
                if (stillAuthenticated) {
                    // Only logout if still authenticated (to clear state)
                    this.authService.logout().subscribe(() => {
                        this.router.navigate(['/login'], {
                            queryParams: { sessionExpired: 'true' }
                        });
                    });
                } else {
                    // Already logged out
                    this.router.navigate(['/login'], {
                        queryParams: { sessionExpired: 'true' }
                    });
                }
            } else {
                // Still have refresh token - might be a network error
                // Keep user logged in and warning visible so they can try again
                console.warn('Token refresh failed but refresh token still exists - may be network issue. User can try again.');
                this._warningState$.next({
                    showWarning: true,
                    timeRemaining: this.getTimeUntilExpiration(),
                    isExpired: false
                });
                // Don't navigate - preserve user's work
            }
            return false;
        }
    }
    
    /**
     * Reset warning state (called after successful login or token refresh)
     */
    private resetWarningState(): void {
        this.warningShown = false;
        const timeRemaining = this.getTimeUntilExpiration();
        this._warningState$.next({
            showWarning: false,
            timeRemaining: timeRemaining,
            isExpired: false
        });
    }
    
    /**
     * Logout user immediately
     */
    logoutNow(): void {
        this.authService.logout().subscribe(() => {
            this._warningState$.next({
                showWarning: false,
                timeRemaining: 0,
                isExpired: false
            });
            this.router.navigate(['/login']);
        });
    }
    
    /**
     * Dismiss warning (user chose to ignore)
     */
    dismissWarning(): void {
        this._warningState$.next({
            showWarning: false,
            timeRemaining: this.getTimeUntilExpiration(),
            isExpired: false
        });
    }
    
    /**
     * Handle session expiration
     */
    private handleSessionExpired(): void {
        this.stopMonitoring();
        this.authService.logout().subscribe(() => {
            this.router.navigate(['/login'], {
                queryParams: { expired: 'true' }
            });
        });
    }
    
    /**
     * Check if session is about to expire (within warning threshold)
     */
    isAboutToExpire(): boolean {
        const timeRemaining = this.getTimeUntilExpiration();
        return timeRemaining > 0 && timeRemaining <= this.WARNING_THRESHOLD;
    }
    
    /**
     * Check if session is expired
     */
    isExpired(): boolean {
        return this.getTimeUntilExpiration() <= 0;
    }
}

