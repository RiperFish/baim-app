import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="help-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Help & Support</h1>
          <p class="page-subtitle">Get assistance with the Agriculture Management System</p>
        </div>
        <a routerLink="/agroprocessors/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <div class="help-content">
        <div class="help-grid">
          <!-- Quick Help -->
          <div class="help-card">
            <div class="card-header">
              <h3><i class="fas fa-question-circle"></i> Quick Help</h3>
            </div>
            <div class="card-content">
              <div class="help-item">
                <h4>Getting Started</h4>
                <p>Learn how to navigate and use the system</p>
                <a href="#" class="help-link">View Guide <i class="fas fa-external-link-alt"></i></a>
              </div>
              
              <div class="help-item">
                <h4>User Manual</h4>
                <p>Complete documentation for all features</p>
                <a href="#" class="help-link">Download PDF <i class="fas fa-download"></i></a>
              </div>
              
              <div class="help-item">
                <h4>Video Tutorials</h4>
                <p>Step-by-step video guides</p>
                <a href="#" class="help-link">Watch Videos <i class="fas fa-play"></i></a>
              </div>
            </div>
          </div>

          <!-- Contact Support -->
          <div class="help-card">
            <div class="card-header">
              <h3><i class="fas fa-headset"></i> Contact Support</h3>
            </div>
            <div class="card-content">
              <div class="contact-item">
                <div class="contact-icon">
                  <i class="fas fa-phone"></i>
                </div>
                <div class="contact-info">
                  <h4>Phone Support</h4>
                  <p>Call us for immediate assistance</p>
                  <a href="tel:+501-822-2241" class="contact-link">+501-822-2241</a>
                </div>
              </div>
              
              <div class="contact-item">
                <div class="contact-icon">
                  <i class="fas fa-envelope"></i>
                </div>
                <div class="contact-info">
                  <h4>Email Support</h4>
                  <p>Send us your questions or issues</p>
                  <a href="mailto:support&#64;agriculture.gov.bz" class="contact-link">support&#64;agriculture.gov.bz</a>
                </div>
              </div>
              
              <div class="contact-item">
                <div class="contact-icon">
                  <i class="fas fa-clock"></i>
                </div>
                <div class="contact-info">
                  <h4>Support Hours</h4>
                  <p>Monday - Friday: 8:00 AM - 5:00 PM</p>
                  <p>Saturday: 8:00 AM - 12:00 PM</p>
                </div>
              </div>
            </div>
          </div>

          <!-- System Information -->
          <div class="help-card">
            <div class="card-header">
              <h3><i class="fas fa-info-circle"></i> System Information</h3>
            </div>
            <div class="card-content">
              <div class="info-grid">
                <div class="info-item">
                  <label>Application Version:</label>
                  <span>1.0.0</span>
                </div>
                <div class="info-item">
                  <label>Last Updated:</label>
                  <span>{{ currentDate | date:'mediumDate' }}</span>
                </div>
                <div class="info-item">
                  <label>Browser:</label>
                  <span>{{ browserInfo }}</span>
                </div>
                <div class="info-item">
                  <label>User Agent:</label>
                  <span class="user-agent">{{ userAgent }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .help-container {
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

    .help-content {
      max-width: 1200px;
      margin: 0 auto;
    }

    .help-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
      gap: 25px;
    }

    .help-card {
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

    .help-item, .contact-item {
      padding: 20px 0;
      border-bottom: 1px solid var(--border-light);
    }

    .help-item:last-child, .contact-item:last-child {
      border-bottom: none;
    }

    .help-item h4, .contact-info h4 {
      color: var(--text-primary);
      font-size: 16px;
      margin-bottom: 8px;
    }

    .help-item p, .contact-info p {
      color: var(--text-secondary);
      font-size: 14px;
      margin-bottom: 12px;
    }

    .help-link, .contact-link {
      color: var(--primary-green);
      text-decoration: none;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .help-link:hover, .contact-link:hover {
      text-decoration: underline;
    }

    .contact-item {
      display: flex;
      align-items: flex-start;
      gap: 20px;
    }

    .contact-icon {
      width: 50px;
      height: 50px;
      border-radius: 10px;
      background: var(--primary-green);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 20px;
      flex-shrink: 0;
    }

    .contact-info {
      flex: 1;
    }

    .info-grid {
      display: flex;
      flex-direction: column;
      gap: 15px;
    }

    .info-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 0;
      border-bottom: 1px solid var(--border-light);
    }

    .info-item:last-child {
      border-bottom: none;
    }

    .info-item label {
      font-weight: 600;
      color: var(--text-secondary);
    }

    .info-item span {
      color: var(--text-primary);
      text-align: right;
    }

    .user-agent {
      font-family: monospace;
      font-size: 12px;
      max-width: 200px;
      word-break: break-all;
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

    .btn-secondary {
      background-color: #6c757d;
      color: white;
    }

    .btn-secondary:hover {
      background-color: #545b62;
    }

    @media (max-width: 768px) {
      .help-container {
        margin-left: 0;
        padding: 15px;
        margin-top: 50px;
      }

      .page-header {
        flex-direction: column;
        gap: 20px;
        align-items: stretch;
      }

      .help-grid {
        grid-template-columns: 1fr;
      }

      .contact-item {
        flex-direction: column;
        text-align: center;
        gap: 15px;
      }

      .info-item {
        flex-direction: column;
        gap: 8px;
        align-items: stretch;
      }

      .info-item span {
        text-align: left;
      }

      .user-agent {
        max-width: none;
      }
    }
  `]
})
export class HelpComponent {
  currentDate = new Date();
  
  get browserInfo(): string {
    const userAgent = navigator.userAgent;
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    return 'Unknown';
  }
  
  get userAgent(): string {
    return navigator.userAgent;
  }
}