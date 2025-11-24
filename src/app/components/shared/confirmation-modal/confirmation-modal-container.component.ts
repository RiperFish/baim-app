import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ConfirmationService } from '../../../services/confirmation.service';
import { ConfirmationModalComponent, ConfirmationConfig } from './confirmation-modal.component';

@Component({
  selector: 'app-confirmation-modal-container',
  standalone: true,
  imports: [CommonModule, ConfirmationModalComponent],
  template: `
    <app-confirmation-modal
      [isVisible]="isVisible"
      [config]="config"
      (confirmed)="onConfirmed($event)"
      (cancelled)="onCancelled()">
    </app-confirmation-modal>
  `
})
export class ConfirmationModalContainerComponent implements OnInit, OnDestroy {
  isVisible = false;
  config: ConfirmationConfig = {
    title: '',
    message: ''
  };

  private subscription: Subscription = new Subscription();
  private currentResolve: ((result: string | boolean | null) => void) | null = null;

  constructor(private confirmationService: ConfirmationService) {}

  ngOnInit() {
    this.subscription = this.confirmationService.confirmation$.subscribe(confirmation => {
      if (confirmation) {
        this.config = confirmation.config;
        this.currentResolve = confirmation.resolve;
        this.isVisible = true;
      } else {
        this.isVisible = false;
        this.currentResolve = null;
      }
    });
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  onConfirmed(inputValue: string | null) {
    if (this.currentResolve) {
      if (this.config.requireInput) {
        this.currentResolve(inputValue);
      } else {
        this.currentResolve(true);
      }
    }
    this.isVisible = false;
  }

  onCancelled() {
    if (this.currentResolve) {
      this.currentResolve(this.config.requireInput ? null : false);
    }
    this.isVisible = false;
  }
}