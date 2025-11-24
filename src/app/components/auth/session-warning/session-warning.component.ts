import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { SessionWarningService } from '../../../services/session-warning.service';

@Component({
    selector: 'app-session-warning',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="session-warning-overlay" *ngIf="showWarning" (click)="onOverlayClick($event)">
            <div class="session-warning-modal" (click)="$event.stopPropagation()">
                <div class="warning-header">
                    <div class="warning-icon">
                        <i class="fas fa-clock"></i>
                    </div>
                    <h3>Session Expiring Soon</h3>
                </div>
                
                <div class="warning-body">
                    <p class="warning-message">
                        Your session will expire in <strong>{{ formattedTime }}</strong>.
                        To continue working, please extend your session.
                    </p>
                    
                    <div class="time-display">
                        <div class="time-circle">
                            <span class="time-value">{{ formattedTime }}</span>
                            <span class="time-label">remaining</span>
                        </div>
                    </div>
                    
                    <div class="warning-actions">
                        <button 
                            class="btn btn-primary" 
                            (click)="extendSession()"
                            [disabled]="isExtending"
                        >
                            <i class="fas fa-sync-alt" [class.spinning]="isExtending"></i>
                            {{ isExtending ? 'Extending...' : 'Extend Session' }}
                        </button>
                        <button 
                            class="btn btn-outline" 
                            (click)="logoutNow()"
                            [disabled]="isExtending"
                        >
                            <i class="fas fa-sign-out-alt"></i>
                            Logout Now
                        </button>
                    </div>
                    
                    <p class="warning-note">
                        <i class="fas fa-info-circle"></i>
                        If you don't extend your session, you will be automatically logged out.
                    </p>
                </div>
            </div>
        </div>
    `,
    styles: [`
        .session-warning-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.6);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            animation: fadeIn 0.3s ease-out;
        }
        
        .session-warning-modal {
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            max-width: 500px;
            width: 90%;
            animation: slideUp 0.3s ease-out;
        }
        
        .warning-header {
            background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
            color: white;
            padding: 24px;
            border-radius: 12px 12px 0 0;
            display: flex;
            align-items: center;
            gap: 16px;
        }
        
        .warning-icon {
            font-size: 32px;
            flex-shrink: 0;
        }
        
        .warning-header h3 {
            margin: 0;
            font-size: 20px;
            font-weight: 600;
        }
        
        .warning-body {
            padding: 24px;
        }
        
        .warning-message {
            color: var(--text-primary);
            font-size: 15px;
            line-height: 1.6;
            margin-bottom: 24px;
        }
        
        .warning-message strong {
            color: #f57c00;
            font-weight: 600;
        }
        
        .time-display {
            display: flex;
            justify-content: center;
            margin: 24px 0;
        }
        
        .time-circle {
            width: 120px;
            height: 120px;
            border-radius: 50%;
            background: linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%);
            border: 4px solid #ff9800;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(255, 152, 0, 0.3);
        }
        
        .time-value {
            font-size: 28px;
            font-weight: 700;
            color: #f57c00;
            line-height: 1;
        }
        
        .time-label {
            font-size: 11px;
            color: #e65100;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 4px;
        }
        
        .warning-actions {
            display: flex;
            gap: 12px;
            margin: 24px 0;
        }
        
        .btn {
            flex: 1;
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s ease;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        
        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
        
        .btn-primary {
            background: var(--primary-green);
            color: white;
        }
        
        .btn-primary:hover:not(:disabled) {
            background: var(--dark-green);
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(124, 179, 66, 0.3);
        }
        
        .btn-outline {
            background: transparent;
            color: var(--text-secondary);
            border: 2px solid var(--border-light);
        }
        
        .btn-outline:hover:not(:disabled) {
            background: var(--sidebar-gray);
            border-color: var(--text-secondary);
        }
        
        .warning-note {
            font-size: 12px;
            color: var(--text-muted);
            text-align: center;
            margin: 16px 0 0 0;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
        }
        
        .warning-note i {
            color: #ff9800;
        }
        
        .spinning {
            animation: spin 1s linear infinite;
        }
        
        @keyframes fadeIn {
            from {
                opacity: 0;
            }
            to {
                opacity: 1;
            }
        }
        
        @keyframes slideUp {
            from {
                opacity: 0;
                transform: translateY(30px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        @keyframes spin {
            from {
                transform: rotate(0deg);
            }
            to {
                transform: rotate(360deg);
            }
        }
        
        @media (max-width: 768px) {
            .session-warning-modal {
                width: 95%;
                margin: 20px;
            }
            
            .warning-header {
                padding: 20px;
            }
            
            .warning-header h3 {
                font-size: 18px;
            }
            
            .warning-body {
                padding: 20px;
            }
            
            .warning-actions {
                flex-direction: column;
            }
            
            .btn {
                width: 100%;
            }
            
            .time-circle {
                width: 100px;
                height: 100px;
            }
            
            .time-value {
                font-size: 24px;
            }
        }
    `]
})
export class SessionWarningComponent implements OnInit, OnDestroy {
    showWarning = false;
    timeRemaining = 0;
    formattedTime = '00:00';
    isExtending = false;
    
    private subscription?: Subscription;
    
    constructor(private sessionWarningService: SessionWarningService) {}
    
    ngOnInit(): void {
        this.subscription = this.sessionWarningService.warningState$.subscribe(state => {
            this.showWarning = state.showWarning;
            this.timeRemaining = state.timeRemaining;
            this.formattedTime = this.sessionWarningService.formatTimeRemaining(state.timeRemaining);
        });
    }
    
    ngOnDestroy(): void {
        if (this.subscription) {
            this.subscription.unsubscribe();
        }
    }
    
    extendSession(): void {
        this.isExtending = true;
        this.sessionWarningService.extendSession().then(success => {
            this.isExtending = false;
            if (success) {
                this.showWarning = false;
            } else {
                // If refresh failed, the warning will be updated by the service
                // Keep the modal open so user can see what happened or try again
                // The service will handle navigation if needed
            }
        }).catch(error => {
            this.isExtending = false;
            console.error('Error extending session:', error);
            // Don't close warning - let service handle it
        });
    }
    
    logoutNow(): void {
        this.sessionWarningService.logoutNow();
    }
    
    onOverlayClick(event: MouseEvent): void {
        // Prevent closing on overlay click - user must make a choice
        event.stopPropagation();
    }
}

