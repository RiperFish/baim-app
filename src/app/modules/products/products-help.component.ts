import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-products-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Products Registry Help</h1>
          <p class="page-subtitle">Guide to managing Products and linking them to Agroprocessors</p>
        </div>
        <a routerLink="/products/list" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Products
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to the Product Registry</h2>
          <p class="intro-text">
            The Product Registry stores <strong>generic product definitions</strong> (name, type, category, description, status).
            Detailed specifications and any certifications are captured when the product is
            <strong>linked to an Agroprocessor</strong> (via the Agroprocessor → Products tab).
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-plus-circle"></i>
            <div>
              <strong>Adding New Products</strong>
              <span>
                Click <em>Add New Product</em> to register a product. Required fields are
                <strong>Product Name</strong>, <strong>Product Type</strong>, and <strong>Category</strong>.
                Description is optional. These records are intentionally generic and reusable across processors.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-tags"></i>
            <div>
              <strong>Product Categories & Types</strong>
              <span>
                Use <em>Category</em> for the broader grouping (e.g., “Processed Grains”, “Beverages”) and
                <em>Type</em> for the specific form (e.g., “Flour”, “Juice”, “Sauce”).
                This improves filtering, reporting, and discoverability.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-search"></i>
            <div>
              <strong>Finding Products</strong>
              <span>
                Use the search bar plus Category/Type filters on the list page. Search scans product names and descriptions.
                Clear filters to return to the full list.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-link"></i>
            <div>
              <strong>Linking Products to Agroprocessors</strong>
              <span>
                Open an <em>Agroprocessor</em>, go to the <em>Products</em> section, and click <em>Link Product</em>.
                During linking you can set production details (capacity, unit, timeframe, markets, price, etc.) and attach
                <strong>Product Specifications</strong> (size, unit, packaging material, shelf life, storage conditions, nutritional info).
                Any <strong>certifications</strong> that apply are recorded with the processor’s product (not the generic Product).
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-eye"></i>
            <div>
              <strong>Viewing & Editing Products</strong>
              <span>
                Click the “eye” icon in the list to open the <em>Product View</em> page.
                The layout mirrors other modules (e.g., Nursery View) and shows key fields, audit metadata, and status.
                Use the <em>Edit</em> button to update the generic product record (requires permissions).
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-cogs"></i>
            <div>
              <strong>Specifications (at Link Time)</strong>
              <span>
                Specs belong to the <em>Agroprocessor Product</em> link so that different processors can manufacture the
                same product differently. Supported details: size & unit, packaging material, shelf life (+unit),
                storage conditions, and nutritional info.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-chart-bar"></i>
            <div>
              <strong>Reports & Analytics</strong>
              <span>
                The <em>Products → Reports</em> page shows distribution by category/type, status, and <strong>linkage rate</strong>
                (how many products are linked to processors). You can export CSVs and generate PDF summaries.
                Certification charts were removed here since certifications live on the processor linkage.
              </span>
            </div>
          </div>

          <div class="help-item">
            <i class="fas fa-shield-alt"></i>
            <div>
              <strong>Permissions & Access</strong>
              <span>
                Your role controls access: <code>ROLE_VIEW_Product</code>, <code>ROLE_CREATE_Product</code>,
                <code>ROLE_EDIT_Product</code>, and <code>ROLE_DELETE_Product</code>. If an action is disabled,
                contact an administrator to adjust your permissions.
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
                <h4>Register a Product</h4>
                <p>Create a generic product with name, type, and category.</p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Link to an Agroprocessor</h4>
                <p>From the Agroprocessor page, link the product and provide production details.</p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Set Specifications</h4>
                <p>Define size/unit, packaging, shelf life, storage, and nutritional info on the link.</p>
              </div>
            </div>

            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Monitor with Reports</h4>
                <p>Use dashboard & reports for linkage rates, categories, types, and status distribution.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>Where do certifications live?</h4>
              <p>
                Certifications apply to the <strong>Agroprocessor’s product</strong> (where the product is linked to the Agroprocessor), not the generic Product itself.
                This lets different processors certify the same product differently and as needed.
              </p>
            </div>

            <div class="faq-item">
              <h4>What’s the difference between Category and Type?</h4>
              <p>
                <strong>Category</strong> is broad (e.g., “Processed Grains”), while <strong>Type</strong> is specific
                (e.g., “Flour”). Use both for better filtering and reporting.
              </p>
            </div>

            <div class="faq-item">
              <h4>Can one Product be linked to multiple processors?</h4>
              <p>
                Yes. Each link can have its own specifications, production capacity, pricing, and certifications.
              </p>
            </div>

            <div class="faq-item">
              <h4>What happens when I delete a Product?</h4>
              <p>
                The generic Product is removed and cannot be used for new links. Existing processor links should be
                reviewed/cleaned up first. Deletion cannot be undone.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

})
export class ProductsHelpComponent { }
