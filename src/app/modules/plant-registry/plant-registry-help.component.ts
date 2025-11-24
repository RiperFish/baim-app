import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-plant-registry-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Plant Registry Help</h1>
          <p class="page-subtitle">Complete guide to using the Plant Species & Varieties Registry</p>
        </div>
        <a routerLink="/plant-species/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to the Plant Registry</h2>
          <p class="intro-text">
            The Plant Registry is the master database of plant species and varieties available in Belize. 
            This system helps maintain botanical records, track plant characteristics, and support agricultural 
            research, conservation efforts, and crop development programs throughout the country.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-leaf"></i>
            <div>
              <strong>Registering Plant Species</strong>
              <span>
                Add new plant species with common names, scientific names, and botanical families. Specify 
                categories (Fruit, Vegetable, Ornamental, etc.) and mark priority species for special attention. 
                Include detailed descriptions covering plant characteristics, uses, and growing conditions.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-dna"></i>
            <div>
              <strong>Managing Plant Varieties</strong>
              <span>
                For each species, add specific varieties or cultivars with unique characteristics. Record 
                propagation methods, maturity periods, average yields, and climate requirements. Varieties 
                represent different cultivars of the same species with distinct traits and growing requirements.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-seedling"></i>
            <div>
              <strong>Propagation Methods</strong>
              <span>
                Document how plants are propagated: Seeds (sexual reproduction), Cuttings (vegetative), 
                Grafting (joining plant parts), Tissue Culture (laboratory), Layering, or Division. 
                Different methods affect plant quality, cost, and success rates for farmers and nurseries.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-star"></i>
            <div>
              <strong>Priority & Market Classification</strong>
              <span>
                Mark species as "Priority" for conservation or development programs. Flag "Market Plants" 
                that have commercial value and market demand. These classifications help focus resources 
                on important species and guide agricultural development priorities.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-sitemap"></i>
            <div>
              <strong>Species Relationships</strong>
              <span>
                Explore the hierarchical relationships between species and their varieties. The relationships 
                view shows how varieties are organized under parent species, helping understand plant diversity 
                and breeding programs. Use this for research and educational purposes.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-camera"></i>
            <div>
              <strong>Plant Images</strong>
              <span>
                Upload representative images for species identification and educational purposes. Images help 
                farmers, researchers, and extension officers identify plants correctly. Use clear, high-quality 
                photos showing distinctive plant features like leaves, flowers, or fruits.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-flask"></i>
            <div>
              <strong>Scientific Documentation</strong>
              <span>
                Maintain accurate scientific names, botanical families, and taxonomic information. This data 
                supports research, conservation planning, and international collaboration. Proper scientific 
                documentation ensures consistency with global botanical databases.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-chart-bar"></i>
            <div>
              <strong>Analytics & Reports</strong>
              <span>
                Generate reports on plant diversity, category distribution, and propagation methods. Export 
                data for research purposes or create documentation for conservation programs. Track which 
                species have varieties registered and identify gaps in the database.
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
                <h4>Register Plant Species</h4>
                <p>Start with the parent species: common name, scientific name, family, and category. Add detailed descriptions and characteristics.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Add Plant Varieties</h4>
                <p>For each species, add specific varieties with propagation methods, maturity periods, and growing requirements.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Upload Plant Images</h4>
                <p>Add representative photos for identification purposes. Use clear images showing distinctive plant features.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Set Priority Flags</h4>
                <p>Mark important species as priority plants and identify those with commercial market value for targeted programs.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What's the difference between species and varieties?</h4>
              <p>
                A <strong>species</strong> is the main plant type (e.g., Mango), while <strong>varieties</strong> 
                are specific cultivars within that species (e.g., Tommy Atkins, Keitt). Species share basic 
                characteristics, but varieties have unique traits like size, color, taste, or growing requirements.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I choose the right category?</h4>
              <p>
                Categories group plants by primary use: Fruit (edible fruits), Vegetable (edible parts), 
                Ornamental (decorative), Herb (medicinal/culinary), Tree (timber/shade), etc. Choose the 
                category that best represents the plant's main agricultural or economic purpose.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>What makes a plant "priority"?</h4>
              <p>
                Priority plants are those important for food security, economic development, conservation, 
                or cultural significance. Examples include staple food crops, endangered native species, 
                or plants with high export potential. Priority status helps focus research and support programs.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I add scientific names correctly?</h4>
              <p>
                Use standard binomial nomenclature: Genus species (e.g., "Mangifera indica" for mango). 
                For varieties, add the cultivar name in quotes (e.g., "Mangifera indica 'Tommy Atkins'"). 
                Proper scientific names ensure consistency with international botanical databases.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PlantRegistryHelpComponent {}