import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AsaApiService } from '../../services/asa.api.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { AgriInput } from '../../models/asa.models';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

interface AsaSearchFilters {
  name?: string;
  commodityUuid?: string;
  parentUuid?: string;
}

@Component({
  selector: 'app-asa',
  standalone: true,
  templateUrl: './asa.component.html',
  styleUrls: ['./asa.component.css'],
  imports: [CommonModule, RouterModule, FormsModule],
})
export class AsaComponent implements OnInit, OnDestroy {
  // expose Math for templates like {{ Math.min(...) }}
  public Math = Math;

  // data
  filteredItems: AgriInput[] = [];
  isLoading = false;
  totalCount = 0;
  totalPages = 0;

  // filters
  searchFilters: AsaSearchFilters = {};

  // pagination
  currentPage = 0;
  pageSize = 20;

  // Filter options
  commodityOptions: { uuid: string; name: string; hierarchy?: string }[] = [];
  parentOptions: { uuid: string; name: string; hierarchy?: string }[] = [];

  // Debouncing for text inputs
  private searchSubject = new Subject<string>();
  private subscriptions = new Subscription();

  constructor(
    private api: AsaApiService,
    private confirmationService: ConfirmationService,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.loadFilterOptions();
    this.loadAsas();
    
    // Setup debounced search
    this.subscriptions.add(
      this.searchSubject.pipe(
        debounceTime(300),
        distinctUntilChanged()
      ).subscribe(() => {
        this.currentPage = 0; // Reset to first page on search
        this.loadAsas();
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  /* ==================== data ==================== */

  private loadFilterOptions(): void {
    // Load commodities and parent ASAs for filter dropdowns
    this.api.list('', 2000).subscribe({
      next: (res: any) => {
        const items: AgriInput[] = Array.isArray(res) ? res : (res?.items ?? res?.data ?? []);
        
        // Extract unique commodities
        const commodityMap = new Map<string, { uuid: string; name: string; hierarchy?: string }>();
        items.forEach(item => {
          if (item.commodity?.uuid && !commodityMap.has(item.commodity.uuid)) {
            commodityMap.set(item.commodity.uuid, {
              uuid: item.commodity.uuid,
              name: item.commodity.name || '',
              hierarchy: item.commodity.hierarchy
            });
          }
        });
        // Sort by hierarchy first (if available), then by name
        this.commodityOptions = Array.from(commodityMap.values()).sort((a, b) => {
          // If both have hierarchy, sort by hierarchy
          if (a.hierarchy && b.hierarchy) {
            const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
            if (hierarchyCompare !== 0) return hierarchyCompare;
          }
          // If only one has hierarchy, prioritize it
          if (a.hierarchy && !b.hierarchy) return -1;
          if (!a.hierarchy && b.hierarchy) return 1;
          // If neither has hierarchy, or hierarchy is equal, sort by name
          return (a.name || '').localeCompare(b.name || '');
        });

        // Extract parent ASAs
        this.parentOptions = items
          .map(item => ({
            uuid: item.uuid || '',
            name: item.name || '',
            hierarchy: item.hierarchy
          }))
          .filter(item => item.uuid && item.name)
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      },
      error: (err) => {
        console.error('Error loading filter options:', err);
        this.commodityOptions = [];
        this.parentOptions = [];
      }
    });
  }

  loadAsas(): void {
    this.isLoading = true;
    const params: any = {
      max: this.pageSize,
      offset: this.currentPage * this.pageSize,
      sort: 'name',
      order: 'asc'
    };

    // Add filters
    if (this.searchFilters.name) {
      params.q = this.searchFilters.name;
    }
    if (this.searchFilters.commodityUuid) {
      params.commodityUuid = this.searchFilters.commodityUuid;
    }
    if (this.searchFilters.parentUuid) {
      params.parentUuid = this.searchFilters.parentUuid;
    }

    this.api.list(
      params.q || '',
      params.max,
      params.offset,
      params.sort,
      params.order,
      params.commodityUuid,
      params.parentUuid
    ).subscribe({
      next: (response: any) => {
        // Handle paginated response structure
        let items: AgriInput[] = [];
        if (response && response.data) {
          items = response.data;
          this.totalCount = response.meta?.total || response.total || response.data.length;
        } else if (response && response.items) {
          items = response.items;
          this.totalCount = response.total || response.items.length;
        } else {
          items = Array.isArray(response) ? response : [];
          this.totalCount = items.length;
        }
        
        // Filter out items without UUIDs and log them
        const itemsWithoutUuid = items.filter(item => !item.uuid || item.uuid === 'null' || item.uuid === 'undefined');
        if (itemsWithoutUuid.length > 0) {
          console.warn('⚠️ Found ASAs without valid UUIDs:', itemsWithoutUuid.length);
          itemsWithoutUuid.forEach(item => {
            console.warn('  - ASA without UUID:', item.name, item);
          });
        }
        
        // Only include items with valid UUIDs
        this.filteredItems = items.filter(item => item.uuid && item.uuid !== 'null' && item.uuid !== 'undefined');

        this.filteredItems.slice(0, 5).forEach(item => {
          console.log(`  - ${item.name}: UUID = ${item.uuid}`);
        });
        
        this.totalPages = Math.ceil(this.totalCount / this.pageSize);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading ASAs:', err);
        this.filteredItems = [];
        this.totalCount = 0;
        this.totalPages = 0;
        this.isLoading = false;
      }
    });
  }

  /* ==================== filters ==================== */

  filterAsas(name?: string, commodityUuid?: string, parentUuid?: string): void {
    this.searchFilters = {
      name: name || undefined,
      commodityUuid: commodityUuid || undefined,
      parentUuid: parentUuid || undefined
    };
    
    this.currentPage = 0; // Reset to first page when filters change
    this.loadAsas();
  }

  onSearchInput(value: string): void {
    this.searchFilters.name = value || undefined;
    this.searchSubject.next(value);
  }

  clearFilters(): void {
    this.searchFilters = {};
    this.currentPage = 0;
    this.loadAsas();
  }

  /* ==================== pagination ==================== */

  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages) {
      this.currentPage = page;
      this.loadAsas();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadAsas();
    }
  }

  previousPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadAsas();
    }
  }

