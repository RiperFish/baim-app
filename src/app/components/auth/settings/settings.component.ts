import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="settings-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Settings</h1>
          <p class="page-subtitle">Manage your application preferences</p>
        </div>
        <a routerLink="/agroprocessors/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <div class="settings-content">
        <div class="settings-grid">
          <!-- Account Settings -->
          <div class="settings-card">
            <div class="card-header">
              <h3><i class="fas fa-user-cog"></i> Account Settings</h3>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Change Password</h4>
                  <p>Update your account password for security</p>
                </div>
                <button class="btn btn-primary" (click)="changePassword()">
                  <i class="fas fa-key"></i>
                  Change
                </button>
              </div>
              
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Update Profile</h4>
                  <p>Edit your personal information</p>
                </div>
                <button class="btn btn-primary" (click)="editProfile()">
                  <i class="fas fa-edit"></i>
                  Edit
                </button>
              </div>
            </div>
          </div>

          <!-- Application Preferences -->
          <div class="settings-card">
            <div class="card-header">
              <h3><i class="fas fa-sliders-h"></i> Application Preferences</h3>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Language</h4>
                  <p>Choose your preferred language</p>
                </div>
                <select class="form-control" [(ngModel)]="selectedLanguage" (change)="updateLanguage()">
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                </select>
              </div>
              
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Theme</h4>
                  <p>Choose your preferred theme</p>
                </div>
                <select class="form-control" [(ngModel)]="selectedTheme" (change)="updateTheme()">
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="auto">Auto</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Notification Settings -->
          <div class="settings-card">
            <div class="card-header">
              <h3><i class="fas fa-bell"></i> Notifications</h3>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Email Notifications</h4>
                  <p>Receive notifications via email</p>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" [(ngModel)]="emailNotifications" (change)="updateNotificationSettings()">
                  <span class="toggle-slider"></span>
                </label>
              </div>
              
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Browser Notifications</h4>
                  <p>Show notifications in your browser</p>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" [(ngModel)]="browserNotifications" (change)="updateNotificationSettings()">
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>

          <!-- Security Settings -->
          <div class="settings-card">
            <div class="card-header">
              <h3><i class="fas fa-shield-alt"></i> Security</h3>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Two-Factor Authentication</h4>
                  <p>Add an extra layer of security</p>
                </div>
                <button class="btn btn-outline" (click)="setup2FA()">
                  <i class="fas fa-mobile-alt"></i>
                  Setup
                </button>
              </div>
              
              <div class="setting-item">
                <div class="setting-info">
                  <h4>Session Timeout</h4>
                  <p>Automatically sign out after inactivity</p>
                </div>
                <select class="form-control" [(ngModel)]="sessionTimeout" (change)="updateSessionTimeout()">
                  <option value="30">30 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="120">2 hours</option>
                  <option value="480">8 hours</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-container {
      margin-left: 250px;
      margin-top: 60px;
      padding: 30px;
      background-color: #f5f5f5;
      min-height: calc(100vh - 60px);
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 30px;
    }

    .page-title h1 {
      color: var(--text-primary);
      font-size: 28px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .page-subtitle {
      color: var(--text-secondary);
      font-size: 14px;
      margin: 0;
    }

    .settings-content {
      max-width: 1000px;
      margin: 0 auto;
    }

    .settings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 25px;
    }

    .settings-card {
      background: var(--card-background);
      border-radius: 8px;
      box-shadow: var(--shadow-light);
      overflow: hidden;
    }

    .card-header {
      background: var(--primary-green);
      color: white;
      padding: 20px;
    }

    .card-header h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
    }

    .card-header i {
      margin-right: 8px;
    }

    .card-content {
      padding: 25px;
    }

    .setting-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 0;
      border-bottom: 1px solid var(--border-light);
    }

    .setting-item:last-child {
      border-bottom: none;
    }

    .setting-info {
      flex: 1;
    }

    .setting-info h4 {
      color: var(--text-primary);
      font-size: 16px;
      margin-bottom: 4px;
    }

    .setting-info p {
      color: var(--text-secondary);
      font-size: 14px;
      margin: 0;
    }

    .form-control {
      width: 150px;
      padding: 8px 12px;
      border: 2px solid var(--border-light);
      border-radius: 6px;
      font-size: 14px;
    }

    .form-control:focus {
      outline: none;
      border-color: var(--primary-green);
    }

    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 50px;
      height: 24px;
    }

    .toggle-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .toggle-slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: #ccc;
      transition: 0.3s;
      border-radius: 24px;
    }

    .toggle-slider:before {
      position: absolute;
      content: "";
      height: 18px;
      width: 18px;
      left: 3px;
      bottom: 3px;
      background-color: white;
      transition: 0.3s;
      border-radius: 50%;
    }

    input:checked + .toggle-slider {
      background-color: var(--primary-green);
    }

    input:checked + .toggle-slider:before {
      transform: translateX(26px);
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 20px;
      border: none;
      border-radius: 6px;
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
      transform: translateY(-1px);
    }

    .btn-secondary {
      background-color: #6c757d;
      color: white;
    }

    .btn-secondary:hover {
      background-color: #545b62;
    }

    .btn-outline {
      background-color: transparent;
      color: var(--primary-green);
      border: 2px solid var(--primary-green);
    }

    .btn-outline:hover {
      background-color: var(--primary-green);
      color: white;
    }

    @media (max-width: 768px) {
      .settings-container {
        margin-left: 0;
        padding: 15px;
        margin-top: 50px;
      }

      .page-header {
        flex-direction: column;
        gap: 20px;
        align-items: stretch;
      }

      .settings-grid {
        grid-template-columns: 1fr;
      }

      .setting-item {
        flex-direction: column;
        gap: 15px;
        align-items: stretch;
      }

      .form-control {
        width: 100%;
      }
    }
  `]
})
export class SettingsComponent implements OnInit {
  selectedLanguage = 'en';
  selectedTheme = 'light';
  emailNotifications = true;
  browserNotifications = false;
  sessionTimeout = '60';

  constructor(
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadSettings();
  }

  get currentUser() {
    return this.authService.currentUser;
  }

  loadSettings() {
    // Load user preferences from localStorage or backend
    this.selectedLanguage = localStorage.getItem('app_language') || 'en';
    this.selectedTheme = localStorage.getItem('app_theme') || 'light';
    this.emailNotifications = localStorage.getItem('email_notifications') !== 'false';
    this.browserNotifications = localStorage.getItem('browser_notifications') === 'true';
    this.sessionTimeout = localStorage.getItem('session_timeout') || '60';
  }

  updateLanguage() {
    localStorage.setItem('app_language', this.selectedLanguage);
    this.toastService.success('Language Updated', 'Language preference has been saved');
  }

  updateTheme() {
    localStorage.setItem('app_theme', this.selectedTheme);
    this.toastService.success('Theme Updated', 'Theme preference has been saved');
  }

  updateNotificationSettings() {
    localStorage.setItem('email_notifications', this.emailNotifications.toString());
    localStorage.setItem('browser_notifications', this.browserNotifications.toString());
    this.toastService.success('Notifications Updated', 'Notification preferences have been saved');
  }

  updateSessionTimeout() {
    localStorage.setItem('session_timeout', this.sessionTimeout);
    this.toastService.success('Session Timeout Updated', 'Session timeout preference has been saved');
  }

  editProfile() {
    this.router.navigate(['/profile']);
  }

  changePassword() {
    const currentPassword = prompt('Enter current password:');
    const newPassword = prompt('Enter new password:');
    const confirmPassword = prompt('Confirm new password:');
    
    if (currentPassword && newPassword && confirmPassword) {
      if (newPassword === confirmPassword) {
        // In a real app, this would call the backend
        this.toastService.success('Password Changed', 'Your password has been updated successfully');
      } else {
        this.toastService.error('Password Mismatch', 'New passwords do not match');
      }
    }
  }

  setup2FA() {
    this.toastService.info('Two-Factor Authentication', '2FA setup functionality will be implemented');
  }
}