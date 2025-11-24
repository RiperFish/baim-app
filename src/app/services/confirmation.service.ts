import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ConfirmationConfig } from '../components/shared/confirmation-modal/confirmation-modal.component';

@Injectable({
  providedIn: 'root'
})
export class ConfirmationService {
  private confirmationSubject = new BehaviorSubject<{
    config: ConfirmationConfig;
    resolve: (result: string | boolean | null) => void;
  } | null>(null);

  public confirmation$ = this.confirmationSubject.asObservable();

  confirm(config: ConfirmationConfig): Promise<string | boolean | null> {
    return new Promise((resolve) => {
      this.confirmationSubject.next({ config, resolve });
    });
  }

  // Convenience methods for common confirmation types
  confirmDelete(itemName: string): Promise<boolean> {
    return this.confirm({
      title: 'Confirm Deletion',
      message: `Are you sure you want to delete "${itemName}"? This action cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      type: 'danger'
    }).then(result => result === true);
  }

  confirmAction(title: string, message: string, type: 'danger' | 'warning' | 'info' | 'success' = 'info'): Promise<boolean> {
    return this.confirm({
      title,
      message,
      confirmText: 'Confirm',
      cancelText: 'Cancel',
      type
    }).then(result => result === true);
  }

  promptForInput(title: string, message: string, inputLabel: string, inputPlaceholder?: string): Promise<string | null> {
    return this.confirm({
      title,
      message,
      confirmText: 'Submit',
      cancelText: 'Cancel',
      type: 'info',
      requireInput: true,
      inputLabel,
      inputPlaceholder
    }).then(result => typeof result === 'string' ? result : null);
  }

  resolve(result: string | boolean | null) {
    const current = this.confirmationSubject.value;
    if (current) {
      current.resolve(result);
      this.confirmationSubject.next(null);
    }
  }
}