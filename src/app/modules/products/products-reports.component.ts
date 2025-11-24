import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { ProductService } from '../../services/product.service';
import { Product, AgroprocessorProduct } from '../../models/product.model';
import { ExportService, CsvColumn, PdfOptions } from '../../services/export.service';
import { ToastService } from '../../services/toast.service';

interface ProductCategoryReport {
  category: string;
  productCount: number;
  linkedCount: number;
  activeCount: number;
  linkagePercentage: number;
}

interface ProductTypeReport {
  type: string;
  productCount: number;
  linkedCount: number;
  percentage: number;
}

@Component({
  selector: 'app-products-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BaseChartDirective],
  templateUrl: './products-reports.component.html',
  styleUrls: ['./products-reports.component.css']
})
export class ProductsReportsComponent implements OnInit {
  // Stats
  totalProducts = 0;
  activeProducts = 0;
  linkedProducts = 0;
  uniqueCategories = 0;
  uniqueTypes = 0;
  linkagePercentage = 0;

  // Data
  allProducts: Product[] = [];
  allLinkedProducts: AgroprocessorProduct[] = [];
  filteredProducts: Product[] = [];
  categoryReports: ProductCategoryReport[] = [];
  typeReports: ProductTypeReport[] = [];

  // Filters
  selectedCategory = '';
  selectedType = '';
  selectedStatus = '';
  showOnlyLinked = false;
  searchTerm = '';

  // Filter options
  categories: string[] = [];
  productTypes: string[] = [];
  statusOptions = ['active', 'inactive', 'pending'];

  // Charts
  categoryChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  typeChartData: ChartData<'pie'> = { labels: [], datasets: [] };
  linkageChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  statusChartData: ChartData<'pie'> = { labels: [], datasets: [] };

  // Chart options
  categoryChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: 'Products by Category', font: { size: 14, weight: 'bold' } },
      legend: { display: false }
    },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: 'Number of Products' } }
    }
  };

  typeChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: 'Products by Type', font: { size: 14, weight: 'bold' } },
      legend: { position: 'bottom', labels: { font: { size: 12 } } }
    }
  };

  linkageChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: 'Product Linkage Status', font: { size: 14, weight: 'bold' } },
      legend: { position: 'bottom', labels: { font: { size: 12 } } }
    }
  };

  statusChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: 'Product Status Distribution', font: { size: 14, weight: 'bold' } },
      legend: { position: 'bottom', labels: { font: { size: 12 } } }
    }
  };

  constructor(
      private productService: ProductService,
      private exportService: ExportService,
      private toastService: ToastService
  ) {
    // Ensure Chart.js elements/controllers are registered (avoids blank charts)
    Chart.register(...registerables);
  }

