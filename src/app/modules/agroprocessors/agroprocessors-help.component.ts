import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-agroprocessors-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Agroprocessors Registry Help</h1>
          <p class="page-subtitle">Complete guide to using the Agroprocessors Registry system</p>
        </div>
        <a routerLink="/agroprocessors/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to the Agroprocessors Registry</h2>
          <p class="intro-text">
            The Agroprocessors Registry is your comprehensive system for managing agricultural processing companies 
            and facilities. This system allows you to register processors, track their capabilities, manage 
            certifications, and monitor their approval status throughout the registration workflow.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-industry"></i>
            <div>
              <strong>Registering New Agroprocessors</strong>
              <span>
                Click "Register New" to add a new agroprocessing company. Fill in essential details including 
                company name, registration number, contact information, and location. Specify the business size 
                (Micro, Small, Medium, Large) and select product categories they process. GPS coordinates are 
                required for mapping and location services.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-toggle-on"></i>
            <div>
              <strong>Status Management</strong>
              <span>
                Set the operational status of the agroprocessor: <strong>Active</strong> (currently operating), 
                <strong>Inactive</strong> (not currently operating), or <strong>Pending</strong> (awaiting activation). 
                This status is separate from the approval workflow and helps track the current operational state of 
                the business. The status can be updated at any time when editing an agroprocessor record.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-cogs"></i>
            <div>
              <strong>Processing Capacity Management</strong>
              <span>
                Define processing capacity for each product type the company handles. Specify capacity amounts, 
                units (tons, kg, liters), and timeframes (per day, month, year). This information helps track 
                regional processing capabilities and identify capacity gaps in the agricultural value chain.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-users"></i>
            <div>
              <strong>Group/Individual Details</strong>
              <span>
                For cooperatives, women's groups, or youth groups, add detailed information about the organization 
                structure. Include leader contact details, group type, number of members, and training received. 
                This helps track capacity building and support needs for different types of agricultural organizations.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-check-circle"></i>
            <div>
              <strong>Approval Workflow</strong>
              <span>
                Unit Managers can approve, reject, or request revisions for agroprocessor registrations. Use the 
                approval buttons to change status and provide comments. Approved processors can have certificates 
                generated. The approval status tracks the registration progress from pending to approved.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-paperclip"></i>
            <div>
              <strong>Attachments Management</strong>
              <span>
                The Attachments section provides comprehensive document and image management with a tabbed interface. 
                Upload and organize files into three categories: <strong>Images</strong> (including the main agroprocessor 
                image), <strong>Support Documents</strong>, and <strong>Certificates</strong>. Click on any attachment 
                to preview it in a modal window - images and PDFs can be viewed directly, while other documents can be 
                downloaded. Use the download button to save attachments to your device, and delete unwanted files with 
                a confirmation prompt. The main agroprocessor image is automatically included in the Images tab and can 
                be updated separately.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-map-marker-alt"></i>
            <div>
              <strong>Location & Mapping</strong>
              <span>
                Accurate GPS coordinates enable mapping features and spatial analysis. Use decimal degrees format 
                (e.g., 17.2534, -88.7713). The system can display processor locations on interactive maps and 
                calculate distances to raw material sources and target markets.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-dollar-sign"></i>
            <div>
              <strong>Financial Information</strong>
              <span>
                Track annual gross income and funding sources to understand the economic scale of operations. 
                This information helps with policy development, support program targeting, and economic impact 
                assessments. Financial data is confidential and only visible to authorized personnel.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-chart-bar"></i>
            <div>
              <strong>Reports & Analytics</strong>
              <span>
                Access comprehensive reports showing regional distribution, capacity analysis, and certification 
                coverage. Export data in CSV format for further analysis or generate PDF reports for official 
                documentation. Use filters to create targeted reports for specific districts or business sizes.
              </span>
            </div>
          </div>
          
          <div class="help-item full-width">
            <i class="fas fa-box"></i>
            <div>
              <strong>Packaging Materials</strong>
              <span>
                Select appropriate packaging materials based on your product type and target market. Common options include:
                <strong>Glass</strong> - Ideal for preserving flavor, recyclable, but heavier and breakable. Best for beverages, preserves, and premium products.
                <strong>PET Plastic</strong> - Lightweight, shatterproof clear bottles commonly used for beverages and liquid products.
                <strong>HDPE Plastic</strong> - Opaque, durable containers good for dairy products, cleaning products, and items requiring light protection.
                <strong>Metal Cans</strong> - Excellent barrier properties, long shelf life, recyclable. Ideal for canned fruits, vegetables, and beverages.
                <strong>Flexible Pouches</strong> - Lightweight, space-efficient bags and sachets perfect for snacks, powders, and single-serve products.
                <strong>Cardboard/Paper Cartons</strong> - Eco-friendly, biodegradable option good for dry goods and products requiring minimal protection.
                <strong>Biodegradable/Compostable</strong> - Environmentally sustainable plant-based materials for eco-conscious markets.
                <strong>Vacuum Sealed</strong> - Removes air to extend shelf life and prevent oxidation, ideal for perishable products.
                <strong>Modified Atmosphere Packaging (MAP)</strong> - Gas-flushed packaging that replaces air with protective gas mixture to preserve freshness.
                <strong>Tetra Pak/Aseptic Cartons</strong> - Multi-layer cartons with aseptic processing, providing long shelf life without refrigeration.
                <strong>Rigid Plastic Containers</strong> - Reusable, durable containers suitable for bulk products and items requiring protection.
                <strong>Jars</strong> - Metal or plastic jars with resealable lids, perfect for preserves, condiments, and products requiring multiple uses.
                Choose packaging based on product characteristics, shelf life requirements, target market preferences, and environmental considerations.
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
                <h4>Register Basic Information</h4>
                <p>Start with company name, registration number, contact details, location, and operational status. Ensure GPS coordinates are accurate for mapping.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Define Processing Capacity</h4>
                <p>Add processing capacity details for each product type, including capacity amounts, units, and timeframes.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Add Products & Specifications</h4>
                <p>Register the products being processed with detailed specifications, packaging, and target markets.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Submit for Approval</h4>
                <p>Submit the registration for review. Unit Managers will approve, reject, or request revisions as needed.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What's the difference between business sizes?</h4>
              <p>
                Business sizes (Micro, Small, Medium) are determined by meeting two out of three of the following criteria, as per the FISCAL INCENTIVES (AMENDMENT) ACT, 2023:<br><br>
                <strong>Micro:</strong> Less than 10 employees, OR Annual Sales less than $200,000, OR Total Assets less than $200,000.<br>
                <strong>Small:</strong> 10-49 employees, OR Annual Sales between $200,000 and less than $6 million, OR Total Assets between $200,000 and less than $6 million.<br>
                <strong>Medium:</strong> 50-300 employees, OR Annual Sales between $6 million and $30 million, OR Total Assets between $6 million and $30 million.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How does the approval process work?</h4>
              <p>
                New registrations start with "Pending" status. Unit Managers review submissions and can approve, 
                reject, or request revisions. Approved processors can have certificates generated and become 
                fully active in the system. Comments are required for all approval decisions.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>Can I link products to multiple processors?</h4>
              <p>
                Yes! The same product can be processed by multiple companies. Each processor can have different 
                specifications, capacities, and pricing for the same product. This allows tracking of how 
                different companies handle similar products.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>What certifications should I upload?</h4>
              <p>
                Upload food safety certificates, export permits, organic certifications, and any quality 
                assurance documents. Valid certifications are essential for export markets and demonstrate 
                compliance with food safety standards.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I manage attachments and documents?</h4>
              <p>
                Use the <strong>Attachments</strong> section on the view page to manage all files. The section has three tabs: 
                <strong>Images</strong> (including the main agroprocessor image), <strong>Support Documents</strong>, and 
                <strong>Certificates</strong>. Select the attachment type from the dropdown before uploading. Click any 
                attachment to preview it - images and PDFs display directly in a modal, while other files can be downloaded. 
                Use the download button to save files, and delete with the confirmation prompt.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>What's the difference between Status and Approval Status?</h4>
              <p>
                <strong>Status</strong> indicates the operational state (Active, Inactive, Pending) and can be changed 
                when editing the record. <strong>Approval Status</strong> tracks the registration workflow (Pending, 
                Approved, Rejected, Revision Requested) and is managed by Unit Managers during the approval process. 
                An agroprocessor can be "Active" in status but still "Pending" in approval status.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    
  `]
})
export class AgroprocessorsHelpComponent {}