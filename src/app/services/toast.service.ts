import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
  uuid: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private toastsSubject = new BehaviorSubject<Toast[]>([]);
  public toasts$ = this.toastsSubject.asObservable();

  private toasts: Toast[] = [];

  show(type: Toast['type'], title: string, message: string, duration: number = 5000) {
    const toast: Toast = {
      uuid: Date.now().toString(),
      type,
      title,
      message,
      duration,
      timestamp: new Date()
    };

    this.toasts.push(toast);
    this.toastsSubject.next([...this.toasts]);

    // Auto-remove toast after duration
    if (duration > 0) {
      setTimeout(() => {
        this.remove(toast.uuid);
      }, duration);
    }
  }

  success(title: string, message: string, duration?: number) {
    this.show('success', title, message, duration);
  }

  error(title: string, message: string, duration?: number) {
    this.show('error', title, message, duration);
  }

  warning(title: string, message: string, duration?: number) {
    this.show('warning', title, message, duration);
  }

  info(title: string, message: string, duration?: number) {
    this.show('info', title, message, duration);
  }

  remove(uuid: string) {
    this.toasts = this.toasts.filter(toast => toast.uuid !== uuid);
    this.toastsSubject.next([...this.toasts]);
  }

  clear() {
    this.toasts = [];
    this.toastsSubject.next([]);
  }
}