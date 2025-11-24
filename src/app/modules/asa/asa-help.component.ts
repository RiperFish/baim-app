import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-asa-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Agri Inputs Registry Help</h1>
          <p class="page-subtitle">Guide to managing Agri Inputs, Services, and Activities</p>
        </div>
        <a routerLink="/asa/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to the Agri Inputs Registry</h2>
          <p class="intro-text">
            The Agri Inputs Registry is the master catalog for <strong>Agri Inputs</strong>, <strong>Services</strong>, and
            <strong>Activities</strong> used across agricultural production. It supports hierarchical grouping (e.g.,
            <em>AgriInput &gt; Apiculture &gt; Wax Sheets</em>), links to commodities, price tracking, trader associations,
            and reporting—designed to work seamlessly with your existing Grails backend and the app’s design system.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-sitemap"></i>
            <div>
              <strong>Hierarchy & Structure</strong>
              <span>
                Build clear hierarchies: top-level categories (Activities, Services, AgriInput) with nested children
                (e.g., <em>AgriInput &gt; Structure &gt; Metal Greenhouse</em>). Parent-child relationships automatically
                generate the <em>hierarchy</em> string used in browsing, search, and analytics.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-boxes"></i>
            <div>
              <strong>Commodity Linking</strong>
              <span>
                Associate Agri Input entries with a commodity when applicable. This enables commodity-focused search and
                reporting—handy for price movements and cost-of-production analytics.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-dollar-sign"></i>
            <div>
              <strong>Price Records</strong>
              <span>
                Add dated price entries (low/average/high) for an Agri Input item. Use the <em>Prices</em> section on the view
                page to capture market changes over time and export data from Reports for planning.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-handshake"></i>
            <div>
              <strong>Trader Associations</strong>
              <span>
                Link Agri Input items to traders (suppliers/providers) with a status and notes. This supports procurement flows,
                supplier lists, and market mapping.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-search"></i>
            <div>
              <strong>Search & Filters</strong>
              <span>
                Use the list and reports pages to search by name, commodity, parent, or hierarchy. Toggle top-level only,
                or filter by recent updates to focus on active datasets.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-file-export"></i>
            <div>
              <strong>Reports & Exports</strong>
              <span>
                The Reports page provides category breakdowns, parent distributions, and depth analysis—export the Agri Inputs
                list and summaries to CSV or generate a printable PDF report for stakeholders.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-user-shield"></i>
            <div>
              <strong>Permissions</strong>
              <span>
                View, create, and edit actions respect your role-based permissions. If a button is hidden or disabled,
                your account may lack the required role. Contact an administrator to request access.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-paint-brush"></i>
            <div>
              <strong>Consistent Design</strong>
              <span>
                Agri Inputs screens follow the same layout, colors, and UI patterns as Plant Registry, Dashboard, Edit, and
                Reports for a consistent user experience across modules.
              </span>
            </div>
          </div>
        </div>

        <!-- Quick Start Guide -->
        <div class="quick-start-section">
          <h3>Quick Start Guide</h3>
          <div class="steps-container">
            <div class="step-item">
              <div class="step-number">1</div>
              <div class="step-content">
                <h4>Create Agri Input Item</h4>
                <p>
                  Go to <em>Register New</em> and add a clear name and description. Select a parent if it’s a child node,
                  or leave blank to create a top-level category (Activities, Services, or AgriInput).
                </p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Link Commodity (Optional)</h4>
                <p>
                  If relevant, choose the associated commodity. This powers commodity-centric search and reports.
                </p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Add Prices & Traders</h4>
                <p>
                  On the Agri Input view page, add price records and connect traders with status and notes to build
                  supply-side visibility.
                </p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Use Reports</h4>
                <p>
                  Open Reports to analyze distributions and export CSV/PDF for planning, procurement, and COP models.
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What is the Agri Inputs hierarchy used for?</h4>
              <p>
                The hierarchy string (e.g., <em>AgriInput &gt; Structure &gt; Metal Greenhouse</em>) improves search,
                grouping, breadcrumbing, and reports. It’s generated from the parent chain automatically.
              </p>
            </div>

            <div class="faq-item">
              <h4>When should I attach a commodity?</h4>
              <p>
                Link a commodity when the Agri Input item is a specific input or service tied to a commodity's value chain.
                Leave it empty for structural or generalized activities.
              </p>
            </div>

            <div class="faq-item">
              <h4>How do I record prices correctly?</h4>
              <p>
                Add a dated entry and fill any of low/average/high price fields you have. You can add multiple records
                over time; Reports will summarize trends.
              </p>
            </div>

            <div class="faq-item">
              <h4>Why can’t I edit some entries?</h4>
              <p>
                Editing is permission-gated. If you can view but not edit/create, speak with your administrator to assign
                the appropriate Agri Inputs roles to your account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AsaHelpComponent { }
