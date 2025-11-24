import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import {
  BehaviorSubject, Observable, of, firstValueFrom
} from 'rxjs';
import { catchError, filter, map, switchMap, take, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import {
  AuthState, LoginRequest, LoginResponse, PasswordChangeRequest,
  ProfileUpdateRequest, User
} from '../models/auth.model';

const TOKEN_KEY = environment.security.tokenKey;
const REFRESH_KEY = environment.security.refreshTokenKey;
const SKIP_TOAST_HEADER = 'X-Skip-Error-Toast';

function abs(path: string): string {
  const base = (environment.grails.baseUrl || '').replace(/\/+$/, '');
  const p = path?.startsWith('/') ? path : `/${path || ''}`;
  return `${base}${p}`;
}
function normalizeTokens(res: any): { token: string; refreshToken?: string } {
  if (!res || typeof res !== 'object') return { token: '' };
  const token =
      res.token || res.access_token || res.id_token || res.jwt || '';
  const refreshToken =
      res.refreshToken || res.refresh_token || res['refresh-token'] || undefined;
  return { token, refreshToken };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Internal state
  private state$ = new BehaviorSubject<AuthState>({
    isAuthenticated: !!localStorage.getItem(TOKEN_KEY),
    user: null,
    token: localStorage.getItem(TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
    loading: false,
    error: null
  });
  readonly authState$ = this.state$.asObservable();

  // Bootstrap readiness
  private ready$ = new BehaviorSubject<boolean>(false);
  private bootstrapped = false;

  // Cached perms/roles (union of JWT + user)
  private jwtPerms = new Set<string>();
  private jwtRoles = new Set<string>();

  refreshTokensInFlight = false;
  private refreshWaiters: Array<() => void> = [];

  constructor(private http: HttpClient, private router: Router) {
    // Prefill permissions/roles from JWT so the UI can render menus immediately
    const tk = this.currentToken;
    if (tk) this.extractFromJwt(tk);
  }

  // ---------- getters ----------
  get currentUser(): User | null { return this.state$.value.user; }
  get currentToken(): string | null { return localStorage.getItem(TOKEN_KEY); }
  get currentRefresh(): string | null { return localStorage.getItem(REFRESH_KEY); }
  get isAuthenticated(): boolean { return !!this.currentToken; }
  
  /**
   * Get token expiration time in seconds (Unix timestamp)
   */
  getTokenExpiration(): number | null {
    const token = this.currentToken;
    if (!token) return null;
    
    try {
      const [, payloadB64] = token.split('.');
      if (!payloadB64) return null;
      
      const json = JSON.parse(decodeURIComponent(atob(payloadB64).split('').map(c =>
        '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
      ).join('')));
      
      return json?.exp || null;
    } catch {
      return null;
    }
  }
  
  /**
   * Get time until token expiration in seconds
   */
  getTimeUntilExpiration(): number {
    const exp = this.getTokenExpiration();
    if (!exp) return 0;
    
    const now = Math.floor(Date.now() / 1000);
    const remaining = exp - now;
    return Math.max(0, remaining);
  }
  
  /**
   * Check if token is expired
   */
  isTokenExpired(): boolean {
    return this.getTimeUntilExpiration() <= 0;
  }

  // ---------- login / logout ----------
  login(payload: LoginRequest): Observable<User> {
    this.patch({ loading: true, error: null });

    return this.http.post<LoginResponse>(abs(environment.grails.loginUrl), payload).pipe(
        tap(res => {
          const { token, refreshToken } = normalizeTokens(res);
          if (!token) throw new Error('Login failed: token missing');
          localStorage.setItem(TOKEN_KEY, token);
          if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);

          // Update state and pre-fill from this fresh token
          this.extractFromJwt(token);
          this.patch({ isAuthenticated: true, token, refreshToken: refreshToken || null });
        }),
        switchMap(() => this.fetchMyProfile()),
        tap(user => this.patch({ user, loading: false })),
        catchError(err => {
          this.patch({ loading: false, error: err?.error?.message || err?.message || 'Login failed' });
          throw err;
        })
    );
  }

  logout(): Observable<void> {
    const req$ = this.http.post<void>(abs(environment.grails.logoutUrl), {}).pipe(
        catchError(() => of(void 0))
    );
    return req$.pipe(
        tap(() => {
          try {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(REFRESH_KEY);
          } catch {}
          this.jwtPerms.clear();
          this.jwtRoles.clear();
          this.patch({ isAuthenticated: false, user: null, token: null, refreshToken: null });
          this.router.navigateByUrl('/login').catch(() => {});
        })
    );
  }

  // ---------- profile / account ----------
  fetchMyProfile(): Observable<User> {
    const headers = new HttpHeaders().set(SKIP_TOAST_HEADER, 'true');
    return this.http.get<User>(abs(environment.grails.userInfoUrl), { headers }).pipe(
        tap(user => this.patch({ user }))
    );
  }

  updateProfile(update: Partial<User> | ProfileUpdateRequest): Observable<User> {
    return this.http.put<User>(abs(environment.grails.userInfoUrl), update).pipe(
        tap(user => this.patch({ user }))
    );
  }

  changePassword(req: PasswordChangeRequest): Observable<{ success: boolean; message?: string }> {
    return this.http.post<{ success: boolean; message?: string }>(abs('/api/changePassword'), req);
  }

  // ---------- permissions / roles ----------
  hasPermission(permission: string): boolean {
    // union of JWT-derived + user-derived
    const perms = new Set<string>([...this.jwtPerms, ...this.extractPermissionStrings(this.currentUser)]);
    return perms.has(permission);
  }

  hasRole(roleName: string): boolean {
    const roles = new Set<string>([...this.jwtRoles, ...this.extractRoleStrings(this.currentUser)]);
    return roles.has(roleName);
  }

  canAccess(resource: string, action: string): boolean {
    const p = `${resource}:${action}`;
    return this.hasPermission(p) || this.hasRole('admin') || this.hasRole('ROLE_ADMIN');
  }

  // ---------- app bootstrap ----------
  /** Called by APP_INITIALIZER. Fetches profile once if a token exists. Never clears tokens on failure. */
  waitUntilReady(): Promise<void> {
    if (this.bootstrapped) {
      return firstValueFrom(this.ready$.pipe(filter(x => x === true), take(1), map(() => void 0)));
    }
    this.bootstrapped = true;

    if (!this.currentToken) {
      // unauthenticated but ready
      this.ready$.next(true);
      return Promise.resolve();
    }

    return firstValueFrom(
        this.fetchMyProfile().pipe(
            catchError(() => of(null)),  // don’t kill tokens if profile fails
            tap(() => this.ready$.next(true)),
            map(() => void 0)
        )
    );
  }

  // ---------- helpers ----------
  private patch(p: Partial<AuthState>) {
    this.state$.next({ ...this.state$.value, ...p });
  }

  /** Try to populate roles/permissions from JWT claims for instant UI on refresh */
  private extractFromJwt(token: string) {
    try {
      const [, payloadB64] = token.split('.');
      if (!payloadB64) return;
      const json = JSON.parse(decodeURIComponent(atob(payloadB64).split('').map(c =>
          '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
      ).join('')));

      const permKeys = ['permissions', 'perms', 'scopes', 'scope'];
      const roleKeys = ['roles', 'authorities', 'auth', 'role', 'realm_access', 'resource_access'];

      const perms = new Set<string>();
      const roles = new Set<string>();

      // common flat arrays
      permKeys.forEach(k => {
        const v = json?.[k];
        if (Array.isArray(v)) v.forEach((x: any) => typeof x === 'string' && perms.add(x));
        if (typeof v === 'string') v.split(/\s+/).forEach((x: string) => x && perms.add(x));
      });

      roleKeys.forEach(k => {
        const v = json?.[k];
        if (Array.isArray(v)) v.forEach((x: any) => {
          if (typeof x === 'string') roles.add(x);
          else if (x?.authority) roles.add(String(x.authority));
          else if (x?.name) roles.add(String(x.name));
        });
        else if (typeof v === 'string') roles.add(v);
        else if (v && typeof v === 'object') {
          // keycloak-style: { realm_access: { roles: [...] } }
          if (Array.isArray(v.roles)) v.roles.forEach((r: any) => typeof r === 'string' && roles.add(r));
          Object.values(v).forEach((entry: any) => {
            if (entry && Array.isArray(entry.roles)) entry.roles.forEach((r: any) => typeof r === 'string' && roles.add(r));
          });
        }
      });

      this.jwtPerms = perms;
      this.jwtRoles = roles;
    } catch {
      // ignore malformed tokens
    }
  }

  private extractPermissionStrings(user: any): string[] {
    if (!user) return [];
    const out = new Set<string>();

    if (Array.isArray(user.permissions)) {
      user.permissions.forEach((x: any) => {
        if (typeof x === 'string') out.add(x);
        else if (x?.name) out.add(String(x.name));
        else if (x?.authority) out.add(String(x.authority));
      });
    }
    if (Array.isArray(user.authorities)) {
      user.authorities.forEach((x: any) => {
        if (typeof x === 'string') out.add(x);
        else if (x?.authority) out.add(String(x.authority));
        else if (x?.name) out.add(String(x.name));
      });
    }

    const roles = this.extractRoleObjects(user);
    roles.forEach((r: any) => {
      const rp = Array.isArray(r?.permissions) ? r.permissions : [];
      rp.forEach((x: any) => {
        if (typeof x === 'string') out.add(x);
        else if (x?.name) out.add(String(x.name));
        else if (x?.authority) out.add(String(x.authority));
      });
    });

    return Array.from(out);
  }

  private extractRoleStrings(user: any): string[] {
    const roles = this.extractRoleObjects(user);
    const out = new Set<string>();
    roles.forEach((r: any) => {
      if (typeof r === 'string') out.add(r);
      else if (r?.name) out.add(String(r.name));
      else if (r?.authority) out.add(String(r.authority));
    });
    const single = (user as any)?.role;
    if (single) {
      if (typeof single === 'string') out.add(single);
      else if (single?.name) out.add(String(single.name));
      else if (single?.authority) out.add(String(single.authority));
    }
    return Array.from(out);
  }

  private extractRoleObjects(user: any): any[] {
    if (!user) return [];
    const roles: any[] = [];
    if (Array.isArray(user.roles)) roles.push(...user.roles);
    if (Array.isArray(user.authorities)) roles.push(...user.authorities);
    const single = (user as any)?.role;
    if (single) roles.push(single);
    return roles;
  }

  refreshToken(skipLogoutOnFailure: boolean = false): Promise<string> {
    if (this.refreshTokensInFlight) {
      return new Promise(res => this.refreshWaiters.push(() => res(this.currentToken || '')));
    }
    this.refreshTokensInFlight = true;

    const body = { refreshToken: this.currentRefresh };
    return firstValueFrom(this.http.post<any>((environment.grails.baseUrl.replace(/\/+$/,'') + environment.grails.refreshUrl), body)).then(res => {
      const { token, refreshToken } = ((): any => {
        if (!res) return {};
        return {
          token: res.token || res.access_token || res.jwt,
          refreshToken: res.refreshToken || res.refresh_token
        };
      })();
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
      this.patch({ token, refreshToken, isAuthenticated: !!token });
      // wake waiters
      this.refreshTokensInFlight = false;
      this.refreshWaiters.splice(0).forEach(fn => fn());
      return token;
    }).catch(err => {
      this.refreshTokensInFlight = false;
      this.refreshWaiters.splice(0).forEach(fn => fn());
      // Only logout on refresh failure if not explicitly skipped (for extend session)
      if (!skipLogoutOnFailure) {
        // hard logout on refresh failure
        return firstValueFrom(this.logout()).then(() => { throw err; });
      } else {
        // Don't logout - let caller handle the error
        throw err;
      }
    });
  }

}
