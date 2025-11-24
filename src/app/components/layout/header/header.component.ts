import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { SidebarService } from '../../../services/sidebar.service';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';
import { User } from '../../../models/auth.model';

interface Breadcrumb {
  label: string;
  url: string;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent implements OnInit, OnDestroy {
  showUserDropdown = false;
  currentUser: User | null = null;
  breadcrumbs: Breadcrumb[] = [];
  private subscription = new Subscription();

  constructor(
    private sidebarService: SidebarService,
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router,
    private activatedRoute: ActivatedRoute
  ) {}

  ngOnInit() {
    // Subscribe to auth state for current user
    this.subscription.add(
      this.authService.authState$.subscribe(authState => {
        this.currentUser = authState.user;
      })
    );

    // Subscribe to router events for breadcrumbs
    this.subscription.add(
      this.router.events.pipe(
        filter(event => event instanceof NavigationEnd)
      ).subscribe(() => {
        this.buildBreadcrumbs();
      })
    );

    // Build initial breadcrumbs
    this.buildBreadcrumbs();
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  private buildBreadcrumbs() {
    this.breadcrumbs = [];
    let route: ActivatedRoute | null = this.activatedRoute.root;
    let url = '';

    while (route) {
      if (route.snapshot.url.length > 0) {
        const routeUrl = route.snapshot.url.map(segment => segment.path).join('/');
        url += `/${routeUrl}`;
        
        const breadcrumbLabel = route.snapshot.data['breadcrumb'];
        if (breadcrumbLabel) {
          this.breadcrumbs.push({
            label: breadcrumbLabel,
            url: url
          });
        }
      }

      const nextRoute: ActivatedRoute | null = route.firstChild;
      route = nextRoute;
    }
  }

  toggleSidebar() {
    this.sidebarService.toggleSidebar();
  }

  toggleUserDropdown() {
    this.showUserDropdown = !this.showUserDropdown;
  }

  closeUserDropdown() {
    this.showUserDropdown = false;
  }

  logout() {
    this.closeUserDropdown();

    this.authService.logout().subscribe({
      next: () => {
        this.toastService.success('Logged Out', 'You have been successfully logged out');
        this.router.navigate(['/login']);
      },
      error: () => {
        this.toastService.error('Logout Error', 'An error occurred during logout');
        this.router.navigate(['/login']);
      }
    });
  }
}