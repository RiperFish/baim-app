import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-cost-of-production-help',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>Cost of Production Help</h1>
          <p class="page-subtitle">Complete guide to using the Cost of Production analysis system</p>
        </div>
        <a routerLink="/cost-of-production/dashboard" class="btn btn-secondary">
          <i class="fas fa-arrow-left"></i>
          Back to Dashboard
        </a>
      </div>

      <!-- Help Content -->
      <div class="help-content">
        <div class="intro-section">
          <h2>Welcome to Cost of Production Analysis</h2>
          <p class="intro-text">
            The Cost of Production system helps you track and analyze the costs associated with agricultural 
            production across different commodities, regions, and farming systems. This data is essential for 
            policy development, farmer support programs, and agricultural planning in Belize.
          </p>
        </div>

        <div class="help-grid">
          <div class="help-item">
            <i class="fas fa-layer-group"></i>
            <div>
              <strong>COP Templates</strong>
              <span>
                Create reusable templates for common cost structures by commodity, production system, and season. 
                Templates include typical agricultural inputs (ASA inputs) with quantities, units, costs, and frequencies. 
                Use templates to quickly create new COP records with pre-filled inputs, then customize district, production area, 
                and production values. Templates save time and ensure consistency across similar production scenarios.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-calculator"></i>
            <div>
              <strong>Creating Cost Records</strong>
              <span>
                Click "Add New Record" to start a cost analysis, or use "Create from Template" to instantiate a 
                pre-configured template. Select the commodity, district, and production system. Enter production area, 
                total production, and detailed input costs including seeds, fertilizers, labor, and equipment. 
                The system automatically calculates variable costs, fixed costs, total costs, cost per unit, cost per acre, 
                and yield per acre for comparison purposes.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-seedling"></i>
            <div>
              <strong>Agricultural Input Details (ASA Inputs)</strong>
              <span>
                Record all production inputs from the Agricultural Sector Analysis (ASA) registry with quantities, 
                unit costs, and frequency of application. Search and select inputs by name or hierarchy. Inputs 
                are categorized as Variable (change with production level) or Fixed (constant regardless of 
                production). Include seeds, fertilizers, pesticides, labor hours, equipment rental, and land costs. 
                In templates, add inputs that will be pre-filled when creating COP records from the template.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-chart-line"></i>
            <div>
              <strong>Production Systems</strong>
              <span>
                Choose from Organic (no synthetic chemicals), Rainfed (natural rainfall), Irrigated (artificial 
                watering), Conventional (standard farming), or Greenhouse (controlled environment). Different 
                systems have different cost structures and yield potentials.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-check-double"></i>
            <div>
              <strong>Validation Process</strong>
              <span>
                Unit Managers validate cost records to ensure accuracy and reliability. Validated records are 
                used for policy decisions and farmer advisory services. Provide detailed notes and verify all 
                calculations before submitting for validation. Rejected records can be revised and resubmitted.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-calendar-alt"></i>
            <div>
              <strong>Seasonal Analysis</strong>
              <span>
                Track costs by season (Dry, Wet, Year-round) to understand how weather patterns affect production 
                costs. Seasonal data helps farmers plan planting schedules and budget for different growing 
                periods. Some crops perform better in specific seasons with lower input costs.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-balance-scale"></i>
            <div>
              <strong>Cost Calculations & Totals</strong>
              <span>
                The system automatically calculates totals for Variable Costs, Fixed Costs, and Total Costs based on 
                input quantities, unit costs, and frequencies. Yield per acre is calculated as Total Production ÷ Production Area. 
                These calculations are performed automatically when viewing a COP record, ensuring accurate totals even 
                when records are created from templates. Compare costs across different production areas (Small, Medium, Large), 
                production systems, and districts to identify best practices and regional advantages.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-copy"></i>
            <div>
              <strong>Creating COP from Templates</strong>
              <span>
                Use the "Create from Template" feature to quickly generate new COP records. Select a template, then 
                provide specific details like district, test date, production area, and total production. The template's 
                pre-configured ASA inputs are automatically included, and you can add, modify, or remove inputs as needed. 
                This streamlines data entry while allowing customization for specific production scenarios.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-file-export"></i>
            <div>
              <strong>Reports & Export</strong>
              <span>
                Generate comprehensive reports for policy development, farmer training, and economic analysis. 
                Export data in CSV format for detailed analysis or create PDF summaries for official documentation. 
                Time series reports show cost trends over multiple seasons.
              </span>
            </div>
          </div>
          
          <div class="help-item">
            <i class="fas fa-map-marker-alt"></i>
            <div>
              <strong>Geographic Analysis</strong>
              <span>
                GPS coordinates enable spatial analysis of production costs across different regions. Identify 
                areas with lower production costs, analyze transportation impacts, and understand regional 
                variations in input availability and pricing.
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
                <h4>Create or Use a Template (Optional)</h4>
                <p>Create a COP template with typical inputs for a commodity/production system, or use an existing template to quickly generate new COP records with pre-filled inputs.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">2</div>
              <div class="step-content">
                <h4>Select Commodity & Location</h4>
                <p>Choose the agricultural commodity and district where production is taking place. Set the test date and growing season. If using a template, these may be pre-filled.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">3</div>
              <div class="step-content">
                <h4>Define Production System</h4>
                <p>Specify the farming method, production area category, and actual production area. Enter total production quantity and units. The system calculates yield per acre automatically.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">4</div>
              <div class="step-content">
                <h4>Record Input Costs</h4>
                <p>Add all agricultural inputs (ASA inputs) with quantities, unit costs, and application frequency. Search by name or hierarchy. Include seeds, fertilizers, labor, and equipment. Variable and Fixed costs are calculated automatically.</p>
              </div>
            </div>
            
            <div class="step-item">
              <div class="step-number">5</div>
              <div class="step-content">
                <h4>Review Totals & Submit</h4>
                <p>Review the automatically calculated totals (Variable Costs, Fixed Costs, Total Costs, Yield per Acre). Submit the record for validation by agricultural experts. Add notes about special conditions or observations.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Common Questions -->
        <div class="faq-section">
          <h3>Frequently Asked Questions</h3>
          <div class="faq-grid">
            <div class="faq-item">
              <h4>What's the difference between Variable and Fixed costs?</h4>
              <p>
                <strong>Variable costs</strong> change with production level (seeds, fertilizers, labor). 
                <strong>Fixed costs</strong> remain constant regardless of production (land rent, equipment depreciation). 
                This distinction helps understand cost structure and identify areas for efficiency improvements.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I calculate frequency correctly?</h4>
              <p>
                Frequency indicates how many times an input is applied. For example, if fertilizer is applied 
                3 times per season, enter "3" for frequency and select "per season" as the frequency unit. 
                For one-time applications like land preparation, use frequency "1" and "one-time".
              </p>
            </div>
            
            <div class="faq-item">
              <h4>Why do I need GPS coordinates?</h4>
              <p>
                GPS coordinates enable spatial analysis and mapping of production costs. This helps identify 
                regional patterns, transportation costs, and proximity to input suppliers or markets. 
                Coordinates should be in decimal degrees format (e.g., 17.2534, -88.7713).
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How are cost calculations done?</h4>
              <p>
                Total cost = (Quantity × Unit Cost × Frequency) for each input. Variable and Fixed costs are 
                summed separately. Cost per unit = Total costs ÷ Total production. Cost per acre = Total costs ÷ Production area. 
                Yield per acre = Total production ÷ Production area. All calculations are done automatically when you enter 
                the input data and are recalculated when viewing records created from templates.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>What are COP Templates and how do I use them?</h4>
              <p>
                COP Templates are reusable cost structures that include typical agricultural inputs for a specific 
                commodity, production system, and season. Create a template by adding ASA inputs with their typical 
                quantities, costs, and frequencies. When creating a new COP record, use "Create from Template" to 
                instantiate the template with pre-filled inputs, then customize district, production area, and production 
                values. This saves time and ensures consistency.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>How do I add ASA inputs to a template?</h4>
              <p>
                In the template edit page, click "Add Line" to add a new input row. Use the searchable input field 
                to find and select an ASA input from the registry. The search supports hierarchy display and filters 
                by name. After selecting an input, fill in quantity, unit, unit cost, cost type (Variable/Fixed), 
                frequency, and frequency unit. Click "Save Changes" to save all inputs at once.
              </p>
            </div>
            
            <div class="faq-item">
              <h4>Why aren't my totals calculating correctly?</h4>
              <p>
                Totals are automatically calculated when viewing a COP record. If totals seem incorrect, ensure all 
                inputs have valid quantities, unit costs, and frequencies. The system calculates: Variable Costs = sum 
                of all Variable input costs, Fixed Costs = sum of all Fixed input costs, Total Costs = Variable + Fixed, 
                and Yield per Acre = Total Production ÷ Production Area. If viewing a record created from a template, totals 
                are recalculated automatically on page load.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CostOfProductionHelpComponent {}