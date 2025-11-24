import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

// Standalone directive from ng2-charts (no NgModule)
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';

import { CostOfProductionService } from '../../services/cost-of-production.service';
import { CostOfProduction } from '../../models/cost-of-production.model';

type TimeSeriesPoint = {
  period: string;
  recordCount: number;
  averageCostPerUnit: number;
  averageCostPerAcre: number;
};

type BreakdownItem = {
  name: string;
  recordCount: number;
  averageCostPerUnit: number;
};

type ComparisonItem = {
  category: string;
  recordCount: number;
  averageCostPerUnit: number;
  averageCostPerAcre: number;
};

@Component({
  selector: 'app-cost-of-production-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, BaseChartDirective],
  templateUrl: './cost-of-production-reports.component.html',
  styleUrls: ['./cost-of-production-reports.component.css'],
})
export class CostOfProductionReportsComponent implements OnInit {
  // Raw + filtered
  allRecords: CostOfProduction[] = [];
  filteredRecords: CostOfProduction[] = [];

  // Summary figures
  totalRecords = 0;
  validatedRecords = 0;
  averageCostPerUnit = 0;
  averageCostPerAcre = 0;

  // Filters (ngModel)
  selectedCommodity = '';
  selectedDistrict = '';
  selectedSeason = '';
  selectedProductionSystem = '';
  selectedFarmSizeCategory = '';
  selectedStatus = '';
  selectedApprovalStatus = '';
  dateFrom = '';
  dateTo = '';

  // Filter options (extracted from data)
  commodities: string[] = [];
  districts: string[] = [];
  seasons: string[] = [];
  productionSystems: string[] = [];
  farmSizeCategories: string[] = [];
  statuses: string[] = [];
  approvalStatuses: string[] = [];

  // Data used for lists/exports
  timeSeriesData: TimeSeriesPoint[] = [];
  commodityData: BreakdownItem[] = [];
  farmSizeComparison: ComparisonItem[] = [];
  productionSystemComparison: ComparisonItem[] = [];

  // Fullscreen chart state
  fullscreenChart: string | null = null;

