import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-nursery-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Nurseries Registry Help</h1>
          <p class="page-subtitle">Complete guide to using the Nurseries Registry system</p>
        </div>
        <a routerLink="/nursery/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to the Nurseries Registry</h2>
          <p class="intro-text">
            The Nurseries Registry is your comprehensive system for managing plant nurseries and seedling suppliers 
            throughout Belize. This system allows you to register nurseries, track plant production, manage 
            certifications, and monitor the availability of planting materials across different regions.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-seedling"></i>
            <div>
              <strong>Registering New Nurseries</strong>
              <span>
                Click "Register New" to add a nursery to the system. Provide essential details including nursery 
                name, owner/operator information, contact details, and precise GPS coordinates. Specify the scale 
                (Home or Commercial), ownership type (Private, Public, Cooperative), and business model 
                (Wholesale, Retail, or Both).
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-toggle-on"></i>
            <div>
              <strong>Status Management</strong>
              <span>
                Set the operational status of the nursery: <strong>Active</strong> (currently operating), 
                <strong>Inactive</strong> (not currently operating), or <strong>Pending</strong> (awaiting activation). 
                This status helps track the current operational state of the nursery and can be updated at any time 
                when editing a nursery record.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-leaf"></i>
            <div>
              <strong>Plant Production Management</strong>
              <span>
                Track what plants each nursery produces by selecting from the Plant Registry. When adding a plant, 
                use the "Search Plant Registry" field to find and select the specific variety (e.g., "Tommy Atkins Mango"). 
                The system uses PlantVariety records because nurseries produce specific varieties, not just species. 
                PlantVariety contains both species info (via speciesUuid) and variety-specific details, including 
                propagationMethod which is needed for ProducedPlant. This aligns with industry standards where nurseries 
                track cultivar-level production. Once selected, plant name, type, variety, and propagation method are 
                auto-populated. Specify technology used (Open Field, Shade House, Greenhouse), packaging methods, and 
                pricing information. This helps buyers find specific plants and suppliers.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-map-marker-alt"></i>
            <div>
              <strong>Location & Area Management</strong>
              <span>
                Accurate GPS coordinates enable mapping and spatial analysis. Record nursery size in acres or 
                square feet to track land use and production capacity. Location data helps with logistics planning, 
                extension services, and regional development programs.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-paperclip"></i>
            <div>
              <strong>Attachments Management</strong>
              <span>
                The Attachments section provides comprehensive document and image management with a tabbed interface. 
                Upload and organize files into three categories: <strong>Images</strong> (including the main nursery 
                image), <strong>Support Documents</strong>, and <strong>Certificates</strong>. Click on any attachment 
                to preview it in a modal window - images and PDFs can be viewed directly, while other documents can be 
                downloaded. Use the download button to save attachments to your device, and delete unwanted files with 
                a confirmation prompt. The main nursery image is automatically included in the Images tab and can 
                be updated separately.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-calendar-alt"></i>
            <div>
              <strong>Seasonal Planning</strong>
              <span>
                Track plant availability by season to help farmers plan their planting schedules. Some plants 
                are available year-round while others are seasonal. Recording seasonal details helps coordinate 
                supply and demand for planting materials throughout the agricultural calendar.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-search"></i>
            <div>
              <strong>Finding Nurseries & Plants</strong>
              <span>
                Use advanced search and filtering to find nurseries by location, plant species, varieties, or 
                ownership type. The system helps match buyers with suppliers based on specific plant needs, 
                location preferences, and business requirements.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-chart-bar"></i>
            <div>
              <strong>Reports & Analytics</strong>
              <span>
                Access comprehensive reports on nursery distribution, plant availability, and production capacity. 
                Export data for planning purposes or generate reports for policy development. Track regional 
                coverage and identify gaps in planting material supply.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-users"></i>
            <div>
              <strong>Cooperative Management</strong>
              <span>
                For cooperative nurseries, track member information, group leadership, and collective activities. 
                This helps with capacity building programs, training coordination, and support service delivery 
                to organized farmer groups and community-based nurseries.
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
                <h4>Register Nursery Details</h4>
                <p>Start with basic information: nursery name, owner details, contact information, operational status, and accurate GPS coordinates.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Add Plant Production</h4>
                <p>Record what plants are produced, including species, varieties, propagation methods, and seasonal availability.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Upload Attachments</h4>
                <p>Add images, support documents, and certificates using the Attachments section. Organize files by type and preview them before saving.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Monitor & Update</h4>
                <p>Keep plant availability and contact information current to help buyers find what they need.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What's the difference between Home and Commercial scale?</h4>
              <p>
                <strong>Home scale:</strong> Small backyard or family nurseries typically serving local communities. 
                <strong>Commercial scale:</strong> Larger operations with significant production capacity serving 
                regional or national markets. Scale affects support programs and regulatory requirements.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I add plant production records?</h4>
              <p>
                In the nursery view page, click "Add Plant" to record new plants. Use the "Search Plant Registry" 
                field to find and select the specific variety from the Plant Registry. Once selected, the plant name, 
                type, variety, and propagation method are automatically populated. Then specify technology used, 
                availability, quantity, pricing, and other details. You can add multiple production records for different 
                plants at the same nursery.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>What propagation methods should I select?</h4>
              <p>
                Choose from Seeds (growing from seeds), Cuttings (stem/root cuttings), Grafting (joining plant parts), 
                Tissue Culture (laboratory propagation), or Other methods. Select all methods used at the nursery 
                as different plants may use different propagation techniques.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I update plant availability?</h4>
              <p>
                Edit the nursery record and update the plant production section. You can modify quantities, 
                prices, seasonal availability, and add new plants as production changes. Keep information 
                current to help buyers find available planting materials.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I manage attachments and documents?</h4>
              <p>
                Use the <strong>Attachments</strong> section on the view page to manage all files. The section has three tabs: 
                <strong>Images</strong> (including the main nursery image), <strong>Support Documents</strong>, and 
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
                A nursery can be "Active" in status but still "Pending" in approval status.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>Why do I need to select from the Plant Registry?</h4>
              <p>
                The Plant Registry lookup ensures data consistency and accuracy across the system. When you select a 
                plant variety from the registry, the system automatically populates plant name, type, variety, and 
                propagation method. This approach is used because nurseries produce specific varieties (e.g., "Tommy 
                Atkins Mango"), not just species. PlantVariety records contain both species information (via speciesUuid) 
                and variety-specific details, including the propagationMethod needed for production records. This aligns 
                with industry standards where nurseries track cultivar-level production, ensuring accurate reporting and 
                helping buyers find the exact plants they need.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

})
export class NurseryHelpComponent {}