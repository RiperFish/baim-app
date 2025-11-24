import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { PlantApiService } from '../../services/plant.service';
import { PlantSpecies, PlantVariety, SpeciesQuery, VarietyQuery } from '../../models/plant.model';
import { ExportService, CsvColumn, PdfOptions } from '../../services/export.service';
import { ToastService } from '../../services/toast.service';

interface PlantCategoryReport {
  category: string;
  speciesCount: number;
  varietiesCount: number;
  activeSpecies: number;
  prioritySpecies: number;
  marketableSpecies: number;
}

interface PropagationMethodReport {
  method: string;
  varietiesCount: number;
  speciesCount: number;
  percentage: number;
}

interface FamilyReport {
  family: string;
  speciesCount: number;
  varietiesCount: number;
  categories: string[];
}

@Component({
  selector: 'app-plant-registry-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BaseChartDirective],
  templateUrl: './plant-registry-reports.component.html',
  styleUrls: ['./plant-registry-reports.component.css']
})
export class PlantRegistryReportsComponent implements OnInit {
  // Statistics
  totalSpecies = 0;
  totalVarieties = 0;
  activeSpecies = 0;
  activeVarieties = 0;
  prioritySpecies = 0;
  marketableSpecies = 0;
  uniqueFamilies = 0;
  uniqueCategories = 0;
  
  // Data arrays
  allSpecies: PlantSpecies[] = [];
  allVarieties: PlantVariety[] = [];
  filteredSpecies: PlantSpecies[] = [];
  filteredVarieties: PlantVariety[] = [];
  categoryReports: PlantCategoryReport[] = [];
  propagationMethodReports: PropagationMethodReport[] = [];
  familyReports: FamilyReport[] = [];
  
  // Filter controls
  selectedCategory = '';
  selectedFamily = '';
  selectedPropagationMethod = '';
  showOnlyActive = false;
  showOnlyPriority = false;
  showOnlyMarketable = false;
  searchTerm = '';
  
  // Filter options
  categories: { value: string; displayName: string; }[] = [];
  propagationMethods: { value: string; displayName: string; }[] = [];
  families: string[] = [];
  
