import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { ProductService } from '../../services/product.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';

interface ProductRow {
  uuid: string;
  name: string;
  code?: string;
  hsCode?: string;
  category?: string;
  unitOfSale?: string;
  status?: string; // 'ACTIVE' | 'INACTIVE'
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './products.component.html',
  styleUrls: ['./products.component.css'],
})
export class ProductsComponent implements OnInit {
  products: ProductRow[] = [];
  filteredProducts: ProductRow[] = [];
  isLoading = false;

  // lookups (built from data like Nursery)
  categoryOptions: string[] = [];

  // pager (same defaults/behavior as ASA)
  pageSize = 20;
  currentPage = 0;
  totalCount = 0;

  // Expose Math to template
  Math = Math;

  get totalPages(): number {
    return Math.ceil(this.totalCount / this.pageSize);
  }

  get pagedProducts(): ProductRow[] {
    const start = this.currentPage * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
  }

  constructor(
    private productService: ProductService,
    private toastService: ToastService,
    private confirmationService: ConfirmationService,
    private authService: AuthService
  ) { }

  ngOnInit(): void {
    this.loadProducts();
  }


  private loadProducts(): void {
    this.isLoading = true;
    const anySvc: any = this.productService as any;

    // Try many common method names (match how Nursery likely does it)
    const candidates = [
      'list', 'getAll', 'index',
      'getProducts', 'findAll', 'all',
      'search', 'query',
      'fetch', 'fetchAll', 'get', 'getList',
      'getAllProducts'
    ];

    const listFnName = candidates.find(n => typeof anySvc[n] === 'function');
    if (!listFnName) {
      this.toastService.error('Load failed', 'No list-like method on ProductService.');
      this.products = [];
      this.filteredProducts = [];
      this.categoryOptions = [];
      this.totalCount = 0;
      this.isLoading = false;
      return;
    }

    (anySvc[listFnName].call(this.productService) as import('rxjs').Observable<any>).subscribe({
      next: (resp: any) => {
        // Accept many shapes: [], {content:[]}, {items:[]}, {rows:[]}, {results:[]}, {data:{list:[]}}, {data:[]}
        const arr =
          Array.isArray(resp) ? resp :
            Array.isArray(resp?.content) ? resp.content :
              Array.isArray(resp?.items) ? resp.items :
                Array.isArray(resp?.rows) ? resp.rows :
                  Array.isArray(resp?.results) ? resp.results :
                    Array.isArray(resp?.data?.list) ? resp.data.list :
                      Array.isArray(resp?.data) ? resp.data :
                        [];

        // Normalize fields used by the table
        const normalized: ProductRow[] = (arr as any[]).map(raw => {
          const uuid = raw.uuid ?? raw.id ?? raw.productUuid ?? raw.guid ?? '';
          const name = raw.name ?? raw.productName ?? raw.title ?? '';
          const code = raw.code ?? raw.sku ?? raw.productCode ?? null;
          const hsCode = raw.hsCode ?? null;
          const category = raw.category ?? raw.categoryName ?? raw.productCategory ?? null;
          const unitOfSale = raw.unitOfSale ?? raw.unit ?? raw.saleUnit ?? null;
          const status =
            (raw.status ?? raw.state ?? (raw.active === true ? 'ACTIVE' : raw.active === false ? 'INACTIVE' : '') + '')
              .toUpperCase();

          return { uuid, name, code, hsCode, category, unitOfSale, status };
        }).filter(r => !!r.uuid || !!r.name);

        this.products = normalized;
        this.filteredProducts = normalized;
        this.totalCount = normalized.length;

        this.categoryOptions = Array.from(
          new Set(normalized.map(r => r.category).filter((v): v is string => !!v))
        ).sort((a, b) => a.localeCompare(b));

        this.currentPage = 0;
        this.isLoading = false;
      },
      error: () => {
        this.toastService.error('Load failed', 'Could not load products.');
        this.products = [];
        this.filteredProducts = [];
        this.categoryOptions = [];
        this.totalCount = 0;
        this.isLoading = false;
      }
    });
  }


  // exact Nursery-style filter API: read values from template refs and recompute
  filterProducts(search: string, status: string, category: string): void {
    const q = (search || '').trim().toLowerCase();
    const st = (status || '').toUpperCase();
    const cat = category || '';

    this.filteredProducts = this.products.filter(p => {
      const matchesQ =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.code?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q);

      const matchesStatus = !st || (p.status ?? '') === st;
      const matchesCat = !cat || (p.category ?? '') === cat;
      return matchesQ && matchesStatus && matchesCat;
    });

    this.totalCount = this.filteredProducts.length;
    // reset pager
    this.currentPage = 0;
  }

/*   clearFilters() {
    this.filteredProducts = []//this.products;
    this.totalCount = 0//this.products.length;
    this.currentPage = 0;
  } */

  clearFilters(
    searchInput: HTMLInputElement,
    statusFilter: HTMLSelectElement,
    categoryFilter: HTMLSelectElement
  ) {
    searchInput.value = '';
    statusFilter.value = '';
    categoryFilter.value = '';

    // Re-apply filter with cleared values
    this.filterProducts('', '', '');
  }

  // Pagination methods
  previousPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
    }
  }

  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages) {
      this.currentPage = page;
    }
  }

  changePageSize(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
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

  trackByUuid(_: number, product: ProductRow): string {
    return product.uuid || '';
  }

  // Role helpers (Nursery pattern uses hasRole)
  hasRole(role: string): boolean {
    return this.authService.hasRole(role);
  }

  deleteProduct(uuid: string): void {
    const product = this.products.find(p => p.uuid === uuid);
    const name = product?.name || 'this product';

    // mirror Nursery's confirmDelete UX
    this.confirmationService.confirmDelete(name).then(confirmed => {
      if (!confirmed) return;

      const anySvc: any = this.productService as any;
      const delFn = anySvc.delete || anySvc.remove || anySvc.destroy || anySvc.deleteByUuid;

      if (!delFn) {
        this.toastService.error('Delete unavailable', 'No delete() method found on ProductService.');
        return;
      }

      delFn.call(this.productService, uuid).subscribe({
        next: () => {
          this.toastService.success('Success', 'Product deleted successfully');
          this.loadProducts();
        },
        error: () => this.toastService.error('Delete failed', 'Please try again.'),
      });
    });
  }


}
