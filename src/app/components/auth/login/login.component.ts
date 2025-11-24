import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute, NavigationExtras, UrlTree } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';
import { LoginRequest, User } from '../../../models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit, OnDestroy {
  loginForm!: FormGroup;
  isLoading = false;
  errorMessage = '';
  showPassword = false;
  showFallbackLogo = false;

  private sub = new Subscription();

  // Default landing (adjust if you prefer another module)
  private returnUrl = '/agroprocessors/dashboard';

  constructor(
      private fb: FormBuilder,
      private auth: AuthService,
      private toast: ToastService,
      private router: Router,
      private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required]],
      password: ['', [Validators.required]],
      rememberMe: [true]
    });

    // Prefer query param, then navigation state, then default
    const qp = this.route.snapshot.queryParamMap.get('returnUrl');
    const navState = this.router.getCurrentNavigation()?.extras?.state as { returnUrl?: string } | undefined;
    const candidate = qp || navState?.returnUrl || this.returnUrl;

    // Sanitize and store
    this.returnUrl = this.sanitizeReturnUrl(candidate);
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  onSubmit(): void {
    if (this.loginForm.invalid || this.isLoading) return;

    const payload: LoginRequest = this.loginForm.value;
    this.isLoading = true;
    this.errorMessage = '';

    this.sub.add(
        this.auth.login(payload).subscribe({
          next: (user: User) => {
            const name = user?.firstName || user?.username || 'User';
            this.toast.success('Login successful', `Welcome back, ${name}!`);

            // Replace the /login entry in history so Back doesn’t return here
            this.router.navigateByUrl(this.returnUrl, { replaceUrl: true });
          },
          error: (err) => {
            this.errorMessage = err?.error?.message || 'Login failed';
            this.toast.error('Login failed', this.errorMessage);
          },
          complete: () => {
            this.isLoading = false;
          }
        })
    );
  }

  clearError(): void {
    this.errorMessage = '';
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  isFieldInvalid(controlName: string): boolean {
    const c = this.loginForm.get(controlName);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  getFieldError(controlName: string): string {
    const c = this.loginForm.get(controlName);
    if (!c || !c.errors) return '';
    if (c.errors['required']) return 'This field is required';
    return 'Invalid value';
  }

  // ---- helpers ----

  /** Ensure the returnUrl is an internal route and not /login to avoid loops. */
  private sanitizeReturnUrl(url: string): string {
    if (!url) return '/agroprocessors/dashboard';

    // Disallow absolute/external URLs
    if (/^https?:\/\//i.test(url)) return '/agroprocessors/dashboard';

    // Disallow navigating back to login (would cause another redirect chain)
    if (url === '/login' || url.startsWith('/login?')) {
      return '/agroprocessors/dashboard';
    }

    // Normalize to start with a slash
    return url.startsWith('/') ? url : `/${url}`;
  }
}
