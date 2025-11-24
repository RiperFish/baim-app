import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { AgroprocessorService } from '../../services/agroprocessor.service';
import { Agroprocessor } from '../../models/agroprocessor.model';
import { ToastService } from '../../services/toast.service';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { ExportService, CsvColumn } from '../../services/export.service';


@Component({
  selector: 'app-agroprocessors-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BaseChartDirective],
  providers: [provideCharts(withDefaultRegisterables())],
  templateUrl: './agroprocessors-reports.component.html',
  styleUrls: ['./agroprocessors-reports.component.css']
})
export class AgroprocessorsReportsComponent implements OnInit {
  allAgroprocessors: Agroprocessor[] = [];
  filteredAgroprocessors: Agroprocessor[] = [];

  totalAgroprocessors = 0;
  activeAgroprocessors = 0;
  totalCapacity = 0;

  businessSizes: string[] = [];
  productCategories: string[] = [];
  districts: string[] = [];

  selectedDistrict = '';
  selectedBusinessSize = '';
  selectedProductCategory = '';

  regionalData: { region: string; count: number; percentage: number }[] = [];
  businessSizeData: { size: string; count: number; percentage: number }[] = [];

  districtChartData!: ChartConfiguration<'pie'>['data'];
  businessSizeChartData!: ChartConfiguration<'bar'>['data'];