/*  ngOnInit() {
    this.loadReportsData();
  }*/

  ngOnInit(): void {
    this.productService.getAllProducts().subscribe((res: any) => {
      const products: any[] = Array.isArray(res) ? res : res.items || [];

      this.allProducts = products;
      this.filteredProducts = products;

      //  Totals
      this.totalProducts = products.length;

      //  Sum all linked processors across all products
      this.linkedProducts = products.reduce((sum: number, p: any) => {
        return sum + (p.linkedProcessors ?? 0);
      }, 0);

      //  Compute linkage percentage
      this.linkagePercentage = this.totalProducts
          ? (this.linkedProducts / this.totalProducts) * 100
          : 0;

      //  Category list (typed as string[])
      this.categories = Array.from(
          new Set<string>(products.map((p: any) => p.category ?? 'Unknown'))
      );

      this.uniqueCategories = this.categories.length;

      //  Product types (typed as string[])
      this.productTypes = Array.from(
          new Set<string>(products.map((p: any) => p.productType ?? 'Unknown'))
      );

      this.uniqueTypes = this.productTypes.length;

      //  Build reports
      this.buildCategoryReports(products);
      this.buildTypeReports(products);
      this.updateCharts(products);

      //  (Optional) If you add charts later, you can call them here
      // this.updateCharts(products);
    });
  }

  // ----- Data load & filters -------------------------------------------------

  loadReportsData() {
    this.productService.getAllProducts().subscribe(products => {
      this.allProducts = products || [];
      this.extractFilterOptions();

      this.productService.agroprocessorProducts$.subscribe((linkedProducts: AgroprocessorProduct[]) => {
        this.allLinkedProducts = linkedProducts || [];
        this.applyFilters();
      });
    });
  }

  buildCategoryReports(products: any[]): void {
    const grouped = this.groupBy(products, 'category');
    this.categoryReports = Object.keys(grouped).map(category => {
      const items = grouped[category];
      const activeCount = items.filter(
          (p: any) => (p.status || '').toLowerCase() === 'active'
      ).length;
      const linkedCount = items.filter(
          (p: any) => (p.linkedProcessors ?? 0) > 0
      ).length;
      return {
        category,
        productCount: items.length,
        activeCount,
        linkedCount,
        linkagePercentage: items.length
            ? (linkedCount / items.length) * 100
            : 0
      };
    });
  }
  buildTypeReports(products: any[]): void {
    const grouped = this.groupBy(products, 'productType');
    this.typeReports = Object.keys(grouped).map(type => {
      const items = grouped[type];
      const linkedCount = items.filter(
          (p: any) => (p.linkedProcessors ?? 0) > 0
      ).length;
      return {
        type,
        productCount: items.length,
        percentage: (items.length / products.length) * 100,
        linkedCount,
        linkageRate: items.length
            ? (linkedCount / items.length) * 100
            : 0
      };
    });
  }

  updateCharts(products: any[]): void {
    // === CATEGORY CHART ===
    const categoryCounts: Record<string, number> = {};
    const typeCounts: Record<string, number> = {};

    for (const p of products) {
      const cat = p.category || 'Unknown';
      const typ = p.productType || 'Unknown';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      typeCounts[typ] = (typeCounts[typ] || 0) + 1;
    }

    this.categoryChartData = {
      labels: Object.keys(categoryCounts),
      datasets: [
        {
          label: 'Products by Category',
          data: Object.values(categoryCounts),
          backgroundColor: this.generateColors(Object.keys(categoryCounts).length),
        },
      ],
    };

    this.typeChartData = {
      labels: Object.keys(typeCounts),
      datasets: [
        {
          label: 'Products by Type',
          data: Object.values(typeCounts),
          backgroundColor: this.generateColors(Object.keys(typeCounts).length),
        },
      ],
    };

    // === LINKAGE STATUS CHART ===
    const linked = products.filter(p => (p.linkedProcessors ?? 0) > 0).length;
    const unlinked = products.length - linked;

    this.linkageChartData = {
      labels: ['Linked to Processors', 'Unlinked'],
      datasets: [
        {
          data: [linked, unlinked],
          backgroundColor: ['#4CAF50', '#E57373'],
        },
      ],
    };

    // === PRODUCT STATUS DISTRIBUTION CHART ===
    const statusCounts: Record<string, number> = {};
    for (const p of products) {
      const status = (p.status || 'Unknown').toUpperCase();
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }

    this.statusChartData = {
      labels: Object.keys(statusCounts),
      datasets: [
        {
          data: Object.values(statusCounts),
          backgroundColor: this.generateColors(Object.keys(statusCounts).length),
        },
      ],
    };
  }


  private generateColors(count: number): string[] {
    const colors: string[] = [];
    for (let i = 0; i < count; i++) {
      const hue = Math.floor((360 / count) * i);
      colors.push(`hsl(${hue}, 70%, 60%)`);
    }
    return colors;
  }
  private groupBy(arr: any[], key: string): Record<string, any[]> {
    return arr.reduce((acc: Record<string, any[]>, obj: any) => {
      const k = obj[key] || 'Unknown';
      if (!acc[k]) acc[k] = [];
      acc[k].push(obj);
      return acc;
    }, {});
  }

  private extractFilterOptions() {
    const categorySet = new Set(this.allProducts.map(p => p.category));
    this.categories = Array.from(categorySet).sort();

    const typeSet = new Set(this.allProducts.map(p => p.productType));
    this.productTypes = Array.from(typeSet).sort();
  }

  applyFilters() {
    this.filteredProducts = this.allProducts.filter(product => {
      const categoryMatch = !this.selectedCategory || product.category === this.selectedCategory;
      const typeMatch = !this.selectedType || product.productType === this.selectedType;
      const statusMatch = !this.selectedStatus || product.status === this.selectedStatus;
      const linkedMatch = !this.showOnlyLinked || this.isProductLinked(product.uuid);
      const searchMatch =
          !this.searchTerm ||
          product.productName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
          product.description?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
          product.category.toLowerCase().includes(this.searchTerm.toLowerCase());

      return categoryMatch && typeMatch && statusMatch && linkedMatch && searchMatch;
    });

    this.calculateStatistics();
    this.generateReports();
    this.loadChartData();
  }

  private isProductLinked(productUuid: string): boolean {
    return this.allLinkedProducts.some(linked => linked.product?.uuid === productUuid && linked.isActive);
  }

  // ----- Stats & reports -----------------------------------------------------

  calculateStatistics() {
    this.totalProducts = this.filteredProducts.length;
    this.activeProducts = this.filteredProducts.filter(p => p.status === 'active').length;
    this.linkedProducts = this.filteredProducts.filter(p => this.isProductLinked(p.uuid)).length;

    const categorySet = new Set(this.filteredProducts.map(p => p.category));
    const typeSet = new Set(this.filteredProducts.map(p => p.productType));
    this.uniqueCategories = categorySet.size;
    this.uniqueTypes = typeSet.size;

    this.linkagePercentage = this.totalProducts > 0 ? (this.linkedProducts / this.totalProducts) * 100 : 0;
  }

  generateReports() {
    // Category report
    const categoryData = this.filteredProducts.reduce((acc, product) => {
      const category = product.category;
      if (!acc[category]) {
        acc[category] = { products: 0, linked: 0, active: 0 };
      }
      acc[category].products++;
      if (this.isProductLinked(product.uuid)) acc[category].linked++;
      if (product.status === 'active') acc[category].active++;
      return acc;
    }, {} as Record<string, { products: number; linked: number; active: number }>);

    this.categoryReports = Object.entries(categoryData).map(([category, data]) => ({
      category,
      productCount: data.products,
      linkedCount: data.linked,
      activeCount: data.active,
      linkagePercentage: data.products > 0 ? (data.linked / data.products) * 100 : 0
    }));

    // Type report
    const typeData = this.filteredProducts.reduce((acc, product) => {
      const type = product.productType;
      if (!acc[type]) {
        acc[type] = { products: 0, linked: 0 };
      }
      acc[type].products++;
      if (this.isProductLinked(product.uuid)) acc[type].linked++;
      return acc;
    }, {} as Record<string, { products: number; linked: number }>);

    this.typeReports = Object.entries(typeData).map(([type, data]) => ({
      type,
      productCount: data.products,
      linkedCount: data.linked,
      percentage: this.totalProducts > 0 ? (data.products / this.totalProducts) * 100 : 0
    }));
  }

  loadChartData() {
    // Category chart
    this.categoryChartData = {
      labels: this.categoryReports.map(r => r.category),
      datasets: [
        {
          data: this.categoryReports.map(r => r.productCount),
          backgroundColor: ['#4caf50', '#2196f3', '#ff9800', '#9c27b0', '#f44336', '#00bcd4', '#8bc34a', '#ff5722'],
          borderColor: '#ffffff',
          borderWidth: 2
        }
      ]
    };

    // Type chart
    this.typeChartData = {
      labels: this.typeReports.map(r => r.type),
      datasets: [
        {
          data: this.typeReports.map(r => r.productCount),
          backgroundColor: ['#7cb342', '#4caf50', '#8bc34a', '#689f38', '#558b2f', '#33691e', '#2e7d32', '#1b5e20'],
          borderColor: '#ffffff',
          borderWidth: 3
        }
      ]
    };

    // Linkage chart
    const unlinkedProducts = this.totalProducts - this.linkedProducts;
    this.linkageChartData = {
      labels: ['Linked to Processors', 'Not Linked'],
      datasets: [
        {
          data: [this.linkedProducts, unlinkedProducts],
          backgroundColor: ['#4caf50', '#f44336'],
          borderColor: '#ffffff',
          borderWidth: 3
        }
      ]
    };

    // Status chart
    const statusCounts = this.filteredProducts.reduce((acc, product) => {
      acc[product.status] = (acc[product.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    this.statusChartData = {
      labels: Object.keys(statusCounts).map(s => s.charAt(0).toUpperCase() + s.slice(1)),
      datasets: [
        {
          data: Object.values(statusCounts),
          backgroundColor: ['#4caf50', '#f44336', '#ff9800'],
          borderColor: '#ffffff',
          borderWidth: 3
        }
      ]
    };
  }

  // ----- Export helpers ------------------------------------------------------

  private toCsvList(value: unknown): string {
    if (!value) return '';
    if (Array.isArray(value)) return (value as any[]).map(v => String(v)).filter(Boolean).join('; ');
    return String(value);
  }

  // ----- Exports -------------------------------------------------------------

  exportProductsListCsv() {
    const columns: CsvColumn[] = [
      { key: 'productName', label: 'Product Name' },
      { key: 'productType', label: 'Product Type' },
      { key: 'category', label: 'Category' },
      { key: 'description', label: 'Description' },
      { key: 'status', label: 'Status' },
      { key: 'createdDate', label: 'Created Date', transform: (d) => (d ? new Date(d).toLocaleDateString() : '') },
      { key: 'updatedAt', label: 'Updated Date', transform: (d) => (d ? new Date(d).toLocaleDateString() : '') }
    ];

    const enrichedProducts = this.filteredProducts.map(p => ({
      ...p,
      isLinked: this.isProductLinked(p.uuid) ? 'Yes' : 'No'
    }));

    const enrichedColumns: CsvColumn[] = [
      ...columns,
      { key: 'isLinked', label: 'Linked to Processor' }
    ];

    const filename = `products-list-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(enrichedProducts, enrichedColumns, filename);
    this.toastService.success('Export Complete', 'Products list exported to CSV');
  }

  exportLinkedProductsCsv() {
    const linkedProductsData = this.allLinkedProducts
        .filter(linked => this.filteredProducts.some(p => p.uuid === linked.product?.uuid))
        .map(linked => ({
          productName: linked.product?.productName ?? '',
          productType: linked.product?.productType ?? '',
          category: linked.product?.category ?? '',
          agroprocessorUuid: (linked as any).agroprocessorUuid ?? '', // adapt if you expose agroprocessor ref differently
          productionCapacity: linked.productionCapacity ?? '',
          productionUnit: linked.productionUnit ?? '',
          productionTimeframe: linked.productionTimeframe ?? '',
          pricePerUnit: linked.pricePerUnit ?? 0,
          currency: (linked as any).currency ?? 'BZD',
          size: linked.productSpecification?.size ?? '',
          unit: linked.productSpecification?.unit ?? '',
          packagingMaterial: linked.productSpecification?.packagingMaterial ?? '',
          shelfLife: linked.productSpecification?.shelfLife ?? '',
          shelfLifeUnit: linked.productSpecification?.shelfLifeUnit ?? '',
          rawMaterials: this.toCsvList((linked as any).rawMaterials),
          targetMarkets: this.toCsvList((linked as any).targetMarkets),
          isActive: linked.isActive ? 'Yes' : 'No',
          createdDate: (linked as any).createdDate ? new Date((linked as any).createdDate).toLocaleDateString() : ''
        }));

    const columns: CsvColumn[] = [
      { key: 'productName', label: 'Product Name' },
      { key: 'productType', label: 'Product Type' },
      { key: 'category', label: 'Category' },
      { key: 'agroprocessorUuid', label: 'Agroprocessor ID' },
      { key: 'productionCapacity', label: 'Production Capacity' },
      { key: 'productionUnit', label: 'Production Unit' },
      { key: 'productionTimeframe', label: 'Production Timeframe' },
      { key: 'pricePerUnit', label: 'Price per Unit' },
      { key: 'currency', label: 'Currency' },
      { key: 'size', label: 'Size' },
      { key: 'unit', label: 'Unit' },
      { key: 'packagingMaterial', label: 'Packaging Material' },
      { key: 'shelfLife', label: 'Shelf Life' },
      { key: 'shelfLifeUnit', label: 'Shelf Life Unit' },
      { key: 'rawMaterials', label: 'Raw Materials' },
      { key: 'targetMarkets', label: 'Target Markets' },
      { key: 'isActive', label: 'Status' },
      { key: 'createdDate', label: 'Created Date' }
    ];

    const filename = `linked-products-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(linkedProductsData, columns, filename);
    this.toastService.success('Export Complete', 'Linked products exported to CSV');
  }

  exportSummaryDataCsv() {
    const summaryData = [
      { metric: 'Total Products', value: this.totalProducts },
      { metric: 'Active Products', value: this.activeProducts },
      { metric: 'Linked Products', value: this.linkedProducts },
      { metric: 'Unique Categories', value: this.uniqueCategories },
      { metric: 'Unique Types', value: this.uniqueTypes },
      { metric: 'Linkage Percentage', value: this.linkagePercentage.toFixed(1) + '%' },
      ...this.categoryReports.map(r => ({ metric: `${r.category} Products`, value: r.productCount })),
      ...this.typeReports.map(r => ({ metric: `${r.type} Products`, value: r.productCount }))
    ];

    const columns: CsvColumn[] = [
      { key: 'metric', label: 'Metric' },
      { key: 'value', label: 'Value' }
    ];

    const filename = `products-summary-${new Date().toISOString().split('T')[0]}.csv`;
    this.exportService.exportToCsv(summaryData, columns, filename);
    this.toastService.success('Export Complete', 'Summary data exported to CSV');
  }

  async exportFullReportPdf() {
    try {
      this.toastService.info('Generating PDF', 'Please wait while the report is being generated...');

      const options: PdfOptions = {
        title: 'Products Registry Comprehensive Report',
        subtitle: `Generated for ${this.filteredProducts.length} products`,
        orientation: 'landscape',
        includeCharts: true,
        includeTimestamp: true
      };

      await this.exportService.exportToPdf('reports-content', options);
      this.toastService.success('PDF Generated', 'Full products report has been downloaded');
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toastService.error('Export Error', 'Failed to generate PDF report');
    }
  }

  // ----- UI helpers ----------------------------------------------------------

  clearFilters() {
    this.selectedCategory = '';
    this.selectedType = '';
    this.selectedStatus = '';
    this.showOnlyLinked = false;
    this.searchTerm = '';
    this.applyFilters();
  }

  getProductTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      'Flour': 'fas fa-seedling',
      'Oil': 'fas fa-tint',
      'Sauce': 'fas fa-pepper-hot',
      'Juice': 'fas fa-glass-whiskey',
      'Dried Product': 'fas fa-sun',
      'Spice': 'fas fa-leaf',
      'Processed Grain': 'fas fa-wheat',
      'Other': 'fas fa-box'
    };
    return icons[type] || 'fas fa-box';
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'Processed Grains': 'fas fa-wheat',
      'Oils & Fats': 'fas fa-tint',
      'Sauces & Condiments': 'fas fa-pepper-hot',
      'Beverages': 'fas fa-glass-whiskey',
      'Dried Products': 'fas fa-sun',
      'Spices & Herbs': 'fas fa-leaf',
      'Other': 'fas fa-box'
    };
    return icons[category] || 'fas fa-box';
  }
}
