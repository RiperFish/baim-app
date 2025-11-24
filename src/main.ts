import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { APP_INITIALIZER } from '@angular/core';

import { provideRouter, Router } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterOutlet, NavigationEnd, ActivatedRoute } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Chart, registerables } from 'chart.js';

import { routes } from './app/app.routes';
import { SidebarComponent } from './app/components/layout/sidebar/sidebar.component';
import { HeaderComponent } from './app/components/layout/header/header.component';
import { ToastComponent } from './app/components/shared/toast/toast.component';
import { ConfirmationModalContainerComponent } from './app/components/shared/confirmation-modal/confirmation-modal-container.component';
import { SessionWarningComponent } from './app/components/auth/session-warning/session-warning.component';
import { SidebarService } from './app/services/sidebar.service';
import { AuthService } from './app/services/auth.service';
import { SessionWarningService } from './app/services/session-warning.service';
import { authInterceptor } from './app/interceptors/auth.interceptor';
import { errorInterceptor } from './app/interceptors/error.interceptor';
import { authInitializer } from './app/core/auth.initializer';


// Register Chart.js components globally
Chart.register(...registerables);

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, SidebarComponent, HeaderComponent, ToastComponent, ConfirmationModalContainerComponent, SessionWarningComponent],
  template: `
    <div class="app-layout" *ngIf="showLayout; else loginLayout">
      <app-sidebar *ngIf="isAuthenticated"></app-sidebar>
      <app-header *ngIf="isAuthenticated"></app-header>
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>
     
      <app-toast></app-toast>
      <app-confirmation-modal-container></app-confirmation-modal-container>
      <app-session-warning *ngIf="isAuthenticated"></app-session-warning>
    </div>
    
    <ng-template #loginLayout>
      <div class="login-layout">
        <router-outlet></router-outlet>
        <app-toast></app-toast>
        <app-confirmation-modal-container></app-confirmation-modal-container>
      </div>
    </ng-template>
  `,
  styles: [`
    .app-layout {
      display: flex;
      min-height: 100dvh;
      min-height: 100vh;
    }

    .main-content {
      flex: 1;
      /* background-color: #f5f5f5; */
    }
    
    .login-layout {
      min-height: 100vh;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    @media (max-width: 768px) {
      .app-layout {
        flex-direction: column;
      }

      .main-content {
        margin-left: 0;
        margin-top: 50px;
      }
    }
  `]
})
export class App {
  isAuthenticated = false;
  showLayout = true;
  
  constructor(
    private router: Router,
    private authService: AuthService
  ) {
    // Subscribe to auth state changes
    this.authService.authState$.subscribe(authState => {
      this.isAuthenticated = authState.isAuthenticated;
    });
    
    // Subscribe to route changes to determine layout
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      this.showLayout = !this.isLoginRoute(event.url);
    });
  }
  
  private isLoginRoute(url: string): boolean {
    return url === '/login' || url === '/unauthorized' || url === '/';
  }
}

bootstrapApplication(App, {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    SidebarService,
    AuthService,
    SessionWarningService,
    { provide: APP_INITIALIZER, useFactory: authInitializer, deps: [AuthService], multi: true },

  ]
});