import { Injectable } from '@angular/core';
import {
    CanActivate, CanActivateChild, Router, ActivatedRouteSnapshot, RouterStateSnapshot
} from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate, CanActivateChild {
    constructor(private auth: AuthService, private router: Router) {}

    canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
        return this.check(state.url);
    }
    canActivateChild(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
        return this.check(state.url);
    }

    private check(returnUrl: string): boolean {
        // If a token exists, allow navigation. Do not fetch or redirect here.
        if (this.auth.currentToken) return true;

        // No token → go to login with returnUrl
        this.router.navigate(['/login'], { queryParams: { returnUrl } });
        return false;
    }
}
