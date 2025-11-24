import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="unauthorized-container">
      <div class="unauthorized-card">
        <div class="error-icon">
          <i class="fas fa-shield-alt"></i>
        </div>
        
        <div class="error-content">
          <h1>Access Denied</h1>
          <p class="error-message">
            You don't have permission to access this page or resource.
          </p>
          
          <div class="user-info" *ngIf="currentUser">
            <p><strong>Current User:</strong> {{ currentUser.fullName }}</p>
            <p><strong>Role:</strong> {{ currentUser.role?.displayName }}</p>
            <p><strong>Department:</strong> {{ currentUser.department || 'Not specified' }}</p>
          </div>
          
          <div class="action-buttons">
            <button class="btn btn-primary" (click)="goBack()">
              <i class="fas fa-arrow-left"></i>
              Go Back
            </button>
            <a routerLink="/agroprocessors/dashboard" class="btn btn-secondary">
              <i class="fas fa-home"></i>
              Dashboard
            </a>
            <button class="btn btn-outline" (click)="logout()">
              <i class="fas fa-sign-out-alt"></i>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .unauthorized-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
      padding: 20px;
    }

    .unauthorized-card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1);
      padding: 40px;
      text-align: center;
      max-width: 500px;
      width: 100%;
      animation: slideIn 0.6s ease-out;
    }

    .error-icon {
      margin-bottom: 30px;
    }

    .error-icon i {
      font-size: 80px;
      color: #dc3545;
    }

    .error-content h1 {
      color: var(--text-primary);
      font-size: 32px;
      font-weight: 700;
      margin-bottom: 16px;
    }

    .error-message {
      color: var(--text-secondary);
      font-size: 18px;
      line-height: 1.6;
      margin-bottom: 30px;
    }

    .user-info {
      background: var(--sidebar-gray);
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 30px;
      text-align: left;
    }

    .user-info p {
      margin-bottom: 8px;
      color: var(--text-primary);
      font-size: 14px;
    }

    .user-info p:last-child {
      margin-bottom: 0;
    }

    .action-buttons {
      display: flex;
      gap: 15px;
      justify-content: center;
      flex-wrap: wrap;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 12px 24px;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      text-decoration: none;
    }

    .btn-primary {
      background-color: var(--primary-green);
      color: white;
    }

    .btn-primary:hover {
      background-color: var(--dark-green);
      transform: translateY(-2px);
    }

    .btn-secondary {
      background-color: #6c757d;
      color: white;
    }

    .btn-secondary:hover {
      background-color: #545b62;
      transform: translateY(-2px);
    }

    .btn-outline {
      background-color: transparent;
      color: var(--text-secondary);
      border: 2px solid var(--border-light);
    }

    .btn-outline:hover {
      background-color: var(--sidebar-gray);
      border-color: var(--text-secondary);
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @media (max-width: 768px) {
      .unauthorized-card {
        padding: 30px 20px;
      }

      .error-icon i {
        font-size: 60px;
      }

      .error-content h1 {
        font-size: 28px;
      }

      .error-message {
        font-size: 16px;
      }

      .action-buttons {
        flex-direction: column;
      }

      .btn {
        width: 100%;
        justify-content: center;
      }
    }
  `]
})
export class UnauthorizedComponent {
  constructor(private authService: AuthService) {}

  get currentUser() {
    return this.authService.currentUser;
  }

  goBack() {
    window.history.back();
  }

  logout() {
    this.authService.logout().subscribe(() => {
      window.location.href = '/login';
    });
  }
}