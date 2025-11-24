import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, RouterModule } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { SidebarService } from '../../../services/sidebar.service';
import { Router, NavigationStart } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  //<div class="sidebar-overlay" *ngIf="isOpen" (click)="closeSidebar()"></div>
  template: `
    <div class="sidebar" [class.open]="isOpen" (click)="closeSidebar()">
      <div class="sidebar-header">
        <div class="logo" (click)="navigateToDefaultDashboard(); $event.stopPropagation()" style="cursor: pointer;">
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
          
          <li class="nav-item dropdown" [class.open]="activeDropdown === 'agro'">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'agro'"
              aria-controls="agro-submenu"
              (click)="toggleDropdown('agro', $event)"
            >
              <i class="fas fa-industry"></i>
              <span>Agroprocessors</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="agro-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'agro'"
              *ngIf="activeDropdown === 'agro'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/agroprocessors/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/agroprocessors/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> List
                </a>
              </li>
              <li role="none" *ngIf="canCreateAgroprocessors()">
                <a role="menuitem" routerLink="/agroprocessors/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/agroprocessors/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports & Analytics
                </a>
              </li>
                <li role="none">
                <a role="menuitem" routerLink="/agroprocessors/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Guide
                </a>
              </li>
            </ul>
          </li>


          <li class="nav-item dropdown" [class.open]="activeDropdown === 'products'">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'products'"
              aria-controls="products-submenu"
              (click)="toggleDropdown('products', $event)"
            >
              <i class="fas fa-box"></i>
              <span>Products</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="products-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'products'"
              *ngIf="activeDropdown === 'products'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/products/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/products/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> List
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/products/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New Product
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/products/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports
                </a>
              </li>
                <li role="none">
                <a role="menuitem" routerLink="/products/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Products Guide
                </a>
              </li>
            </ul>
          </li>



          <li class="nav-item dropdown" [class.open]="activeDropdown === 'nursery'">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'nursery'"
              aria-controls="nursery-submenu"
              (click)="toggleDropdown('nursery', $event)"
            >
              <i class="fas fa-leaf"></i>
              <span>Nurseries</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="nursery-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'nursery'"
              *ngIf="activeDropdown === 'nursery'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/nursery/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/nursery/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> List
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/nursery/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New Nursery
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/nursery/produced-plants" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Plant Production
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/nursery/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/nursery/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Nursery Guide
                </a>
              </li>
              
            </ul>
          </li>

          
          <li class="nav-item dropdown" [class.open]="activeDropdown === 'plant-species'" *ngIf="canViewPlants()">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'plant-species'"
              aria-controls="plant-species-submenu"
              (click)="toggleDropdown('plant-species', $event)"
            >
              <i class="fas fa-dna"></i>
              <span>Plant Species</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="plant-species-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'plant-species'"
              *ngIf="activeDropdown === 'plant-species'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> Plant Species Registry
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/relationships" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> Plant Species & Varieties
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New Plant
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/plant-species/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Plant Species Guide
                </a>
              </li>
            </ul>
          </li>
          
          <li class="nav-item dropdown" [class.open]="activeDropdown === 'asa'">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'asa'"
              aria-controls="asa-submenu"
              (click)="toggleDropdown('asa', $event)"
            >
              <i class="fas fa-toolbox"></i>
              <span>Agri Inputs</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="asa-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'asa'"
              *ngIf="activeDropdown === 'asa'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/asa/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/asa/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> Agri Inputs Registry
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/asa/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New Agri Input
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/asa/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/asa/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Agri Inputs Guide
                </a>
              </li>
            </ul>
          </li>

          <li class="nav-item dropdown" [class.open]="activeDropdown === 'cop'">
            <button
              class="nav-link dropdown-toggle"
              type="button"
              aria-haspopup="true"
              [attr.aria-expanded]="activeDropdown === 'cop'"
              aria-controls="cop-submenu"
              (click)="toggleDropdown('cop', $event)"
            >
              <i class="fas fa-calculator"></i>
              <span>Cost of Production</span>
              <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
            </button>
            <ul
              id="cop-submenu"
              class="dropdown-menu"
              role="menu"
              [attr.aria-hidden]="activeDropdown !== 'cop'"
              *ngIf="activeDropdown === 'cop'"
            >
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/dashboard" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fa fa-bar-chart"></i> Overview
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/list" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-list"></i> COP Registry
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/create" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> Register New COP
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/templates" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-plus-circle"></i> COP Templates
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/reports" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> Reports
                </a>
              </li>
              <li role="none">
                <a role="menuitem" routerLink="/cost-of-production/help" routerLinkActive="active" class="dropdown-item nav-link">
                  <i class="fas fa-chart-line"></i> COP Guide
                </a>
              </li>
            </ul>
          </li>
          
          <li class="nav-item" *ngIf="canViewDataVisualizations()">
            <a routerLink="/maps-launcher" routerLinkActive="active" class="nav-link" (click)="closeAllDropdowns()">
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
      background-color: #f6f6f6ff;
      background-color: #fff;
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
      /* border-bottom: 1px solid var(--border-light); */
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
      font-family: "Satoshi";
      display: flex;
      align-items: center;
      padding: 10px 16px;
      color: var(--text-secondary);
      text-decoration: none;
      transition: all 0.3s ease;
      border-radius: 10px;
      border:1px solid transparent;
      background: transparent;
      font-size: 14px;
      font-weight: 400 !important;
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

    /* Dropdown specific */
    .dropdown { position: relative; }
    .dropdown .chevron { 
      margin-right:0; 
      font-size: 14px;
      margin-top: 4px;
      color: #929292;
    }
    .dropdown ul .nav-link{ 
      padding-block:8px;
    }
    .dropdown ul li:first-child .nav-link{ 
      padding-block:0 8px;
    }
    .dropdown ul li:last-child .nav-link{ 
      padding-block:8px 0;
    }
    .dropdown-menu{
      list-style: none;
      margin-left: 32px;
      padding-block: 8px 16px;
      /* border-bottom: 1px solid #d9d9d9; */
      margin-bottom: 16px;
      position:relative;
      margin-top:12px;
    }
    .dropdown-menu li{
      border-left: 3px solid #eee;
    }
    .dropdown-menu .nav-link::before{
      content:"";
      background: none;
      transition:.5s;
    }
    .dropdown-menu .nav-link.active::before{
      height: 24px;
      width: 3px;
      left:-3px;
      background: #7cb342c4;
    }
    .dropdown-menu .nav-link:hover::before{
      height: 24px;
      width: 3px;
      left:-3px;
      background: #7cb342c4;
    }
    .dropdown-menu li i{display:none}
    .dropdown-toggle { cursor: pointer;width:100%;}
    .dropdown-toggle:focus,
    .dropdown.open .dropdown-toggle{ 
      /* outline: 2px solid rgba(124,179,66,0.25);  */
      color: var(--primary-green);
      background: #fff;
      border: 1px solid #7cb34291;
      position: relative;
    }
    .dropdown.open .dropdown-toggle::before{
      content: "";
      height: 22px;
      width: 3px;
      background: #7cb342c4;
      left: -1px;
      position: absolute;
      border-radius: 40px;
    }
    .dropdown.open .dropdown-menu .nav-link{ 
      color: var(--text-primary);
      background: transparent;
      border: none;
      position: relative;
    }
    .chevron { margin-left: auto; transition: transform .18s ease; }
    .dropdown.open .chevron { transform: rotate(180deg); }

    /* .dropdown-menu {
      position: absolute;
      left: 6px;
      top: calc(100% + 6px);
      min-width: 220px;
      box-shadow: 0 6px 18px rgba(0,0,0,.08);
      background: #fff;
      border-radius: 6px;
      padding: .25rem 0;
      z-index: 1000;
      transform-origin: top center;
      animation: dropdownIn .14s ease both;
    }
    @keyframes dropdownIn { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .dropdown-item { display:flex; align-items:center; gap:.5rem; padding:.5rem 1rem; color:#333; text-decoration:none; white-space:nowrap; }
    .dropdown-item:hover, .dropdown-item.active, .dropdown-item:focus { background:#f5f6f7; outline:none; }
    .dropdown .divider { height:1px; background:#eee; margin:.35rem 0; } */
 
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
  //agroOpen = false; // submenu state
  activeDropdown: string | null = null;
  private subscription: Subscription = new Subscription();

  constructor(
    private sidebarService: SidebarService,
    private authService: AuthService,
    private router: Router
  ) { }

  ngOnInit() {
    this.subscription = this.sidebarService.sidebarOpen$.subscribe(isOpen => {
      this.isOpen = isOpen;
    });
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        const url = event.urlAfterRedirects;

        if (url.startsWith('/agroprocessors')) {
          this.activeDropdown = 'agro';
        } else if (url.startsWith('/products')) {
          this.activeDropdown = 'products';
        } else if (url.startsWith('/nursery')) {
          this.activeDropdown = 'nursery';
        } else if (url.startsWith('/plant-species')) {
          this.activeDropdown = 'plant-species';
        }

        else if (url.startsWith('/plant-varieties')) {
          this.activeDropdown = 'plant-species';
        }
        else if (url.startsWith('/asa')) {
          this.activeDropdown = 'asa';
        }
        else if (url.startsWith('/cost-of-production')) {
          this.activeDropdown = 'cop';
        }
        else {
          this.activeDropdown = null;
        }
      });
    // Close submenus when route changes
    //this.router.events.subscribe(event => {
    //  if (event instanceof NavigationStart) {
    //    this.agroOpen = false;
    //  }
    //});
  }

  // Toggle dropdown: open requested menu and close others.
  // If the same menu is clicked, it toggles (closes).
  toggleDropdown(menu: string, event?: Event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }

    // If the dropdown is already open → close it
    if (this.activeDropdown === menu) {
      this.activeDropdown = null;
      return;
    }

    // Otherwise → open it
    this.activeDropdown = menu;

    // If user just opened the Agroprocessors dropdown → navigate to Overview
    if (menu === 'agro') {
      this.router.navigate(['/agroprocessors/dashboard']);
    }
    if (menu === 'products') {
      this.router.navigate(['/products/dashboard']);
    }
    if (menu === 'nursery') {
      this.router.navigate(['/nursery/dashboard']);
    }
    if (menu === 'plant-species') {
      this.router.navigate(['/plant-species/dashboard']);
    }
    if (menu === 'asa') {
      this.router.navigate(['/asa/dashboard']);
    }
    if (menu === 'cop') {
      this.router.navigate(['/cost-of-production/dashboard']);
    }
  }

  // Close all dropdowns (used when clicking other nav items)
  closeAllDropdowns() {
    this.activeDropdown = null;
  }

  // convenience if you need single-dropdown close
  closeDropdown(menu: string) {
    if (this.activeDropdown === menu) {
      this.activeDropdown = null;
    }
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

  canViewASA(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_ASA');
  }

  /**
   * Determines the default dashboard route based on user permissions.
   * Returns the first accessible dashboard in priority order.
   */
  getDefaultDashboard(): string {
    // Priority order: Agroprocessors > Products > Nursery > Plant Species > COP > ASA
    if (this.canViewAgroprocessors()) {
      return '/agroprocessors/dashboard';
    }
    if (this.canViewProducts()) {
      return '/products/dashboard';
    }
    if (this.canViewNurseries()) {
      return '/nursery/dashboard';
    }
    if (this.canViewPlants()) {
      return '/plant-species/dashboard';
    }
    if (this.canViewCOP()) {
      return '/cost-of-production/dashboard';
    }
    if (this.canViewASA()) {
      return '/asa/dashboard';
    }
    // Fallback to agroprocessors if no permissions found (shouldn't happen if user is authenticated)
    return '/agroprocessors/dashboard';
  }

  /**
   * Navigates to the user's default dashboard based on their permissions.
   */
  navigateToDefaultDashboard(): void {
    const dashboard = this.getDefaultDashboard();
    this.router.navigate([dashboard]);
  }
}