import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { NurseryService } from '../../services/nursery.service';
import { Nursery } from '../../models/nursery.model';
import { ExportService, CsvColumn, PdfOptions } from '../../services/export.service';
import { ToastService } from '../../services/toast.service';

interface PlantAvailabilityReport {
  plantType: string;
  nurseryCount: number;
  totalQuantity: number;
  districts: string[];
}

interface ReportingView {
  title: string;
  description: string;
  count: number;
  nurseries: Nursery[];
}

@Component({
  selector: 'app-nursery-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BaseChartDirective],
  templateUrl: './nursery-reports.component.html',
  styleUrls: ['./nursery-reports.component.css']
})
export class NurseryReportsComponent implements OnInit {
  // Statistics
  totalNurseries = 0;
  activeNurseries = 0;
  totalPlantSpecies = 0;
  totalPlantVarieties = 0;
  totalAcreage = 0;
  averageSize = 0;
  
  // Data arrays
  allNurseries: Nursery[] = [];
  filteredNurseries: Nursery[] = [];
  regionalData: Array<{region: string, count: number, percentage: number}> = [];
  plantAvailabilityReports: PlantAvailabilityReport[] = [];
  reportingViews: ReportingView[] = [];
  ownershipData: Array<{type: string, count: number, percentage: number}> = [];
  scaleData: Array<{scale: string, count: number, percentage: number}> = [];
  
  // Filter controls
  selectedDistrict = '';
  selectedOwnershipType = '';
  selectedScale = '';
  selectedActivityStatus = '';
  selectedPlantType = '';
  searchTerm = '';
  
  // Filter options
  districts = ['Belize', 'Cayo', 'Corozal', 'Orange Walk', 'Stann Creek', 'Toledo'];
  ownershipTypes = ['Private', 'Public', 'Cooperative'];
  scales = ['Home', 'Commercial'];
  activityStatuses = ['active', 'inactive', 'pending'];
  plantTypes: string[] = [];
  
