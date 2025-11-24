import { environment } from '../../environments/environment';

function trimSlashes(s: string): string {
    return (s || '').replace(/\/+$/, '');
}
function toAbs(pathOrUrl: string): string {
    const p = pathOrUrl || '';
    if (/^https?:\/\//i.test(p)) return p;              // already absolute
    const base = trimSlashes(environment.grails.baseUrl);
    if (p.startsWith('/')) return `${base}${p}`;
    return `${base}/${p}`;
}
function join(base: string, path: string): string {
    const b = trimSlashes(base);
    const p = path?.replace(/^\/+/, '') || '';
    return `${b}/${p}`;
}

export const ApiConfig = {
    apiBase: trimSlashes(environment.apiUrl),

    // Resolve auth endpoints to absolute URLs (prevents drift)
    login:  toAbs(environment.grails.loginUrl),
    logout: toAbs(environment.grails.logoutUrl),
    refresh: toAbs(environment.grails.refreshUrl),
    me:     toAbs(environment.grails.userInfoUrl),

    // Build an absolute API URL from a relative /api path
    api(path: string): string {
        return join(this.apiBase, path);
    },

    // Used by the interceptor to skip attaching tokens to auth endpoints
    isAuthRequest(url: string): boolean {
        const u = (url || '').toLowerCase();
        return (
            u.includes(this.login.toLowerCase())   ||
            u.includes(this.refresh.toLowerCase()) ||
            u.includes(this.logout.toLowerCase())  ||
            u.includes('/api/login')               ||
            u.includes('/tokenrefresh')            ||
            u.includes('/logout')
        );
    },
};
