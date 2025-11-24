import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <footer class="footer">
      <div class="footer-content">
        <p>&copy; {{ currentYear }} Government of Belize. All rights reserved.</p>
      </div>
    </footer>
  `,
  styles: [`
    .footer {
      background: #2c3e50;
      color: white;
      margin-top: 40px;
      margin-left: 260px;
      border-top: 1px solid var(--border-light);
    }

    .footer-content {
      padding: 20px 30px;
      text-align: center;
    }

    .footer-content p {
      color: #bdc3c7;
      font-size: 14px;
      margin: 0;
    }

    @media (max-width: 768px) {
      .footer {
        margin-left: 0;
      }

      .footer-content {
        padding: 15px 20px;
      }

      .footer-content p {
        font-size: 12px;
      }
    }
  `]
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
}