  // Chart data
  districtChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  scaleChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  ownershipChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  productionMethodsChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  plantTypesChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  
  // Chart options
  districtChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Nurseries by District',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  scaleChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Nurseries by Scale',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  ownershipChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Nurseries by Ownership Type',
        font: { size: 14, weight: 'bold' }
      },
      legend: { display: false }
    },
    scales: {
      y: { 
        beginAtZero: true, 
        title: { display: true, text: 'Number of Nurseries' }
      }
    }
  };

  productionMethodsChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Production Methods Usage',
        font: { size: 14, weight: 'bold' }
      },
      legend: { 
        position: 'bottom',
        labels: { font: { size: 12 } }
      }
    }
  };

  plantTypesChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { 
        display: true, 
        text: 'Plant Types Distribution',
        font: { size: 14, weight: 'bold' }
      },
      legend: { display: false }
    },
    scales: {
      y: { 
        beginAtZero: true, 
        title: { display: true, text: 'Number of Nurseries' }
      }
    }
  };

  constructor(
    private nurseryService: NurseryService,
    private exportService: ExportService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    this.loadReportsData();
  }

  loadReportsData() {
    this.nurseryService.getAll().subscribe(nurseries => {
      this.allNurseries = nurseries;
      this.extractPlantTypes();
      this.applyFilters();
    });
  }

  private extractPlantTypes() {
    const plantTypeSet = new Set<string>();
    this.allNurseries.forEach(nursery => {
      nursery.producedPlants.forEach(plant => {
        plantTypeSet.add(plant.plantType);
      });
    });
    this.plantTypes = Array.from(plantTypeSet).sort();
  }

  applyFilters() {
    this.filteredNurseries = this.allNurseries.filter(nursery => {
      const districtName = this.getDistrictName(nursery.district);
      const districtMatch = !this.selectedDistrict || districtName === this.selectedDistrict;
      const ownershipMatch = !this.selectedOwnershipType || nursery.ownershipType === this.selectedOwnershipType;
      const scaleMatch = !this.selectedScale || nursery.scale === this.selectedScale;
      const activityMatch = !this.selectedActivityStatus || nursery.status === this.selectedActivityStatus;
      const plantTypeMatch = !this.selectedPlantType || 
        nursery.producedPlants.some(plant => plant.plantType === this.selectedPlantType);
      const searchMatch = !this.searchTerm || 
        nursery.nameOfNursery.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        nursery.ownerOperatorName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        nursery.producedPlants.some(plant => 
          plant.plantName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
          plant.plantVariety.toLowerCase().includes(this.searchTerm.toLowerCase())
        );
      
      return districtMatch && ownershipMatch && scaleMatch && activityMatch && plantTypeMatch && searchMatch;
    });

    this.calculateStatistics();
    this.generateReportingViews();
    this.loadChartData();
  }

  calculateStatistics() {
    this.totalNurseries = this.filteredNurseries.length;
    this.activeNurseries = this.filteredNurseries.filter(n => n.status === 'active').length;
    this.totalAcreage = this.filteredNurseries.reduce((sum, n) => sum + (n.sizeAcreage || 0), 0);
    this.averageSize = this.totalNurseries > 0 ? this.totalAcreage / this.totalNurseries : 0;

    // Calculate unique plant species and varieties
    const speciesSet = new Set<string>();
    const varietiesSet = new Set<string>();
    this.filteredNurseries.forEach(nursery => {
      nursery.producedPlants.forEach(plant => {
        speciesSet.add(plant.plantName);
        varietiesSet.add(`${plant.plantName}-${plant.plantVariety}`);
      });
    });
    this.totalPlantSpecies = speciesSet.size;
    this.totalPlantVarieties = varietiesSet.size;

    // Regional data
    const districtCounts = this.filteredNurseries.reduce((acc, nursery) => {
      const districtName = this.getDistrictName(nursery.district);
      const safeDistrictKey = districtName ? this.safeKey(districtName) : null;
      if (safeDistrictKey) {
        acc[safeDistrictKey] = (acc[safeDistrictKey] || 0) + 1;
      }
      return acc;
    }, Object.create(null) as Record<string, number>);

    this.regionalData = Object.entries(districtCounts).map(([region, count]) => ({
      region,
      count,
      percentage: (count / this.totalNurseries) * 100
    }));

    // Ownership data
    const ownershipCounts = this.filteredNurseries.reduce((acc, nursery) => {
      const safeKey = this.safeKey(nursery.ownershipType);
      if (safeKey) {
        acc[safeKey] = (acc[safeKey] || 0) + 1;
      }
      return acc;
    }, Object.create(null) as Record<string, number>);

    this.ownershipData = Object.entries(ownershipCounts).map(([type, count]) => ({
      type,
      count,
      percentage: (count / this.totalNurseries) * 100
    }));

    // Scale data
    const scaleCounts = this.filteredNurseries.reduce((acc, nursery) => {
      const safeKey = this.safeKey(nursery.scale);
      if (safeKey) {
        acc[safeKey] = (acc[safeKey] || 0) + 1;
      }
      return acc;
    }, Object.create(null) as Record<string, number>);

    this.scaleData = Object.entries(scaleCounts).map(([scale, count]) => ({
      scale,
      count,
      percentage: (count / this.totalNurseries) * 100
    }));

    // Plant availability reports
    this.calculatePlantAvailability();
  }

  private calculatePlantAvailability() {
    const plantTypeData = this.filteredNurseries.reduce((acc, nursery) => {
      nursery.producedPlants.forEach(plant => {
        const safeKey = this.safeKey(plant.plantType);
        if (!safeKey) return; // Skip if key is invalid or dangerous
        
        if (!acc[safeKey]) {
          acc[safeKey] = {
            nurseries: new Set<string>(),
            totalQuantity: 0,
            districts: new Set<string>()
          };
        }
        acc[safeKey].nurseries.add(nursery.uuid);
        acc[safeKey].totalQuantity += plant.quantity || 0;
        const districtName = this.getDistrictName(nursery.district);
        if (districtName) {
          acc[safeKey].districts.add(districtName);
        }
      });
      return acc;
    }, Object.create(null) as Record<string, { nurseries: Set<string>, totalQuantity: number, districts: Set<string> }>);

    this.plantAvailabilityReports = Object.entries(plantTypeData).map(([plantType, data]) => ({
      plantType,
      nurseryCount: data.nurseries.size,
      totalQuantity: data.totalQuantity,
      districts: Array.from(data.districts)
    }));
  }

  generateReportingViews() {
    this.reportingViews = [
      {
        title: 'Grafted Fruit Trees in Stann Creek',
        description: 'Nurseries producing grafted fruit trees in Stann Creek district',
        count: 0,
        nurseries: []
      },
      {
        title: 'Commercial Scale Nurseries',
        description: 'Large-scale commercial nursery operations',
        count: 0,
        nurseries: []
      },
      {
        title: 'Organic Certified Nurseries',
        description: 'Nurseries with organic certification',
        count: 0,
        nurseries: []
      },
      {
        title: 'Year-round Plant Producers',
        description: 'Nurseries with year-round plant availability',
        count: 0,
        nurseries: []
      }
    ];

    // Calculate reporting views
    this.reportingViews[0].nurseries = this.filteredNurseries.filter(nursery => 
      this.getDistrictName(nursery.district) === 'Stann Creek' &&
      nursery.producedPlants.some(plant => 
        plant.plantType.toLowerCase().includes('fruit') &&
        plant.sourceOfPlantingMaterial && plant.sourceOfPlantingMaterial.some(source => source.toLowerCase().includes('graft'))
      )
    );
    this.reportingViews[0].count = this.reportingViews[0].nurseries.length;

    this.reportingViews[1].nurseries = this.filteredNurseries.filter(nursery => 
      nursery.scale === 'Commercial'
    );
    this.reportingViews[1].count = this.reportingViews[1].nurseries.length;

    this.reportingViews[2].nurseries = this.filteredNurseries.filter(nursery => 
      // Since certifications property doesn't exist on Nursery model, 
      // Filter based on other criteria for now
      nursery.scale === 'Commercial' && nursery.ownershipType === 'Cooperative'
    );
    this.reportingViews[2].count = this.reportingViews[2].nurseries.length;

    this.reportingViews[3].nurseries = this.filteredNurseries.filter(nursery => 
      nursery.producedPlants.some(plant => plant.availability === 'Year-round')
    );
    this.reportingViews[3].count = this.reportingViews[3].nurseries.length;
  }

  loadChartData() {
    // District chart
    this.districtChartData = {
      labels: this.regionalData.map(r => r.region),
      datasets: [{
        data: this.regionalData.map(r => r.count),
        backgroundColor: [
          '#7cb342', '#4caf50', '#8bc34a', '#689f38', '#558b2f', '#33691e'
        ],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };

    // Scale chart
    this.scaleChartData = {
      labels: this.scaleData.map(s => s.scale),
      datasets: [{
        data: this.scaleData.map(s => s.count),
        backgroundColor: ['#4caf50', '#2196f3'],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };

    // Ownership chart
    this.ownershipChartData = {
      labels: this.ownershipData.map(o => o.type),
      datasets: [{
        data: this.ownershipData.map(o => o.count),
        backgroundColor: '#ff9800',
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };

    // Production methods chart
    const allMethods = this.filteredNurseries.flatMap(n => n.plantMaterialProduction);
    const methodCounts = allMethods.reduce((acc, method) => {
      const safeKey = this.safeKey(method);
      if (safeKey) {
        acc[safeKey] = (acc[safeKey] || 0) + 1;
      }
      return acc;
    }, Object.create(null) as Record<string, number>);

    const methodEntries = Object.entries(methodCounts);
    this.productionMethodsChartData = {
      labels: methodEntries.map(([name]) => name),
      datasets: [{
        data: methodEntries.map(([, count]) => count),
        backgroundColor: [
          '#ff9800', '#9c27b0', '#f44336', '#00bcd4', '#8bc34a', '#ff5722'
        ],
        borderColor: '#ffffff',
        borderWidth: 3
      }]
    };

    // Plant types chart
    const plantTypeCounts = this.filteredNurseries.reduce((acc, nursery) => {
      nursery.producedPlants.forEach(plant => {
        const safeKey = this.safeKey(plant.plantType);
        if (safeKey) {
          acc[safeKey] = (acc[safeKey] || 0) + 1;
        }
      });
      return acc;
    }, Object.create(null) as Record<string, number>);

    const plantTypeEntries = Object.entries(plantTypeCounts).slice(0, 10);
    this.plantTypesChartData = {
      labels: plantTypeEntries.map(([name]) => name),
      datasets: [{
        data: plantTypeEntries.map(([, count]) => count),
        backgroundColor: '#2196f3',
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    };
  }

  // Export Methods
  exportFilteredListCsv() {
    const columns: CsvColumn[] = [
      { key: 'nameOfNursery', label: 'Nursery Name' },
      { key: 'ownerOperatorName', label: 'Owner/Operator' },
      { key: 'contactPerson', label: 'Contact Person' },
      { key: 'phoneNumber', label: 'Phone' },
      { key: 'emailAddress', label: 'Email' },
      { key: 'district', label: 'District' },
      { key: 'scale', label: 'Scale' },
      { key: 'ownershipType', label: 'Ownership Type' },
      { key: 'status', label: 'Status' },
      { key: 'sizeAcreage', label: 'Size (Acres)', transform: (val) => val ? val.toString() : '' },
      { key: 'startDate', label: 'Start Date', transform: (date) => date ? new Date(date).toLocaleDateString() : '' }
    ];

    const filename = `nurseries-filtered-list-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(this.filteredNurseries, columns, filename);
    this.toastService.success('Export Complete', 'Filtered nurseries list exported to CSV');
  }

  exportSummaryCsv() {
    const summaryData = [
      { metric: 'Total Nurseries', value: this.totalNurseries },
      { metric: 'Active Nurseries', value: this.activeNurseries },
      { metric: 'Total Plant Species', value: this.totalPlantSpecies },
      { metric: 'Total Plant Varieties', value: this.totalPlantVarieties },
      { metric: 'Total Acreage', value: this.totalAcreage.toFixed(1) },
      { metric: 'Average Size (Acres)', value: this.averageSize.toFixed(1) },
      ...this.regionalData.map(r => ({ metric: `${r.region} District`, value: r.count })),
      ...this.ownershipData.map(o => ({ metric: `${o.type} Ownership`, value: o.count })),
      ...this.scaleData.map(s => ({ metric: `${s.scale} Scale`, value: s.count })),
      ...this.plantAvailabilityReports.map(p => ({ metric: `${p.plantType} Nurseries`, value: p.nurseryCount }))
    ];

    const columns: CsvColumn[] = [
      { key: 'metric', label: 'Metric' },
      { key: 'value', label: 'Value' }
    ];

    const filename = `nurseries-summary-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(summaryData, columns, filename);
    this.toastService.success('Export Complete', 'Summary data exported to CSV');
  }

  async exportFullReportPdf() {
    try {
      this.toastService.info('Generating PDF', 'Please wait while the report is being generated...');
      
      const options: PdfOptions = {
        title: 'Nurseries Comprehensive Report',
        subtitle: `Generated for ${this.filteredNurseries.length} nurseries`,
        orientation: 'landscape',
        includeCharts: true,
        includeTimestamp: true
      };

      await this.exportService.exportToPdf('reports-content', options);
      this.toastService.success('PDF Generated', 'Full nurseries report has been downloaded');
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toastService.error('Export Error', 'Failed to generate PDF report');
    }
  }

  exportPlantAvailabilityPdf() {
    const reportData = {
      summary: {
        totalNurseries: this.totalNurseries,
        activeNurseries: this.activeNurseries,
        totalPlantSpecies: this.totalPlantSpecies,
        totalPlantVarieties: this.totalPlantVarieties,
        totalAcreage: this.totalAcreage
      },
      details: this.plantAvailabilityReports.map(report => ({
        plantType: report.plantType,
        nurseryCount: report.nurseryCount,
        totalQuantity: report.totalQuantity,
        districts: report.districts.join(', '),
        availability: 'Available'
      }))
    };

    const options: PdfOptions = {
      title: 'Plant Availability Report',
      subtitle: 'Seedling distribution and availability analysis',
      orientation: 'portrait',
      includeTimestamp: true
    };

    this.exportService.generateStructuredPdf(reportData, options);
    this.toastService.success('PDF Generated', 'Plant availability report has been downloaded');
  }

  exportViewCsv(view: ReportingView) {
    const columns: CsvColumn[] = [
      { key: 'nameOfNursery', label: 'Nursery Name' },
      { key: 'ownerOperatorName', label: 'Owner/Operator' },
      { key: 'district', label: 'District' },
      { key: 'scale', label: 'Scale' },
      { key: 'ownershipType', label: 'Ownership Type' },
      { key: 'sizeAcreage', label: 'Size (Acres)' },
      { key: 'phoneNumber', label: 'Phone' },
      { key: 'emailAddress', label: 'Email' }
    ];

    const filename = `${view.title.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(view.nurseries, columns, filename);
    this.toastService.success('Export Complete', `${view.title} exported to CSV`);
  }

  clearFilters() {
    this.selectedDistrict = '';
    this.selectedOwnershipType = '';
    this.selectedScale = '';
    this.selectedActivityStatus = '';
    this.selectedPlantType = '';
    this.searchTerm = '';
    this.applyFilters();
  }

  getPlantTypeIcon(plantType: string): string {
    const icons: Record<string, string> = {
      'Fruit Tree': 'fas fa-apple-alt',
      'Vegetable': 'fas fa-carrot',
      'Ornamental': 'fas fa-flower',
      'Forest Tree': 'fas fa-tree',
      'Palm Tree': 'fas fa-tree',
      'Herb': 'fas fa-leaf'
    };
    return icons[plantType] || 'fas fa-seedling';
  }

  getOwnershipIcon(ownership: string): string {
    const icons: Record<string, string> = {
      'Private': 'fas fa-user',
      'Public': 'fas fa-building',
      'Cooperative': 'fas fa-users'
    };
    return icons[ownership] || 'fas fa-building';
  }

  // Helper method to extract district name from string or object
  getDistrictName(district: any): string | null {
    if (!district) return null;
    if (typeof district === 'string') return district;
    if (typeof district === 'object') {
      return district.title || district.name || district.code || null;
    }
    return null;
  }

  /**
   * Safely validates and sanitizes a key to prevent prototype pollution.
   * Returns null if the key is dangerous or invalid.
   */
  private safeKey(key: any): string | null {
    if (!key || typeof key !== 'string') return null;
    const trimmed = key.trim();
    if (!trimmed) return null;
    
    // Reject dangerous prototype properties
    const dangerous = ['__proto__', 'constructor', 'prototype'];
    if (dangerous.includes(trimmed.toLowerCase())) {
      console.warn(`Rejected dangerous key: ${trimmed}`);
      return null;
    }
    
    return trimmed;
  }
}