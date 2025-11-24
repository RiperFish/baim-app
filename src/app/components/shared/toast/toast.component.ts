import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ToastService, Toast } from '../../../services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container">
      <div 
        *ngFor="let toast of toasts" 
        class="toast"
        [class]="'toast-' + toast.type">
        <div class="toast-icon">
          <i class="fas" 
             [class.fa-check-circle]="toast.type === 'success'"
             [class.fa-exclamation-circle]="toast.type === 'warning'"
             [class.fa-times-circle]="toast.type === 'error'"
             [class.fa-info-circle]="toast.type === 'info'"></i>
        </div>
        <div class="toast-content">
          <div class="toast-title">{{ toast.title }}</div>
          <div class="toast-message">{{ toast.message }}</div>
        </div>
        <button class="toast-close" (click)="removeToast(toast.uuid)">
          <i class="fas fa-times"></i>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      top: 80px;
      right: 20px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 400px;
    }

    .toast {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 16px;
      background: white;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      color: #333333;
      font-weight: 500;
      animation: slideIn 0.3s ease-out;
      border-left: 4px solid #ccc;
      min-width: 300px;
    }

    .toast-success {
      background: white;
      border-left-color: #4caf50;
    }

    .toast-success .toast-icon {
      color: #4caf50;
    }

    .toast-error {
      background: white;
      border-left-color: #f44336;
    }

    .toast-error .toast-icon {
      color: #f44336;
    }

    .toast-warning {
      background: white;
      border-left-color: #ff9800;
    }

    .toast-warning .toast-icon {
      color: #ff9800;
    }

    .toast-info {
      background: white;
      border-left-color: #2196f3;
    }

    .toast-info .toast-icon {
      color: #2196f3;
    }

    .toast-icon {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-top: 2px;
      font-size: 16px;
    }

    .toast-content {
      flex: 1;
      min-width: 0;
    }

    .toast-title {
      font-weight: 600;
      color: #333333;
      margin-bottom: 4px;
      font-size: 14px;
    }

    .toast-message {
      color: #666666;
      font-size: 13px;
      line-height: 1.4;
      word-wrap: break-word;
    }

    .toast-close {
      flex-shrink: 0;
      background: none;
      border: none;
      color: #999999;
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
      transition: all 0.2s ease;
    }

    .toast-close:hover {
      background-color: rgba(0, 0, 0, 0.1);
      color: #333333;
    }

    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @media (max-width: 768px) {
      .toast-container {
        top: 60px;
        right: 10px;
        left: 10px;
        max-width: none;
      }

      .toast {
        padding: 12px;
      }

      .toast-title {
        font-size: 13px;
      }

      .toast-message {
        font-size: 12px;
      }
    }
  `]
})
export class ToastComponent implements OnInit, OnDestroy {
  toasts: Toast[] = [];
  private subscription: Subscription = new Subscription();

  constructor(private toastService: ToastService) {}

  ngOnInit() {
    this.subscription = this.toastService.toasts$.subscribe(toasts => {
      this.toasts = toasts;
    });
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  removeToast(uuid: string) {
    this.toastService.remove(uuid);
  }
}