  // Chart data
  categoryChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  propagationChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  statusChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  familyChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  priorityChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  
  // Chart options
  categoryChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Species by Category',
        font: { size: 14, weight: 'bold' }
      },
      legend: { display: false }
    },
    scales: {
      y: { 
        beginAtZero: true, 
        title: { display: true, text: 'Number of Species' }
      }
    }
  };

  propagationChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Propagation Methods',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  statusChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Active vs Inactive Plants',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  familyChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Top Plant Families',
        font: { size: 14, weight: 'bold' }
      },
      legend: { display: false }
    },
    scales: {
      y: { 
        beginAtZero: true, 
        title: { display: true, text: 'Number of Species' }
      }
    }
  };

  priorityChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Priority vs Regular Plants',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  constructor(
    private plantService: PlantApiService,
    private exportService: ExportService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    this.loadCategories();
    this.loadPropagationMethods();
    this.loadReportsData();
  }

  loadCategories() {
    this.plantService.plantCategories$.subscribe(categories => {
      this.categories = categories;
    });
  }

  loadPropagationMethods() {
    this.plantService.propagationMethods$.subscribe(methods => {
      this.propagationMethods = methods;
    });
  }

  loadReportsData() {
    // Load all species
    const speciesQuery: SpeciesQuery = { max: 200, sort: 'commonName', order: 'asc' };
    this.plantService.listSpecies(speciesQuery).subscribe(speciesPage => {
      this.allSpecies = speciesPage.data;
      this.extractFamilies();
      
      // Load all varieties
      const varietyQuery: VarietyQuery = { max: 500, sort: 'commonName', order: 'asc' };
      this.plantService.listVarieties(varietyQuery).subscribe(varietyPage => {
        this.allVarieties = varietyPage.data;
        this.applyFilters();
      });
    });
  }

  private extractFamilies() {
    const familySet = new Set<string>();
    this.allSpecies.forEach(species => {
      if (species.family) {
        familySet.add(species.family);
      }
    });
    this.families = Array.from(familySet).sort();
  }

  applyFilters() {
    // Filter species
    this.filteredSpecies = this.allSpecies.filter(species => {
      const categoryMatch = !this.selectedCategory || species.category === this.selectedCategory;
      const familyMatch = !this.selectedFamily || species.family === this.selectedFamily;
      const activeMatch = !this.showOnlyActive || species.isActive;
      const priorityMatch = !this.showOnlyPriority || species.plantPriority;
      const marketableMatch = !this.showOnlyMarketable || species.marketPlant;
      const searchMatch = !this.searchTerm || 
        species.commonName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        species.scientificName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        species.family?.toLowerCase().includes(this.searchTerm.toLowerCase());
      
      return categoryMatch && familyMatch && activeMatch && priorityMatch && marketableMatch && searchMatch;
    });

    // Filter varieties
    this.filteredVarieties = this.allVarieties.filter(variety => {
      const propagationMatch = !this.selectedPropagationMethod || variety.propagationMethod === this.selectedPropagationMethod;
      const activeMatch = !this.showOnlyActive || variety.isActive;
      const priorityMatch = !this.showOnlyPriority || variety.plantPriority;
      const marketableMatch = !this.showOnlyMarketable || variety.marketPlant;
      const searchMatch = !this.searchTerm || 
        variety.commonName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        variety.varietyName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        variety.scientificName?.toLowerCase().includes(this.searchTerm.toLowerCase());
      
      return propagationMatch && activeMatch && priorityMatch && marketableMatch && searchMatch;
    });

    this.calculateStatistics();
    this.generateReports();
    this.loadChartData();
  }

  calculateStatistics() {
    this.totalSpecies = this.filteredSpecies.length;
    this.totalVarieties = this.filteredVarieties.length;
    this.activeSpecies = this.filteredSpecies.filter(s => s.isActive).length;
    this.activeVarieties = this.filteredVarieties.filter(v => v.isActive).length;
    this.prioritySpecies = this.filteredSpecies.filter(s => s.plantPriority).length;
    this.marketableSpecies = this.filteredSpecies.filter(s => s.marketPlant).length;
    
    // Calculate unique families and categories
    const familySet = new Set(this.filteredSpecies.map(s => s.family).filter(f => f));
    const categorySet = new Set(this.filteredSpecies.map(s => s.category).filter(c => c));
    this.uniqueFamilies = familySet.size;
    this.uniqueCategories = categorySet.size;
  }

  generateReports() {
    // Category reports
    const categoryData = this.filteredSpecies.reduce((acc, species) => {
      const category = species.category || 'Uncategorized';
      if (!acc[category]) {
        acc[category] = {
          species: [],
          varieties: []
        };
      }
      acc[category].species.push(species);
      
      // Find varieties for this species
      const speciesVarieties = this.filteredVarieties.filter(v => v.speciesUuid === species.uuid);
      acc[category].varieties.push(...speciesVarieties);
      
      return acc;
    }, {} as Record<string, { species: PlantSpecies[], varieties: PlantVariety[] }>);

    this.categoryReports = Object.entries(categoryData).map(([category, data]) => ({
      category,
      speciesCount: data.species.length,
      varietiesCount: data.varieties.length,
      activeSpecies: data.species.filter(s => s.isActive).length,
      prioritySpecies: data.species.filter(s => s.plantPriority).length,
      marketableSpecies: data.species.filter(s => s.marketPlant).length
    }));

    // Propagation method reports
    const propagationData = this.filteredVarieties.reduce((acc, variety) => {
      const method = variety.propagationMethod || 'Unspecified';
      if (!acc[method]) {
        acc[method] = {
          varieties: [],
          species: new Set<string>()
        };
      }
      acc[method].varieties.push(variety);
      if (variety.speciesUuid) {
        acc[method].species.add(variety.speciesUuid);
      }
      return acc;
    }, {} as Record<string, { varieties: PlantVariety[], species: Set<string> }>);

    this.propagationMethodReports = Object.entries(propagationData).map(([method, data]) => ({
      method,
      varietiesCount: data.varieties.length,
      speciesCount: data.species.size,
      percentage: this.totalVarieties > 0 ? (data.varieties.length / this.totalVarieties) * 100 : 0
    }));

    // Family reports
    const familyData = this.filteredSpecies.reduce((acc, species) => {
      const family = species.family || 'Unknown';
      if (!acc[family]) {
        acc[family] = {
          species: [],
          categories: new Set<string>()
        };
      }
      acc[family].species.push(species);
      if (species.category) {
        acc[family].categories.add(species.category);
      }
      return acc;
    }, {} as Record<string, { species: PlantSpecies[], categories: Set<string> }>);

    this.familyReports = Object.entries(familyData)
      .sort(([,a], [,b]) => b.species.length - a.species.length)
      .slice(0, 10)
      .map(([family, data]) => {
        const familyVarieties = this.filteredVarieties.filter(v => 
          data.species.some(s => s.uuid === v.speciesUuid)
        );
        
        return {
          family,
          speciesCount: data.species.length,
          varietiesCount: familyVarieties.length,
          categories: Array.from(data.categories)
        };
      });
  }

  loadChartData() {
    // Category chart
    this.categoryChartData = {
      labels: this.categoryReports.map(r => this.getCategoryDisplayName(r.category)),
      datasets: [{
        data: this.categoryReports.map(r => r.speciesCount),
        backgroundColor: [
          '#4caf50', '#2196f3', '#ff9800', '#9c27b0', 
          '#f44336', '#00bcd4', '#8bc34a', '#ff5722'
        ],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };

    // Propagation chart
    this.propagationChartData = {
      labels: this.propagationMethodReports.map(r => this.getPropagationMethodDisplayName(r.method)),
      datasets: [{
        data: this.propagationMethodReports.map(r => r.varietiesCount),
        backgroundColor: [
          '#7cb342', '#4caf50', '#8bc34a', '#689f38', 
          '#558b2f', '#33691e', '#2e7d32', '#1b5e20'
        ],
        borderColor: '#ffffff',
        borderWidth: 3
      }]
    };

    // Status chart
    const inactiveSpecies = this.totalSpecies - this.activeSpecies;
    this.statusChartData = {
      labels: ['Active Species', 'Inactive Species'],
      datasets: [{
        data: [this.activeSpecies, inactiveSpecies],
        backgroundColor: ['#4caf50', '#f44336'],
        borderColor: '#ffffff',
        borderWidth: 3
      }]
    };

    // Family chart
    this.familyChartData = {
      labels: this.familyReports.map(r => r.family),
      datasets: [{
        data: this.familyReports.map(r => r.speciesCount),
        backgroundColor: '#2196f3',
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };

    // Priority chart
    const regularSpecies = this.totalSpecies - this.prioritySpecies;
    this.priorityChartData = {
      labels: ['Priority Species', 'Regular Species'],
      datasets: [{
        data: [this.prioritySpecies, regularSpecies],
        backgroundColor: ['#ffc107', '#9e9e9e'],
        borderColor: '#ffffff',
        borderWidth: 3
      }]
    };
  }

  // Export Methods
  exportSpeciesListCsv() {
    const columns: CsvColumn[] = [
      { key: 'commonName', label: 'Common Name' },
      { key: 'scientificName', label: 'Scientific Name' },
      { key: 'speciesName', label: 'Species Name' },
      { key: 'family', label: 'Family' },
      { key: 'category', label: 'Category', transform: (val) => val ? this.getCategoryDisplayName(val) : '' },
      { key: 'code', label: 'Code' },
      { key: 'plantPriority', label: 'Priority', transform: (val) => val ? 'Yes' : 'No' },
      { key: 'marketPlant', label: 'Marketable', transform: (val) => val ? 'Yes' : 'No' },
      { key: 'isActive', label: 'Status', transform: (val) => val ? 'Active' : 'Inactive' },
      { key: 'description', label: 'Description' },
      { key: 'createdDate', label: 'Created Date', transform: (date) => date ? new Date(date).toLocaleDateString() : '' }
    ];

    const filename = `plant-species-list-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(this.filteredSpecies, columns, filename);
    this.toastService.success('Export Complete', 'Plant species list exported to CSV');
  }

  exportVarietiesListCsv() {
    const columns: CsvColumn[] = [
      { key: 'commonName', label: 'Common Name' },
      { key: 'varietyName', label: 'Variety Name' },
      { key: 'scientificName', label: 'Scientific Name' },
      { key: 'family', label: 'Family' },
      { key: 'category', label: 'Category', transform: (val) => val ? this.getCategoryDisplayName(val) : '' },
      { key: 'propagationMethod', label: 'Propagation Method', transform: (val) => val ? this.getPropagationMethodDisplayName(val) : '' },
      { key: 'maturityDays', label: 'Maturity Days' },
      { key: 'averageYieldKg', label: 'Average Yield (kg)' },
      { key: 'climate', label: 'Climate' },
      { key: 'soil', label: 'Soil Requirements' },
      { key: 'plantPriority', label: 'Priority', transform: (val) => val ? 'Yes' : 'No' },
      { key: 'marketPlant', label: 'Marketable', transform: (val) => val ? 'Yes' : 'No' },
      { key: 'isActive', label: 'Status', transform: (val) => val ? 'Active' : 'Inactive' },
      { key: 'createdDate', label: 'Created Date', transform: (date) => date ? new Date(date).toLocaleDateString() : '' }
    ];

    const filename = `plant-varieties-list-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(this.filteredVarieties, columns, filename);
    this.toastService.success('Export Complete', 'Plant varieties list exported to CSV');
  }

  exportSummaryDataCsv() {
    const summaryData = [
      { metric: 'Total Species', value: this.totalSpecies },
      { metric: 'Total Varieties', value: this.totalVarieties },
      { metric: 'Active Species', value: this.activeSpecies },
      { metric: 'Active Varieties', value: this.activeVarieties },
      { metric: 'Priority Species', value: this.prioritySpecies },
      { metric: 'Marketable Species', value: this.marketableSpecies },
      { metric: 'Unique Families', value: this.uniqueFamilies },
      { metric: 'Unique Categories', value: this.uniqueCategories },
      ...this.categoryReports.map(r => ({ metric: `${r.category} Species`, value: r.speciesCount })),
      ...this.propagationMethodReports.map(r => ({ metric: `${r.method} Varieties`, value: r.varietiesCount })),
      ...this.familyReports.slice(0, 5).map(r => ({ metric: `${r.family} Family`, value: r.speciesCount }))
    ];

    const columns: CsvColumn[] = [
      { key: 'metric', label: 'Metric' },
      { key: 'value', label: 'Value' }
    ];

    const filename = `plant-registry-summary-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(summaryData, columns, filename);
    this.toastService.success('Export Complete', 'Summary data exported to CSV');
  }

  async exportFullReportPdf() {
    try {
      this.toastService.info('Generating PDF', 'Please wait while the report is being generated...');
      
      const options: PdfOptions = {
        title: 'Plant Registry Comprehensive Report',
        subtitle: `Generated for ${this.filteredSpecies.length} species and ${this.filteredVarieties.length} varieties`,
        orientation: 'landscape',
        includeCharts: true,
        includeTimestamp: true
      };

      await this.exportService.exportToPdf('reports-content', options);
      this.toastService.success('PDF Generated', 'Full plant registry report has been downloaded');
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toastService.error('Export Error', 'Failed to generate PDF report');
    }
  }

  exportCategoryAnalysisPdf() {
    const reportData = {
      summary: {
        totalSpecies: this.totalSpecies,
        totalVarieties: this.totalVarieties,
        uniqueCategories: this.uniqueCategories,
        prioritySpecies: this.prioritySpecies
      },
      details: this.categoryReports.map(report => ({
        category: this.getCategoryDisplayName(report.category),
        speciesCount: report.speciesCount,
        varietiesCount: report.varietiesCount,
        activeSpecies: report.activeSpecies,
        prioritySpecies: report.prioritySpecies,
        marketableSpecies: report.marketableSpecies,
        priorityPercentage: report.speciesCount > 0 ? (report.prioritySpecies / report.speciesCount * 100).toFixed(1) + '%' : '0%'
      }))
    };

    const options: PdfOptions = {
      title: 'Plant Category Analysis Report',
      subtitle: 'Species and varieties breakdown by agricultural categories',
      orientation: 'portrait',
      includeTimestamp: true
    };

    this.exportService.generateStructuredPdf(reportData, options);
    this.toastService.success('PDF Generated', 'Category analysis report has been downloaded');
  }

  clearFilters() {
    this.selectedCategory = '';
    this.selectedFamily = '';
    this.selectedPropagationMethod = '';
    this.showOnlyActive = false;
    this.showOnlyPriority = false;
    this.showOnlyMarketable = false;
    this.searchTerm = '';
    this.applyFilters();
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  getPropagationMethodDisplayName(method: string): string {
    return this.plantService.getPropagationMethodDisplayName(method);
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'FRUIT': 'fas fa-apple-alt',
      'VEGETABLE': 'fas fa-carrot',
      'ORNAMENTAL': 'fas fa-flower',
      'HERB': 'fas fa-leaf',
      'GRAIN': 'fas fa-wheat',
      'LEGUME': 'fas fa-seedling',
      'ROOT': 'fas fa-carrot',
      'TUBER': 'fas fa-circle',
      'SPICE': 'fas fa-pepper-hot',
      'TREE': 'fas fa-tree',
      'SHRUB': 'fas fa-tree',
      'VINE': 'fas fa-vine',
      'OTHER': 'fas fa-leaf'
    };
    return icons[category] || 'fas fa-leaf';
  }

  getPropagationIcon(method: string): string {
    const icons: Record<string, string> = {
      'SEED': 'fas fa-seedling',
      'CUTTING': 'fas fa-cut',
      'GRAFTING': 'fas fa-tree',
      'TISSUE_CULTURE': 'fas fa-flask',
      'LAYERING': 'fas fa-layer-group',
      'DIVISION': 'fas fa-expand-arrows-alt',
      'OTHER': 'fas fa-leaf'
    };
    return icons[method] || 'fas fa-leaf';
  }
}