  changePageSize(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadAsas();
  }

  getPageNumbers(): number[] {
    const pages: number[] = [];
    const maxVisible = 7;
    
    if (this.totalPages <= maxVisible) {
      // Show all pages if total is less than max visible
      for (let i = 0; i < this.totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(0);
      
      const start = Math.max(1, this.currentPage - 2);
      const end = Math.min(this.totalPages - 2, this.currentPage + 2);
      
      if (start > 1) {
        pages.push(-1); // Ellipsis
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      if (end < this.totalPages - 2) {
        pages.push(-1); // Ellipsis
      }
      
      // Always show last page
      pages.push(this.totalPages - 1);
    }
    
    return pages;
  }

  /* ==================== helpers ==================== */

  createdDateOf(i: AgriInput): Date | null {
    // use safe access in the template: {{ i?.createdDate | date:'shortDate' }}
    // this is here if you want to format or coerce dates centrally
    const d = (i as any)?.createdDate;
    return d ? new Date(d) : null;
  }

  commodityIcon(name?: string | null): string {
    if (!name) return 'fas fa-question-circle';
    if (/seed|input/i.test(name)) return 'fas fa-seedling';
    if (/service/i.test(name)) return 'fas fa-tools';
    if (/activity/i.test(name)) return 'fas fa-tasks';
    return 'fas fa-box';
  }

  trackByUuid(_: number, it: AgriInput): string {
    return it.uuid;
  }

  /* ==================== delete ==================== */

  async deleteAsa(asa: AgriInput): Promise<void> {
    if (!asa.uuid) {
      this.toast.error('Cannot Delete', 'ASA does not have a valid UUID');
      return;
    }

    const confirmed = await this.confirmationService.confirmDelete(asa.name || 'this ASA');
    if (!confirmed) return;

    this.api.remove(asa.uuid).subscribe({
      next: () => {
        this.toast.success('ASA Deleted', asa.name || 'ASA');
        this.loadAsas(); // Reload the list
      },
      error: (err) => {
        console.error('Error deleting ASA:', err);
        this.toast.error('Delete Failed', asa.name || 'ASA');
      }
    });
  }
}
