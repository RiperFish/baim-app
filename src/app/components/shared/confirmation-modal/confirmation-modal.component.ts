import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';

export interface ConfirmationConfig {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info' | 'success';
  requireInput?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
}

@Component({
  selector: 'app-confirmation-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="modal-overlay" *ngIf="isVisible" (click)="onCancel()">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <div class="modal-header" [class]="'header-' + (config.type || 'info')">
          <div class="modal-title">
            <i class="fas" 
               [class.fa-exclamation-triangle]="config.type === 'warning' || config.type === 'danger'"
               [class.fa-info-circle]="config.type === 'info'"
               [class.fa-check-circle]="config.type === 'success'"></i>
            <h3>{{ config.title }}</h3>
          </div>
          <button class="close-btn" (click)="onCancel()">
            <i class="fas fa-times"></i>
          </button>
        </div>
        
        <div class="modal-body">
          <p class="modal-message">{{ config.message }}</p>
          
          <form [formGroup]="inputForm" *ngIf="config.requireInput">
            <div class="form-group">
              <label *ngIf="config.inputLabel">{{ config.inputLabel }}</label>
              <textarea 
                class="form-control"
                formControlName="inputValue"
                [placeholder]="config.inputPlaceholder || 'Enter your input...'"
                rows="3"></textarea>
            </div>
          </form>
        </div>
        
        <div class="modal-footer">
          <button class="btn btn-secondary" (click)="onCancel()">
            {{ config.cancelText || 'Cancel' }}
          </button>
          <button 
            class="btn"
            [class]="'btn-' + (config.type || 'primary')"
            (click)="onConfirm()"
            [disabled]="config.requireInput && !inputForm.get('inputValue')?.value?.trim()">
            {{ config.confirmText || 'Confirm' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      animation: fadeIn 0.2s ease-out;
    }

    .modal-content {
      background: white;
      border-radius: 12px;
      width: 90%;
      max-width: 500px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
      animation: slideIn 0.3s ease-out;
      overflow: hidden;
    }

    .modal-header {
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: white;
    }

    .header-danger {
      background: linear-gradient(135deg, #dc3545 0%, #c82333 100%);
    }

    .header-warning {
      background: linear-gradient(135deg, #fd7e14 0%, #e55a00 100%);
    }

    .header-info {
      background: linear-gradient(135deg, #0dcaf0 0%, #0aa2c0 100%);
    }

    .header-success {
      background: linear-gradient(135deg, #198754 0%, #146c43 100%);
    }

    .modal-title {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .modal-title h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
    }

    .modal-title i {
      font-size: 20px;
    }

    .close-btn {
      background: none;
      border: none;
      color: white;
      font-size: 18px;
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
      transition: background-color 0.2s ease;
    }

    .close-btn:hover {
      background-color: rgba(255, 255, 255, 0.2);
    }

    .modal-body {
      padding: 24px;
    }

    .modal-message {
      color: #333333;
      font-size: 16px;
      line-height: 1.5;
      margin: 0 0 20px 0;
    }

    .form-group {
      margin-bottom: 0;
    }

    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
      color: #333333;
      font-size: 14px;
    }

    .form-control {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid #e0e0e0;
      border-radius: 6px;
      font-size: 14px;
      transition: border-color 0.3s ease;
      background-color: #ffffff;
      color: #333333;
      font-family: inherit;
    }

    .form-control:focus {
      outline: none;
      border-color: #7cb342;
      box-shadow: 0 0 0 3px rgba(124, 179, 66, 0.1);
    }

    .modal-footer {
      padding: 20px 24px;
      background-color: #f8f9fa;
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      border-top: 1px solid #e0e0e0;
    }

    .btn {
      padding: 10px 20px;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
      color: white;
    }

    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .btn-secondary {
      background-color: #6c757d;
    }

    .btn-secondary:hover:not(:disabled) {
      background-color: #545b62;
      transform: translateY(-1px);
    }

    .btn-primary {
      background-color: #7cb342;
    }

    .btn-primary:hover:not(:disabled) {
      background-color: #689f38;
      transform: translateY(-1px);
    }

    .btn-danger {
      background-color: #dc3545;
    }

    .btn-danger:hover:not(:disabled) {
      background-color: #c82333;
      transform: translateY(-1px);
    }

    .btn-warning {
      background-color: #fd7e14;
    }

    .btn-warning:hover:not(:disabled) {
      background-color: #e55a00;
      transform: translateY(-1px);
    }

    .btn-info {
      background-color: #0dcaf0;
    }

    .btn-info:hover:not(:disabled) {
      background-color: #0aa2c0;
      transform: translateY(-1px);
    }

    .btn-success {
      background-color: #198754;
    }

    .btn-success:hover:not(:disabled) {
      background-color: #146c43;
      transform: translateY(-1px);
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: scale(0.9) translateY(-20px);
      }
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }

    @media (max-width: 768px) {
      .modal-content {
        width: 95%;
        margin: 20px;
      }

      .modal-header {
        padding: 16px 20px;
      }

      .modal-title h3 {
        font-size: 16px;
      }

      .modal-title i {
        font-size: 18px;
      }

      .modal-body {
        padding: 20px;
      }

      .modal-message {
        font-size: 14px;
      }

      .modal-footer {
        padding: 16px 20px;
        flex-direction: column;
      }

      .btn {
        width: 100%;
        padding: 12px;
      }
    }
  `]
})
export class ConfirmationModalComponent {
  @Input() isVisible = false;
  @Input() config: ConfirmationConfig = {
    title: 'Confirm Action',
    message: 'Are you sure you want to proceed?'
  };
  @Output() confirmed = new EventEmitter<string | null>();
  @Output() cancelled = new EventEmitter<void>();

  inputForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.inputForm = this.fb.group({
      inputValue: ['']
    });
  }

  onConfirm() {
    const inputValue = this.config.requireInput ? 
      this.inputForm.get('inputValue')?.value?.trim() || null : null;
    this.confirmed.emit(inputValue);
    this.reset();
  }

  onCancel() {
    this.cancelled.emit();
    this.reset();
  }

  private reset() {
    this.isVisible = false;
    this.inputForm.reset();
  }
}