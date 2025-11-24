import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { SidebarService } from '../../../services/sidebar.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="sidebar" [class.open]="isOpen">
      <div class="sidebar-overlay" *ngIf="isOpen" (click)="closeSidebar()"></div>
      <div class="sidebar-header">
        <div class="logo">
          <img 
            src="assets/logo.png" 
            alt="Agriculture Logo" 
            class="logo-image"
            (error)="showFallbackLogo = true">
          <div class="logo-fallback" *ngIf="showFallbackLogo">
            <i class="fas fa-leaf"></i>
            <span>AgriSystem</span>
          </div>
        </div>
      </div>
      
      <nav class="sidebar-nav">
        <ul class="nav-list">
          <li class="nav-item">
            <a href="https://demo.baims.bz" class="nav-link back-to-main">
              <i class="fas fa-arrow-left"></i>
              <span>Back to Main App</span>
            </a>
          </li>
          <li class="nav-divider"></li>
          
          <li class="nav-item">
            <a routerLink="/agroprocessors/dashboard" routerLinkActive="active" class="nav-link">
              <i class="fas fa-industry"></i>
              <span>Agroprocessors</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="canViewProducts()">
            <a routerLink="/products/dashboard" routerLinkActive="active" class="nav-link">
              <i class="fas fa-box"></i>
              <span>Products</span>
            </a>
          </li>


          <li class="nav-item">
            <a routerLink="/nursery/dashboard" routerLinkActive="active" class="nav-link">
              <i class="fas fa-leaf"></i>
              <span>Nurseries</span>
            </a>
          </li>
          
          
          <li class="nav-item" *ngIf="canViewPlants()">
            <a routerLink="/plant-species/dashboard" routerLinkActive="active" class="nav-link">
              <i class="fas fa-dna"></i>
              <span>Plant Species</span>
            </a>
          </li>
          
        
          <li class="nav-item" routerLinkActive="active">
            <a class="nav-link" routerLink="/asa/dashboard">
              <i class="fas fa-toolbox"></i>
              <span>ASA</span>
            </a>
          </li>

          <li class="nav-item">
            <a routerLink="/cost-of-production/dashboard" routerLinkActive="active" class="nav-link">
              <i class="fas fa-calculator"></i>
              <span>Cost of Production</span>
            </a>
          </li>
          
          <li class="nav-item" *ngIf="canViewDataVisualizations()">
            <a routerLink="/maps-launcher" routerLinkActive="active" class="nav-link">
              <i class="fas fa-map"></i>
              <span>Maps</span>
            </a>
          </li>
        </ul>
      </nav>
    </div>
  `,
  styles: [`
    .sidebar {
      position: fixed;
      top: 0;
      left: 0;
      width: 270px;
      height: 100vh;
      background-color: #F3EBE5;
      z-index: 1000;
      overflow-y: auto;
      transition: all 0.3s ease;
      padding-inline: 20px;
    }

    .sidebar-header {
      padding: 20px;
      text-align: center;
      padding-top: 10px;
      padding-left: 0;
    }

    .logo {
      display: flex;
      flex-direction: column;
      align-items: center;
      align-items: start;
    }

    .logo-image {
      max-width: 120px;
      height: auto;
      margin-bottom: 10px;
    }

    .logo-fallback {
      display: flex;
      flex-direction: column;
      align-items: center;
      color: var(--primary-green, #7cb342);
    }

    .logo-fallback i {
      font-size: 32px;
      margin-bottom: 8px;
    }

    .logo-fallback span {
      font-weight: 600;
      font-size: 16px;
    }

    .sidebar-nav {
      padding-top: 20px;
    }

    .nav-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .nav-item {
      border-bottom: 1px solid var(--border-light);
      margin-bottom:4px;
    }

    .nav-divider {
      height: 1px;
      background-color: var(--border-light);
      margin: 10px 0;
      list-style: none;
    }

    .back-to-main {
      /* background-color: rgba(108, 117, 125, 0.1); */
      color: var(--text-secondary) !important;
      font-weight: 400;
    }

    .back-to-main:hover {
      /* background-color: rgba(108, 117, 125, 0.2) !important; */
      border-right: 3px solid #6c757d !important;
    }

    .nav-link {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      color: var(--text-secondary);
      text-decoration: none;
      transition: all 0.3s ease;
      border-radius: 14px;
      border:1px solid transparent;
    }

    .nav-link:hover, .nav-link.active {
      background-color: rgba(124, 179, 66, 0.1);
      color: var(--primary-green);
      border-right: 3px solid var(--primary-green);
      background: #fff;
      border: 1px solid #7cb34291;
      position:relative;
      font-weight: 500;
    }
    .nav-link:hover::before, .nav-link.active::before{
      content: "";
      height: 22px;
      width: 3px;
      background: #7cb342c4;
      left: -1px;
      position: absolute;
      border-radius: 40px;
    } 
    .nav-link i {
      width: 20px;
      margin-right: 12px;
      font-size: 16px;
    }

    .nav-link.maps-link {
      background: linear-gradient(135deg, rgba(124, 179, 66, 0.1) 0%, rgba(76, 175, 80, 0.05) 100%);
      border-left: 3px solid var(--primary-green);
    }

    .nav-link.maps-link:hover {
      background: linear-gradient(135deg, rgba(124, 179, 66, 0.15) 0%, rgba(76, 175, 80, 0.1) 100%);
      border-left: 4px solid var(--primary-green);
    }

    @media (max-width: 768px) {
      .sidebar {
        width: 250px;
        transform: translateX(-100%);
        transition: transform 0.3s ease;
        z-index: 2000;
        box-shadow: 2px 0 10px rgba(0,0,0,0.1);
      }

      .sidebar.open {
        transform: translateX(0);
      }

      .sidebar-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-color: rgba(0, 0, 0, 0.5);
        z-index: 1999;
        display: block;
      }

      .nav-link {
        padding: 12px 15px;
        font-size: 14px;
      }
    }
  `]
})
export class SidebarComponent implements OnInit, OnDestroy {
  isOpen = false;
  showFallbackLogo = false;
  private subscription: Subscription = new Subscription();

  constructor(
    private sidebarService: SidebarService,
    private authService: AuthService
  ) { }

  ngOnInit() {
    this.subscription = this.sidebarService.sidebarOpen$.subscribe(isOpen => {
      this.isOpen = isOpen;
    });
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  closeSidebar() {
    this.sidebarService.closeSidebar();
  }

  // Permission check methods
  canViewAgroprocessors(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Agroprocessor');
  }

  canCreateAgroprocessors(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Agroprocessor');
  }

  canViewNurseries(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Nursery');
  }

  canCreateNurseries(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Nursery');
  }

  canViewCOP(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_COP');
  }

  canCreateCOP(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_COP');
  }

  canViewPlants(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }

  canCreatePlants(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canViewProducts(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Product');
  }

  canViewDataVisualizations(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_DataVisualizations');
  }
}