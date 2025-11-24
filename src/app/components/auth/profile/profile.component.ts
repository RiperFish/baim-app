import { Component, OnInit } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';
import { User, ProfileUpdateRequest } from '../../../models/auth.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="profile-container">
      <div class="page-header">
        <div class="page-title">
          <h1>My Profile</h1>
          <p class="page-subtitle">Manage your account information</p>
        </div>
        <a routerLink="/agroprocessors/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <div class="profile-content">
        <div class="profile-card">
          <div class="profile-header">
            <div class="profile-avatar">
              <i class="fas fa-user-circle"></i>
            </div>
            <div class="profile-info">
              <h2>{{ currentUser?.firstName }} {{ currentUser?.lastName }}</h2>
              <span class="profile-role">{{ currentUser?.role?.displayName }}</span>
            </div>
          </div>

          <div class="profile-details">
            <div class="detail-section">
              <h3>Account Information</h3>
              <div class="detail-grid">
                <div class="detail-item">
                  <label>Username:</label>
                  <span>{{ currentUser?.username }}</span>
                </div>
                <div class="detail-item">
                  <label>User Type:</label>
                  <span>{{ currentUser?.role?.displayName }}</span>
                </div>
                <div class="detail-item">
                  <label>User Group:</label>
                  <span>{{ currentUser?.userGroup?.name || 'Not specified' }}</span>
                </div>
                <div class="detail-item">
                  <label>Zone:</label>
                  <span>{{ currentUser?.zone || 'Not specified' }}</span>
                </div>
                <div class="detail-item">
                  <label>Account Status:</label>
                  <span class="status-badge" [class.active]="currentUser?.isActive">
                    {{ currentUser?.isActive ? 'Active' : 'Inactive' }}
                  </span>
                </div>
                <div class="detail-item">
                  <label>Member Since:</label>
                  <span>{{ currentUser?.createdDate | date:'mediumDate' }}</span>
                </div>
              </div>
            </div>

            <div class="detail-section">
              <h3>Permissions</h3>
              <div class="permissions-list">
                <span 
                  class="permission-badge" 
                  *ngFor="let permission of currentUser?.permissions">
                  {{ permission }}
                </span>
                <span *ngIf="!currentUser?.permissions?.length" class="no-permissions">
                  No specific permissions assigned
                </span>
              </div>
            </div>
          </div>

          <div class="profile-actions">
            <button class="btn btn-primary" (click)="toggleEdit()">
              <i class="fas fa-edit"></i>
              Edit Profile
            </button>
            <button class="btn btn-secondary" (click)="changePassword()">
              <i class="fas fa-key"></i>
              Change Password
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .profile-container {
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

    .profile-content {
      max-width: 800px;
      margin: 0 auto;
    }

    .profile-card {
      background: var(--card-background);
      border-radius: 12px;
      box-shadow: var(--shadow-light);
      overflow: hidden;
    }

    .profile-header {
      background: linear-gradient(135deg, var(--primary-green) 0%, var(--dark-green) 100%);
      color: white;
      padding: 40px 30px;
      display: flex;
      align-items: center;
      gap: 25px;
    }

    .profile-avatar {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 40px;
      flex-shrink: 0;
    }

    .profile-info h2 {
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .profile-email {
      font-size: 16px;
      opacity: 0.9;
      margin-bottom: 8px;
    }

    .profile-role {
      background: rgba(255, 255, 255, 0.2);
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }

    .profile-edit-form {
      padding: 30px;
      background-color: var(--sidebar-gray);
    }

    .form-section {
      margin-bottom: 30px;
    }

    .form-section h3 {
      color: var(--text-primary);
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--primary-green);
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 20px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
    }

    .form-label {
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 8px;
      font-size: 14px;
    }

    .form-control {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid var(--border-light);
      border-radius: 6px;
      font-size: 14px;
      transition: all 0.3s ease;
      background-color: #ffffff;
    }

    .form-control:focus {
      outline: none;
      border-color: var(--primary-green);
      box-shadow: 0 0 0 3px rgba(124, 179, 66, 0.1);
    }

    .form-control.error {
      border-color: #dc3545;
    }

    .error-message {
      color: #dc3545;
      font-size: 12px;
      margin-top: 4px;
    }

    .form-actions {
      display: flex;
      gap: 15px;
      justify-content: flex-end;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid var(--border-light);
    }

    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid transparent;
      border-top: 2px solid currentColor;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin-right: 8px;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .profile-details {
      padding: 30px;
    }

    .detail-section {
      margin-bottom: 30px;
    }

    .detail-section:last-child {
      margin-bottom: 0;
    }

    .detail-section h3 {
      color: var(--text-primary);
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--primary-green);
    }

    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
    }

    .detail-item {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .detail-item label {
      font-weight: 600;
      color: var(--text-secondary);
      font-size: 14px;
    }

    .detail-item span {
      color: var(--text-primary);
      font-size: 16px;
    }

    .status-badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      background-color: #f8d7da;
      color: #721c24;
    }

    .status-badge.active {
      background-color: #d4edda;
      color: #155724;
    }

    .permissions-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .permission-badge {
      background-color: var(--primary-green);
      color: white;
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 500;
    }

    .no-permissions {
      color: var(--text-muted);
      font-style: italic;
    }

    .profile-actions {
      padding: 30px;
      background-color: var(--sidebar-gray);
      display: flex;
      gap: 15px;
      justify-content: center;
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

    @media (max-width: 768px) {
      .profile-container {
        margin-left: 0;
        padding: 15px;
        margin-top: 50px;
      }

      .page-header {
        flex-direction: column;
        gap: 20px;
        align-items: stretch;
      }

      .profile-header {
        flex-direction: column;
        text-align: center;
        gap: 20px;
        padding: 30px 20px;
      }

      .detail-grid {
        grid-template-columns: 1fr;
      }

      .profile-actions {
        flex-direction: column;
        padding: 20px;
      }

      .form-row {
        grid-template-columns: 1fr;
      }

      .profile-edit-form {
        padding: 20px;
      }
    }
  `]
})
export class ProfileComponent implements OnInit {
  profileForm: FormGroup;
  isEditing = false;
  isLoading = false;
  
  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router
  ) {
    this.profileForm = this.createForm();
  }

  ngOnInit() {
    this.loadUserProfile();
  }

  createForm(): FormGroup {
    return this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      department: ['']
    });
  }

  loadUserProfile() {
    if (this.currentUser) {
      this.profileForm.patchValue({
        firstName: this.currentUser.firstName || '',
        lastName: this.currentUser.lastName || '',
        email: this.currentUser.email || '',
        phoneNumber: this.currentUser.phoneNumber || '',
        department: this.currentUser.department || ''
      });
    }
  }

  get currentUser(): User | null {
    return this.authService.currentUser;
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
    if (!this.isEditing) {
      // Reset form when canceling edit
      this.loadUserProfile();
    }
  }

  onSubmit() {
    if (this.profileForm.valid) {
      this.isLoading = true;
      
      const updateRequest: ProfileUpdateRequest = {
        firstName: this.profileForm.value.firstName,
        lastName: this.profileForm.value.lastName,
        email: this.profileForm.value.email,
        phoneNumber: this.profileForm.value.phoneNumber,
        department: this.profileForm.value.department
      };

      this.authService.updateProfile(updateRequest).subscribe({
        next: (updatedUser) => {
          this.isLoading = false;
          this.isEditing = false;
          this.toastService.success('Profile Updated', 'Your profile has been updated successfully');
          this.loadUserProfile();
        },
        error: (error) => {
          this.isLoading = false;
          this.toastService.error('Update Failed', 'Failed to update profile. Please try again.');
        }
      });
    }
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.profileForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  changePassword() {
    this.router.navigate(['/change-password']);
  }
}