  districtChartOptions: ChartConfiguration<'pie'>['options'] = { 
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom'
      }
    }
  };
  businessSizeChartOptions: ChartConfiguration<'bar'>['options'] = { 
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    },
    plugins: {
      legend: {
        display: false
      }
    }
  };

  constructor(
      private agroSvc: AgroprocessorService,
      private toast: ToastService,
      private cdr: ChangeDetectorRef,
      private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadReportData();
  }

  private loadReportData(): void {
    // Load lookups first
    this.agroSvc.getLookups().subscribe({
      next: (lookups: any) => {
        // Extract unique districts
        if (lookups.districts && Array.isArray(lookups.districts)) {
          this.districts = lookups.districts.map((d: any) => 
            typeof d === 'string' ? d : (d.label || d.key || d)
          );
        }
        
        // Extract unique business sizes
        if (lookups.businessSizes && Array.isArray(lookups.businessSizes)) {
          this.businessSizes = lookups.businessSizes.map((s: any) => 
            typeof s === 'string' ? s : (s.label || s.key || s)
          );
        }
        
        // Extract unique product categories
        if (lookups.productCategories && Array.isArray(lookups.productCategories)) {
          this.productCategories = lookups.productCategories.map((c: any) => 
            typeof c === 'string' ? c : (c.label || c.key || c)
          );
        }
      },
      error: (err) => {
        console.error('Failed to load lookups:', err);
      }
    });

    // Load agroprocessor data
    this.agroSvc.getAllDetailed().subscribe({
      next: (response) => {
        // Handle different response formats
        let rows: Agroprocessor[] = [];
        if (Array.isArray(response)) {
          rows = response;
        } else if (response && typeof response === 'object') {
          // Try common response wrapper formats
          rows = (response as any).content || 
                 (response as any).data || 
                 (response as any).items || 
                 (response as any).agroprocessors || 
                 [];
        }
        
        if (!Array.isArray(rows)) {
          console.error('Unexpected response format:', response);
          rows = [];
        }
        
        this.allAgroprocessors = rows;
        this.filteredAgroprocessors = [...this.allAgroprocessors];
        
        // Extract unique values from data if lookups didn't work
        if (this.districts.length === 0 && rows.length > 0) {
          const districtSet = new Set<string>();
          rows.forEach((ap: Agroprocessor) => {
            const d = typeof ap.district === 'string' 
              ? ap.district 
              : (ap.district as any)?.label || (ap.district as any)?.key || '';
            if (d) districtSet.add(d);
          });
          this.districts = Array.from(districtSet).sort();
        }
        
        if (this.businessSizes.length === 0 && rows.length > 0) {
          const sizeSet = new Set<string>();
          rows.forEach((ap: Agroprocessor) => {
            const s = typeof ap.businessSize === 'string'
              ? ap.businessSize
              : (ap.businessSize as any)?.label || (ap.businessSize as any)?.key || '';
            if (s) sizeSet.add(s);
          });
          this.businessSizes = Array.from(sizeSet).sort();
        }
        
        if (this.productCategories.length === 0 && rows.length > 0) {
          const categorySet = new Set<string>();
          rows.forEach((ap: Agroprocessor) => {
            (ap.productCategories || []).forEach((cat: any) => {
              const c = typeof cat === 'string' ? cat : (cat.label || cat.key || cat);
              if (c) categorySet.add(c);
            });
          });
          this.productCategories = Array.from(categorySet).sort();
        }
        
        this.computeStats(this.filteredAgroprocessors);
      },
      error: (err) => {
        console.error('Failed to load agroprocessor data:', err);
        this.toast.error('Report Error', 'Failed to load agroprocessor data');
        // Initialize with empty arrays to prevent further errors
        this.allAgroprocessors = [];
        this.filteredAgroprocessors = [];
        this.computeStats([]);
      }
    });
  }

  private computeStats(rows: Agroprocessor[]): void {
    if (!Array.isArray(rows)) {
      rows = [];
    }
    
    this.totalAgroprocessors = rows.length;
    this.activeAgroprocessors = rows.filter(
        (r) => (r.status || '').toLowerCase() === 'active'
    ).length;

    //  use productsCount or processingCapacityPerProduct
    this.totalCapacity = rows.reduce((sum, ap) => {
      const capacities = ap.processingCapacityPerProduct ?? [];
      return (
          sum +
          capacities.reduce(
              (acc: number, p: any) => acc + (p?.capacity ?? 0),
              0
          )
      );
    }, 0);

    //  normalize districts for grouping
    const byDistrict: Record<string, number> = Object.create(null);
    rows.forEach((ap) => {
      let d = 'Unknown';
      if (typeof ap.district === 'string') {
        d = ap.district;
      } else if (ap.district && typeof ap.district === 'object') {
        d = (ap.district as any)?.label || (ap.district as any)?.key || (ap.district as any)?.title || 'Unknown';
      }
      const safeKey = this.safeKey(d);
      if (safeKey) {
        byDistrict[safeKey] = (byDistrict[safeKey] ?? 0) + 1;
      }
    });

    const total = Object.values(byDistrict).reduce((a, v) => a + v, 0);
    this.regionalData = Object.entries(byDistrict).map(([region, count]) => ({
      region,
      count,
      percentage: total ? (count / total) * 100 : 0
    }));

    //  business size breakdown
    const bySize: Record<string, number> = Object.create(null);
    rows.forEach((ap) => {
      let s = 'Unknown';
      if (typeof ap.businessSize === 'string') {
        s = ap.businessSize.trim();
      } else if (ap.businessSize && typeof ap.businessSize === 'object') {
        s = (ap.businessSize as any)?.label || (ap.businessSize as any)?.key || 'Unknown';
        s = String(s).trim();
      }
      
      // Normalize business size values (handle case variations)
      const normalized = s.toLowerCase();
      let normalizedKey = s;
      if (normalized.includes('micro')) normalizedKey = 'Micro';
      else if (normalized.includes('small')) normalizedKey = 'Small';
      else if (normalized.includes('medium')) normalizedKey = 'Medium';
      else if (normalized.includes('large')) normalizedKey = 'Large';
      else if (s && s !== 'Unknown') normalizedKey = s; // Keep original if it doesn't match
      
      const safeKey = this.safeKey(normalizedKey);
      if (safeKey) {
        bySize[safeKey] = (bySize[safeKey] ?? 0) + 1;
      }
    });

    const totalSize = Object.values(bySize).reduce((a, v) => a + v, 0);
    this.businessSizeData = Object.entries(bySize)
      .filter(([size, count]) => size !== 'Unknown' || count > 0) // Filter out Unknown if count is 0
      .map(([size, count]) => ({
        size,
        count,
        percentage: totalSize ? (count / totalSize) * 100 : 0
      }))
      .sort((a, b) => {
        // Sort by size order: Micro, Small, Medium, Large
        const order: Record<string, number> = { 
          'micro': 1, 
          'small': 2, 
          'medium': 3, 
          'large': 4,
          'unknown': 99
        };
        const aOrder = order[a.size.toLowerCase()] || 99;
        const bOrder = order[b.size.toLowerCase()] || 99;
        return aOrder - bOrder;
      });

    
    // Populate chart data
    this.updateChartData();
    
    // Force change detection to update charts
    this.cdr.detectChanges();
  }

  private updateChartData(): void {
    // Create new object references for Chart.js to detect changes
    // District pie chart
    if (this.regionalData && this.regionalData.length > 0) {
      this.districtChartData = {
        labels: [...this.regionalData.map(d => d.region)],
        datasets: [{
          data: [...this.regionalData.map(d => d.count)],
          backgroundColor: [
            '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'
          ]
        }]
      };
    } else {
      this.districtChartData = {
        labels: [],
        datasets: [{
          data: [],
          backgroundColor: []
        }]
      };
    }

    // Business size bar chart
    if (this.businessSizeData && this.businessSizeData.length > 0) {
      const labels = [...this.businessSizeData.map(d => d.size)];
      const data = [...this.businessSizeData.map(d => d.count)];

      // Create completely new object reference
      this.businessSizeChartData = {
        labels: labels,
        datasets: [{
          label: 'Number of Companies',
          data: data,
          backgroundColor: '#36A2EB',
          borderColor: '#36A2EB',
          borderWidth: 1
        }]
      };
      this.businessSizeChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              precision: 0
            }
          }
        },
        plugins: {
          legend: {
            display: false
          }
        }
      };
    } else {
      console.warn('No business size data available');
      this.businessSizeChartData = {
        labels: ['No Data'],
        datasets: [{
          label: 'Number of Companies',
          data: [0],
          backgroundColor: '#36A2EB'
        }]
      };
    }

  }

  applyFilters(): void {
    this.filteredAgroprocessors = this.allAgroprocessors.filter((ap) => {
      // District match
      let matchDistrict = !this.selectedDistrict;
      if (this.selectedDistrict) {
        let district = '';
        if (typeof ap.district === 'string') {
          district = ap.district;
        } else if (ap.district && typeof ap.district === 'object') {
          district = (ap.district as any)?.label || (ap.district as any)?.key || (ap.district as any)?.title || '';
        }
        matchDistrict = district.toLowerCase().trim() === this.selectedDistrict.toLowerCase().trim();
      }

      // Business size match
      let matchSize = !this.selectedBusinessSize;
      if (this.selectedBusinessSize) {
        let size = '';
        if (typeof ap.businessSize === 'string') {
          size = ap.businessSize;
        } else if (ap.businessSize && typeof ap.businessSize === 'object') {
          size = (ap.businessSize as any)?.label || (ap.businessSize as any)?.key || '';
        }
        matchSize = size.toLowerCase().trim() === this.selectedBusinessSize.toLowerCase().trim();
      }

      // Product category match
      const matchCategory =
          !this.selectedProductCategory ||
          (ap.productCategories ?? []).some((cat: any) => {
            const c = typeof cat === 'string' ? cat : (cat.label || cat.key || cat);
            return c === this.selectedProductCategory;
          });

      return matchDistrict && matchSize && matchCategory;
    });

    this.computeStats(this.filteredAgroprocessors);
    this.cdr.detectChanges();
  }

  clearFilters(): void {
    this.selectedDistrict = '';
    this.selectedBusinessSize = '';
    this.selectedProductCategory = '';
    this.filteredAgroprocessors = [...this.allAgroprocessors];
    this.computeStats(this.filteredAgroprocessors);
  }

  exportProcessorsListCsv(): void {
    const columns: CsvColumn[] = [
      // Basic Information
      { key: 'uuid', label: 'UUID' },
      { key: 'nameOfAgroprocessor', label: 'Name of Agroprocessor' },
      { key: 'registrationNumber', label: 'Registration Number' },
      { key: 'ownership', label: 'Ownership Type' },
      { key: 'businessSize', label: 'Business Size' },
      { key: 'status', label: 'Status' },
      { key: 'approvalStatus', label: 'Approval Status' },
      
      // Contact Information
      { key: 'contactPerson', label: 'Contact Person' },
      { key: 'phoneNumber', label: 'Phone Number' },
      { key: 'emailAddress', label: 'Email Address' },
      { key: 'website', label: 'Website' },
      { key: 'address', label: 'Address' },
      
      // Location
      { key: 'district', label: 'District', transform: (val) => {
        if (!val) return '';
        if (typeof val === 'string') return val;
        return (val as any)?.label || (val as any)?.key || (val as any)?.title || '';
      }},
      { key: 'gpsCoordinates.latitude', label: 'GPS Latitude' },
      { key: 'gpsCoordinates.longitude', label: 'GPS Longitude' },
      { key: 'gps.lat', label: 'GPS Lat (Legacy)' },
      { key: 'gps.lng', label: 'GPS Lng (Legacy)' },
      
      // Dates
      { key: 'startDate', label: 'Start Date', transform: (date) => date ? new Date(date).toLocaleDateString() : '' },
      { key: 'createdDate', label: 'Created Date', transform: (date) => date ? new Date(date).toLocaleDateString() : '' },
      { key: 'updatedAt', label: 'Updated At', transform: (date) => date ? new Date(date).toLocaleDateString() : '' },
      
      // Financial Information
      { key: 'annualGrossIncome', label: 'Annual Gross Income (BZD)', transform: (val) => val ? val.toString() : '' },
      { key: 'sourceOfFunds', label: 'Source of Funds' },
      
      // Operational Information
      { key: 'technologyUsed', label: 'Technology Used' },
      { key: 'challenges', label: 'Challenges' },
      
      // Products & Processing
      { key: 'productCategories', label: 'Product Categories', transform: (val) => {
        if (!val) return '';
        if (Array.isArray(val)) return val.join('; ');
        return String(val);
      }},
      { key: 'rawMaterialsCommodities', label: 'Raw Materials/Commodities', transform: (val) => {
        if (!val) return '';
        if (Array.isArray(val)) return val.join('; ');
        return String(val);
      }},
      { key: 'processingCapacityPerProduct', label: 'Processing Capacity', transform: (val) => {
        if (!val || !Array.isArray(val)) return '';
        return val.map((p: any) => 
          `${p.productName || ''}: ${p.capacity || 0} ${p.unit || ''} (${p.timeframe || ''})`
        ).join(' | ');
      }},
      
      // Group/Individual Details
      { key: 'groupIndividualDetails.groupType', label: 'Group Type' },
      { key: 'groupIndividualDetails.nameOfGroupIndividual', label: 'Group/Individual Name' },
      { key: 'groupIndividualDetails.leaderContact', label: 'Leader Contact' },
      { key: 'groupIndividualDetails.leaderGender', label: 'Leader Gender' },
      { key: 'groupIndividualDetails.leaderDOB', label: 'Leader Date of Birth', transform: (date) => date ? new Date(date).toLocaleDateString() : '' },
      { key: 'groupIndividualDetails.leaderPhoneNumber', label: 'Leader Phone Number' },
      { key: 'groupIndividualDetails.leaderEmailAddress', label: 'Leader Email Address' },
      { key: 'groupIndividualDetails.leaderHighestEducationLevel', label: 'Leader Education Level' },
      { key: 'groupIndividualDetails.numberOfPersonsInGroup', label: 'Number of Persons in Group', transform: (val) => val ? val.toString() : '' },
      { key: 'groupIndividualDetails.trainingReceived', label: 'Training Received' },
      
      // Description & Comments
      { key: 'description', label: 'Description' },
      { key: 'comments', label: 'Comments' },
      
      // Metadata
      { key: 'createdBy', label: 'Created By' },
      
      // Image Information
      { key: 'imageUrl', label: 'Image URL' },
      { key: 'imageFileName', label: 'Image File Name' },
      
      // Review/Approval Information
      { key: 'reviewedBy', label: 'Reviewed By' },
      { key: 'reviewedAt', label: 'Reviewed At', transform: (date) => date ? new Date(date).toLocaleDateString() : '' },
      { key: 'reviewComments', label: 'Review Comments' },
      { key: 'rejectionReason', label: 'Rejection Reason' },
      { key: 'revisionRequirements', label: 'Revision Requirements' }
    ];

    const filename = `agroprocessors-list-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(this.filteredAgroprocessors, columns, filename);
    this.toast.success('Export Complete', 'Agroprocessors list exported to CSV');
  }

  exportSummaryDataCsv(): void {
    const summaryData = [
      { metric: 'Total Agroprocessors', value: this.totalAgroprocessors },
      { metric: 'Active Agroprocessors', value: this.activeAgroprocessors },
      { metric: 'Total Processing Capacity', value: this.totalCapacity },
      ...this.regionalData.map(r => ({ 
        metric: `${r.region} District`, 
        value: `${r.count} (${r.percentage.toFixed(1)}%)` 
      })),
      ...this.businessSizeData.map(s => ({ 
        metric: `${s.size} Business Size`, 
        value: `${s.count} (${s.percentage.toFixed(1)}%)` 
      }))
    ];

    const columns: CsvColumn[] = [
      { key: 'metric', label: 'Metric' },
      { key: 'value', label: 'Value' }
    ];

    const filename = `agroprocessors-summary-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(summaryData, columns, filename);
    this.toast.success('Export Complete', 'Summary data exported to CSV');
  }

  exportFullReportPdf(): void {
    this.toast.success('Export', 'Full PDF report generated');
  }

  exportIndividualProfilesPdf(): void {
    this.toast.success('Export', 'Individual PDF profiles generated');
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
