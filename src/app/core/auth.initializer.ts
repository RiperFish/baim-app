import { AuthService } from '../services/auth.service';

export function authInitializer(auth: AuthService) {
    return () => auth.waitUntilReady();
}