  // -------------------- Charts (typed with literal 'type') --------------------
  // Time series (line)
  timeSeriesType: ChartConfiguration<'line'>['type'] = 'line';
  timeSeriesChartData: ChartConfiguration<'line'>['data'] = { labels: [], datasets: [] };
  timeSeriesChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: { 
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { display: false } }
    },
  };

  // Farm size (bar)
  farmSizeType: ChartConfiguration<'bar'>['type'] = 'bar';
  farmSizeChartData: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
  farmSizeChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: { 
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { display: false } }
    },
  };

  // Production system (bar)
  productionSystemType: ChartConfiguration<'bar'>['type'] = 'bar';
  productionSystemChartData: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
  productionSystemChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: { 
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { display: false } }
    },
  };

  // Commodity (pie)
  commodityType: ChartConfiguration<'pie'>['type'] = 'pie';
  commodityChartData: ChartConfiguration<'pie'>['data'] = { labels: [], datasets: [] };
  commodityChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
  };

  // District (doughnut)
  districtType: ChartConfiguration<'doughnut'>['type'] = 'doughnut';
  districtChartData: ChartConfiguration<'doughnut'>['data'] = { labels: [], datasets: [] };
  districtChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
  };

  constructor(private copService: CostOfProductionService) {}

  // Fullscreen chart methods
  openFullscreen(chartId: string): void {
    this.fullscreenChart = chartId;
  }

  closeFullscreen(): void {
    this.fullscreenChart = null;
  }

  ngOnInit(): void {
    this.loadLookups();
    this.loadRecords();
  }

  private loadLookups(): void {
    this.copService.lookups().subscribe({
      next: (lu: any) => {
        // Commodities - extract names from Ref objects
        this.commodities = (lu.commodities || []).map((c: any) => c.name || c.label || '').filter(Boolean).sort();

        // Districts - extract names from Ref objects
        this.districts = (lu.districts || []).map((d: any) => d.name || d.title || d.label || '').filter(Boolean).sort();

        // Seasons - already strings from backend
        this.seasons = (lu.seasons || []).map((s: string) => s).filter(Boolean).sort();

        // Production Systems - already strings from backend
        this.productionSystems = (lu.productionSystems || []).map((s: string) => s).filter(Boolean).sort();

        // Farm Size Categories - already strings from backend
        this.farmSizeCategories = (lu.farmSizeCategories || []).map((c: string) => c).filter(Boolean).sort();

        // Statuses - check if available from backend, otherwise will extract from records
        if (lu.statuses && Array.isArray(lu.statuses) && lu.statuses.length > 0) {
          this.statuses = lu.statuses.map((s: string) => s).filter(Boolean).sort();
        }

        // Approval Statuses - check if available from backend, otherwise will extract from records
        if (lu.approvalStatuses && Array.isArray(lu.approvalStatuses) && lu.approvalStatuses.length > 0) {
          this.approvalStatuses = lu.approvalStatuses.map((s: string) => s).filter(Boolean).sort();
        }
      },
      error: (err) => {
        console.error('Failed to load COP lookups:', err);
        // If lookups fail, we'll extract from records as fallback
      }
    });
  }

  private loadRecords(): void {
    this.copService.getAllCopRecords().subscribe({
      next: (records) => {
        this.allRecords = Array.isArray(records) ? records : [];
        this.filteredRecords = [...this.allRecords];

        // Only extract statuses from records if not already loaded from lookups
        // (fallback if lookups didn't provide statuses)
        if (this.statuses.length === 0) {
          const statusSet = new Set(
              this.allRecords.map(r => r.status).filter(Boolean) as string[]
          );
          this.statuses = Array.from(statusSet).sort();
        }

        // If lookups failed or didn't provide values, extract from records as fallback
        if (this.commodities.length === 0) {
          const commodityNames = new Set(
              this.allRecords.map(r => r.commodity?.name || '').filter(Boolean)
          );
          this.commodities = Array.from(commodityNames).sort();
        }

        if (this.districts.length === 0) {
          const districtNames = new Set<string>();
          this.allRecords.forEach(r => {
            if (r.district) {
              if (typeof r.district === 'string') {
                districtNames.add(r.district);
              } else if (typeof r.district === 'object') {
                const name = (r.district as any)?.name || (r.district as any)?.title || (r.district as any)?.label || '';
                if (name) districtNames.add(name);
              }
            }
            if (r.districtName) {
              districtNames.add(r.districtName);
            }
          });
          this.districts = Array.from(districtNames).sort();
        }

        if (this.seasons.length === 0) {
          const seasonSet = new Set(
              this.allRecords.map(r => r.season).filter(Boolean) as string[]
          );
          this.seasons = Array.from(seasonSet).sort();
        }

        if (this.productionSystems.length === 0) {
          const systemSet = new Set(
              this.allRecords.map(r => r.productionSystem).filter(Boolean) as string[]
          );
          this.productionSystems = Array.from(systemSet).sort();
        }

        if (this.farmSizeCategories.length === 0) {
          const categorySet = new Set(
              this.allRecords.map(r => r.farmSizeCategory).filter(Boolean) as string[]
          );
          this.farmSizeCategories = Array.from(categorySet).sort();
        }

        // Extract approval statuses from records
        if (this.approvalStatuses.length === 0) {
          const approvalStatusSet = new Set(
              this.allRecords.map(r => r.approvalStatus).filter(Boolean) as string[]
          );
          this.approvalStatuses = Array.from(approvalStatusSet).sort();
        }

        this.refreshAll();
      },
      error: () => {
        this.allRecords = [];
        this.filteredRecords = [];
        this.refreshAll();
      },
    });
  }

  // -------------------- Filtering --------------------
  /**
   * Normalizes enum values to uppercase with underscores for consistent comparison
   */
  private normalizeEnumValue(value: string): string {
    if (!value) return '';
    return value.toString().trim().replace(/\s+/g, '_').replace(/-/g, '_').toUpperCase();
  }

  applyFilters(): void {
    const fromDate = this.dateFrom ? new Date(this.dateFrom + 'T00:00:00') : null;
    const toDate = this.dateTo ? new Date(this.dateTo + 'T23:59:59') : null;

    this.filteredRecords = this.allRecords.filter(record => {
      // Commodity filter
      if (this.selectedCommodity) {
        const commodityName = record.commodity?.name || '';
        if (commodityName !== this.selectedCommodity) return false;
      }

      // District filter (handle both string and object)
      if (this.selectedDistrict) {
        let districtName = '';
        if (typeof record.district === 'string') {
          districtName = record.district;
        } else if (record.district && typeof record.district === 'object') {
          districtName = (record.district as any)?.name || 
                        (record.district as any)?.title || 
                        (record.district as any)?.label || '';
        }
        // Also check districtName field
        if (!districtName && record.districtName) {
          districtName = record.districtName;
        }
        if (districtName.toLowerCase().trim() !== this.selectedDistrict.toLowerCase().trim()) {
          return false;
        }
      }

      // Season filter (normalized comparison)
      if (this.selectedSeason) {
        const recordSeason = this.normalizeEnumValue(record.season || '');
        const selectedSeason = this.normalizeEnumValue(this.selectedSeason);
        if (recordSeason !== selectedSeason) {
          return false;
        }
      }

      // Production system filter (normalized comparison)
      if (this.selectedProductionSystem) {
        const recordSystem = this.normalizeEnumValue(record.productionSystem || '');
        const selectedSystem = this.normalizeEnumValue(this.selectedProductionSystem);
        if (recordSystem !== selectedSystem) {
          return false;
        }
      }

      // Farm size category filter (normalized comparison)
      if (this.selectedFarmSizeCategory) {
        const recordCategory = this.normalizeEnumValue(record.farmSizeCategory || '');
        const selectedCategory = this.normalizeEnumValue(this.selectedFarmSizeCategory);
        if (recordCategory !== selectedCategory) {
          return false;
        }
      }

      // Status filter (case-insensitive)
      if (this.selectedStatus) {
        const recordStatus = (record.status || '').toString().trim();
        if (recordStatus.toLowerCase() !== this.selectedStatus.toLowerCase().trim()) {
          return false;
        }
      }

      // Approval Status filter (case-insensitive)
      if (this.selectedApprovalStatus) {
        const recordApprovalStatus = (record.approvalStatus || '').toString().trim();
        if (recordApprovalStatus.toLowerCase() !== this.selectedApprovalStatus.toLowerCase().trim()) {
          return false;
        }
      }

      // Date filter
      if (fromDate || toDate) {
        const testDate = record.testDate ? new Date(record.testDate) : null;
        if (!testDate || isNaN(testDate.getTime())) {
          // If no valid test date and date filter is active, exclude the record
          if (fromDate || toDate) return false;
        } else {
          if (fromDate && testDate < fromDate) return false;
          if (toDate && testDate > toDate) return false;
        }
      }

      return true;
    });

    this.refreshAll();
  }

  clearFilters(): void {
    this.selectedCommodity = '';
    this.selectedDistrict = '';
    this.selectedSeason = '';
    this.selectedProductionSystem = '';
    this.selectedFarmSizeCategory = '';
    this.selectedStatus = '';
    this.selectedApprovalStatus = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.filteredRecords = [...this.allRecords];
    this.refreshAll();
  }

  // -------------------- Recompute everything --------------------
  private refreshAll(): void {
    this.computeSummary();
    this.buildTimeSeries();
    this.buildCommodityBreakdown();
    this.buildFarmSizeComparison();
    this.buildProductionSystemComparison();
    this.buildDistrictChart();
  }

  private valueOrZero(n?: number): number {
    return typeof n === 'number' && Number.isFinite(n) ? n : 0;
  }

  private computeSummary(): void {
    this.totalRecords = this.filteredRecords.length;
    this.validatedRecords = this.filteredRecords.filter(r => r.approvalStatus === 'approved').length;

    if (this.totalRecords === 0) {
      this.averageCostPerUnit = 0;
      this.averageCostPerAcre = 0;
      return;
    }

    const totalCpu = this.filteredRecords.reduce((sum, r) => sum + this.valueOrZero(r.costPerUnit), 0);
    const totalCpa = this.filteredRecords.reduce((sum, r) => sum + this.valueOrZero(r.costPerAcre), 0);

    this.averageCostPerUnit = totalCpu / this.totalRecords;
    this.averageCostPerAcre = totalCpa / this.totalRecords;
  }

  private quarterKey(d: Date): string {
    const y = d.getFullYear();
    const q = Math.floor(d.getMonth() / 3) + 1;
    return `${y} Q${q}`;
  }

  private buildTimeSeries(): void {
    const buckets = new Map<string, CostOfProduction[]>();

    for (const r of this.filteredRecords) {
      if (!r.testDate) continue;
      const d = new Date(r.testDate);
      if (isNaN(d.getTime())) continue;
      const key = this.quarterKey(d);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(r);
    }

    const sortedKeys = Array.from(buckets.keys()).sort((a, b) => {
      const [ay, aq] = a.split(' Q').map(Number);
      const [by, bq] = b.split(' Q').map(Number);
      return ay !== by ? ay - by : aq - bq;
    });

    this.timeSeriesData = sortedKeys.map(period => {
      const arr = buckets.get(period)!;
      const rc = arr.length || 0;
      const cpuSum = arr.reduce((s, r) => s + this.valueOrZero(r.costPerUnit), 0);
      const cpaSum = arr.reduce((s, r) => s + this.valueOrZero(r.costPerAcre), 0);

      return {
        period,
        recordCount: rc,
        averageCostPerUnit: rc ? cpuSum / rc : 0,
        averageCostPerAcre: rc ? cpaSum / rc : 0,
      };
    });

    this.timeSeriesChartData = {
      labels: this.timeSeriesData.map(d => d.period),
      datasets: [
        { data: this.timeSeriesData.map(d => d.averageCostPerUnit), label: 'Avg Cost/Unit (BZD)', fill: false, tension: 0.25 },
        { data: this.timeSeriesData.map(d => d.averageCostPerAcre), label: 'Avg Cost/Acre (BZD)', fill: false, tension: 0.25 },
      ],
    };
  }

  private buildCommodityBreakdown(): void {
    const map = new Map<string, CostOfProduction[]>();
    for (const r of this.filteredRecords) {
      const key = r.commodity?.name || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }

    const items: BreakdownItem[] = [];
    for (const [name, arr] of map.entries()) {
      const rc = arr.length || 0;
      const cpu = rc ? arr.reduce((s, r) => s + this.valueOrZero(r.costPerUnit), 0) / rc : 0;
      items.push({ name, recordCount: rc, averageCostPerUnit: cpu });
    }
    items.sort((a, b) => b.recordCount - a.recordCount);
    this.commodityData = items;

    this.commodityChartData = {
      labels: items.map(i => i.name),
      datasets: [{ data: items.map(i => i.recordCount), label: 'Records' }],
    };
  }

  private buildFarmSizeComparison(): void {
    const map = new Map<string, CostOfProduction[]>();
    for (const r of this.filteredRecords) {
      const key = r.farmSizeCategory || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }

    const items: ComparisonItem[] = [];
    for (const [category, arr] of map.entries()) {
      const rc = arr.length || 0;
      const cpu = rc ? arr.reduce((s, r) => s + this.valueOrZero(r.costPerUnit), 0) / rc : 0;
      const cpa = rc ? arr.reduce((s, r) => s + this.valueOrZero(r.costPerAcre), 0) / rc : 0;
      items.push({ category, recordCount: rc, averageCostPerUnit: cpu, averageCostPerAcre: cpa });
    }
    items.sort((a, b) => a.category.localeCompare(b.category));
    this.farmSizeComparison = items;

    this.farmSizeChartData = {
      labels: items.map(i => i.category),
      datasets: [
        { data: items.map(i => i.averageCostPerUnit), label: 'Avg Cost/Unit (BZD)' },
        { data: items.map(i => i.averageCostPerAcre), label: 'Avg Cost/Acre (BZD)' },
      ],
    };
  }

  private buildProductionSystemComparison(): void {
    const map = new Map<string, CostOfProduction[]>();
    for (const r of this.filteredRecords) {
      const key = r.productionSystem || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }

    const items: ComparisonItem[] = [];
    for (const [category, arr] of map.entries()) {
      const rc = arr.length || 0;
      const cpu = rc ? arr.reduce((s, r) => s + this.valueOrZero(r.costPerUnit), 0) / rc : 0;
      const cpa = rc ? arr.reduce((s, r) => s + this.valueOrZero(r.costPerAcre), 0) / rc : 0;
      items.push({ category, recordCount: rc, averageCostPerUnit: cpu, averageCostPerAcre: cpa });
    }
    items.sort((a, b) => a.category.localeCompare(b.category));
    this.productionSystemComparison = items;

    this.productionSystemChartData = {
      labels: items.map(i => i.category),
      datasets: [
        { data: items.map(i => i.averageCostPerUnit), label: 'Avg Cost/Unit (BZD)' },
        { data: items.map(i => i.averageCostPerAcre), label: 'Avg Cost/Acre (BZD)' },
      ],
    };
  }

  private buildDistrictChart(): void {
    const counts = new Map<string, number>();
    for (const r of this.filteredRecords) {
      const key = r.district || 'Unknown';
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const labels = Array.from(counts.keys()).sort();
    const data = labels.map(l => counts.get(l) || 0);

    this.districtChartData = {
      labels,
      datasets: [{ data, label: 'Records' }],
    };
  }

  // -------------------- Exports --------------------
  exportFilteredRecordsCsv(): void {
    const rows = this.filteredRecords.map(r => ({
      uuid: r.uuid,
      commodity: r.commodity?.name || '',
      category: r.commodity?.category || '',
      district: r.district || '',
      season: r.season || '',
      productionSystem: r.productionSystem || '',
      farmSizeCategory: r.farmSizeCategory || '',
      farmSize: r.farmSize ?? '',
      farmSizeUnit: r.farmSizeUnit || '',
      totalProduction: r.totalProduction ?? '',
      productionUnit: r.productionUnit || '',
      costPerUnit: this.valueOrZero(r.costPerUnit),
      costPerAcre: this.valueOrZero(r.costPerAcre),
      testDate: r.testDate ? new Date(r.testDate).toISOString() : '',
      approvalStatus: r.approvalStatus || '',
    }));
    this.downloadCsv(rows, 'cop_filtered_records.csv');
  }

  exportSummaryCsv(): void {
    const rows = [
      {
        totalRecords: this.totalRecords,
        validatedRecords: this.validatedRecords,
        averageCostPerUnit: this.averageCostPerUnit,
        averageCostPerAcre: this.averageCostPerAcre,
      },
    ];
    this.downloadCsv(rows, 'cop_summary.csv');
  }

  exportTimeSeriesCsv(): void {
    this.downloadCsv(this.timeSeriesData, 'cop_time_series.csv');
  }

  exportFullReportPdf(): void {
    const el = document.getElementById('reports-content');
    if (!el) return;
    const w = window.open('', '_blank', 'width=1024,height=768');
    if (!w) return;
    w.document.write(`
      <html>
      <head><title>Cost of Production Report</title>
      <style>body{font-family:Arial,Helvetica,sans-serif;padding:24px}</style>
      </head>
      <body>${el.innerHTML}</body>
      </html>
    `);
    w.document.close();
    w.focus();
    w.print();
  }

  exportBenchmarkingPdf(): void {
    this.exportFullReportPdf();
  }

  // CSV helper
  private downloadCsv<T extends Record<string, any>>(rows: T[], filename: string): void {
    if (!rows.length) rows = [{} as T];

    const headers = Array.from(
        rows.reduce<Set<string>>((set, row) => {
          Object.keys(row).forEach(k => set.add(k));
          return set;
        }, new Set<string>())
    );

    const esc = (v: any) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const csv =
        headers.join(',') +
        '\n' +
        rows.map(r => headers.map(h => esc(r[h])).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}
