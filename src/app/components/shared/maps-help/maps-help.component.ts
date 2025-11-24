import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-maps-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="help-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Maps Help</h1>
          <p class="page-subtitle">Complete guide to using the Agricultural Locations Map</p>
        </div>
        <a routerLink="/maps-launcher" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Maps Launcher
        </a>
      </div>

      <div class="help-content">
        <div class="intro-section">
          <h2>Agricultural Locations Map</h2>
          <p class="intro-text">
            The Agricultural Locations Map provides a comprehensive interface to visualize, search, and explore
            all registered agricultural locations across Belize. Use the interactive map with advanced filtering
            and search capabilities to find and analyze nurseries, agroprocessors, and production sites.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-question-circle"></i>
            <div>
              <strong>New to mapping?</strong>
              <span>
                Start with Location Viewer to see all locations on an interactive map. This tool displays nurseries,
                agroprocessors, and production sites across Belize with advanced filtering, search capabilities, and
                detailed information panels for each location.
              </span>
            </div>
          </div>
          <div class="help-item">
            <i class="fas fa-search"></i>
            <div>
              <strong>Looking for specific locations?</strong>
              <span>
                Use Location Viewer for detailed search and browsing capabilities. This tool provides advanced
                filtering, search by name or district, and detailed information panels for each location with
                direct links to full records.
              </span>
            </div>
          </div>
          <div class="help-item">
            <i class="fas fa-info-circle"></i>
            <div>
              <strong>Interactive Maps</strong>
              <span>
                All map tools feature interactive Google Maps integration, allowing you to zoom, pan, and explore
                locations in detail. Markers indicate specific sites on the map.
              </span>
            </div>
          </div>
          <div class="help-item">
            <i class="fas fa-filter"></i>
            <div>
              <strong>Filtering & Search</strong>
              <span>
                Utilize robust filtering options to narrow down locations by type (nurseries, agroprocessors,
                production sites), district, or search by name. This helps you focus on relevant data quickly.
              </span>
            </div>
          </div>
          <div class="help-item">
            <i class="fas fa-database"></i>
            <div>
              <strong>Data Integration</strong>
              <span>
                The maps integrate data from various modules, providing a unified view of agricultural activities.
                Location data from nurseries, agroprocessors, and cost of production records are all accessible.
              </span>
            </div>
          </div>
        </div>

        <div class="quick-start-section">
          <h3>Quick Start Guide</h3>
          <div class="steps-container">
            <div class="step-item">
              <div class="step-number">1</div>
              <div class="step-content">
                <h4>Open Location Viewer</h4>
                <p>Access the Location Viewer to see all agricultural locations on an interactive map with comprehensive filtering and search capabilities.</p>
              </div>
            </div>
            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Use Filters and Search</h4>
                <p>Filter locations by type, district, or use the search bar to find specific locations by name or address.</p>
              </div>
            </div>
            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Explore Location Details</h4>
                <p>Click on any location marker or card to view detailed information, including type-specific metadata and direct links to full records.</p>
              </div>
            </div>
          </div>
        </div>

        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What are the different types of locations shown on the map?</h4>
              <p>
                The map displays Nurseries (plant and seedling suppliers), Agroprocessors (agricultural processing companies),
                and Cost of Production Sites (farms or areas where production costs are tracked).
              </p>
            </div>
            <div class="faq-item">
              <h4>How accurate are the GPS coordinates?</h4>
              <p>
                The accuracy depends on the data provided during registration. For best results, GPS coordinates
                should be collected using a high-precision GPS device or verified using satellite imagery.
              </p>
            </div>
            <div class="faq-item">
              <h4>How do I filter locations by type?</h4>
              <p>
                Use the filter checkboxes in Location Viewer to show or hide specific types of locations
                (Nurseries, Agroprocessors, Production Sites). You can also filter by district using the dropdown
                or search by name using the search bar.
              </p>
            </div>
            <div class="faq-item">
              <h4>Why can't I see all locations on the map?</h4>
              <p>
                Ensure that all filter checkboxes (Nurseries, Agroprocessors, Production Sites) are selected in the
                Location Viewer to display all available locations. Also check that your search term or district filter
                isn't excluding locations.
              </p>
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

    .intro-section {
      background: var(--card-background);
      border-radius: 16px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      margin-bottom: 40px;
      padding: 40px;
      text-align: center;
      border: 1px solid var(--border-light);
    }

    .intro-section h2 {
      color: var(--text-primary);
      font-size: 32px;
      font-weight: 700;
      margin-bottom: 20px;
      letter-spacing: -0.5px;
    }

    .intro-text {
      color: var(--text-secondary);
      font-size: 18px;
      line-height: 1.6;
      max-width: 800px;
      margin: 0 auto;
    }

    .help-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
      gap: 25px;
      margin-bottom: 50px;
    }

    .help-item {
      display: flex;
      align-items: flex-start;
      gap: 20px;
      padding: 30px;
      background: var(--card-background);
      border-radius: 16px;
      border: 2px solid transparent;
      transition: all 0.3s ease;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    }

    .help-item:hover {
      background: linear-gradient(135deg, #f0f8f0 0%, #e8f5e8 100%);
      border-color: var(--primary-green);
      transform: translateY(-4px);
      box-shadow: 0 12px 32px rgba(124, 179, 66, 0.15);
    }

    .help-item i {
      color: var(--primary-green);
      font-size: 24px;
      margin-top: 4px;
      flex-shrink: 0;
      transition: all 0.3s ease;
    }

    .help-item:hover i {
      color: var(--dark-green);
      transform: scale(1.1);
    }

    .help-item strong {
      color: var(--text-primary);
      font-size: 18px;
      display: block;
      margin-bottom: 12px;
      font-weight: 600;
      transition: color 0.3s ease;
    }

    .help-item:hover strong {
      color: var(--primary-green);
    }

    .help-item span {
      color: var(--text-secondary);
      font-size: 15px;
      line-height: 1.6;
    }

    /* Quick Start Guide */
    .quick-start-section {
      background: var(--card-background);
      border-radius: 16px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      margin-bottom: 40px;
      padding: 40px;
      border: 1px solid var(--border-light);
    }

    .quick-start-section h3 {
      color: var(--text-primary);
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 30px;
      text-align: center;
    }

    .steps-container {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 25px;
    }

    .step-item {
      display: flex;
      align-items: flex-start;
      gap: 20px;
      padding: 25px;
      background: var(--sidebar-gray);
      border-radius: 12px;
      border-left: 4px solid var(--primary-green);
      transition: all 0.3s ease;
    }

    .step-item:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    }

    .step-number {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--primary-green);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .step-content h4 {
      color: var(--text-primary);
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .step-content p {
      color: var(--text-secondary);
      font-size: 14px;
      line-height: 1.5;
      margin: 0;
    }

    /* FAQ Section */
    .faq-section {
      background: var(--card-background);
      border-radius: 16px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      padding: 40px;
      border: 1px solid var(--border-light);
    }

    .faq-section h3 {
      color: var(--text-primary);
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 30px;
      text-align: center;
    }

    .faq-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 25px;
    }

    .faq-item {
      padding: 25px;
      background: var(--sidebar-gray);
      border-radius: 12px;
      border-left: 4px solid #2196f3;
      transition: all 0.3s ease;
    }

    .faq-item:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
      border-left-color: var(--primary-green);
    }

    .faq-item h4 {
      color: var(--text-primary);
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 12px;
    }

    .faq-item p {
      color: var(--text-secondary);
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }

    .faq-item strong {
      color: var(--primary-green);
      font-weight: 600;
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

    .btn-secondary {
      background-color: #6c757d;
      color: white;
      box-shadow: 0 4px 12px rgba(108, 117, 125, 0.3);
    }

    .btn-secondary:hover {
      background-color: #545b62;
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(108, 117, 125, 0.4);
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

      .page-title h1 {
        font-size: 24px;
      }

      .intro-section {
        padding: 30px 20px;
      }

      .intro-section h2 {
        font-size: 28px;
      }

      .intro-text {
        font-size: 16px;
      }

      .help-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }

      .help-item {
        padding: 25px 20px;
        gap: 15px;
      }

      .help-item i {
        font-size: 20px;
      }

      .help-item strong {
        font-size: 16px;
      }

      .help-item span {
        font-size: 14px;
      }

      .steps-container {
        grid-template-columns: 1fr;
        gap: 20px;
      }

      .step-item {
        padding: 20px;
      }

      .faq-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }

      .faq-item {
        padding: 20px;
      }

      .quick-start-section, .faq-section {
        padding: 30px 20px;
      }
    }
  `]
})
export class MapsHelpComponent {}