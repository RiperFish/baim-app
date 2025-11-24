// src/app/modules/products/products-dashboard.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe, TitleCasePipe, DecimalPipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { Product, AgroprocessorProduct } from '../../models/product.model';

type CategoryDatum = {
  category: string;   // e.g., "Sauces"
  name: string;       // alias for templates that expect "name"
  label: string;      // alias for templates that expect "label"
  count: number;
  percentage: number;
};

@Component({
  selector: 'app-products-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe, TitleCasePipe, DecimalPipe],
  templateUrl: './products-dashboard.component.html',
  styleUrls: ['./products-dashboard.component.css']
})
export class ProductsDashboardComponent implements OnInit, OnDestroy {
  // KPI counters
  totalProducts = 0;
  activeProducts = 0;
  pendingProducts = 0;

  totalLinkedProducts = 0;
  activeLinkedProducts = 0;

  // Template expects these
  uniqueCategories = 0;
  linkedProducts = 0;

  // Breakdowns used by the template
  categoryBreakdown: { category: string; count: number; percentage: number }[] = [];
  typeBreakdown: { type: string; count: number }[] = [];

  // Template expects these exact names
  categoryData: CategoryDatum[] = [];
  recentProducts: Product[] = [];

  // Optional showcase
  topProducts: Product[] = [];

  private sub = new Subscription();

  constructor(private productService: ProductService) {}

  ngOnInit(): void {
    // Products stream
    this.sub.add(
        this.productService.getAllProducts().subscribe((products: Product[]) => {
          this.totalProducts = products.length;
          this.activeProducts = products.filter(p => (p.status || '').toLowerCase() === 'active').length;
          this.pendingProducts = products.filter(p => (p.status || '').toLowerCase() === 'pending').length;

          // Build breakdowns
          this.categoryBreakdown = this.buildCategoryBreakdown(products);
          this.uniqueCategories = this.categoryBreakdown.length;
            this.linkedProducts = products.reduce(
                (sum, p: any) => sum + (p.linkedProcessors ?? 0),
                0
            );
          this.typeBreakdown = this.buildTypeBreakdown(products);

          // Expose categoryData for templates (with multiple field aliases)
          this.categoryData = this.categoryBreakdown.map(b => ({
            category: b.category,
            name: b.category,
            label: b.category,
            count: b.count,
            percentage: b.percentage
          }));

          // Top/recent products — sort by updatedAt (fallback to createdDate), newest first
          const sorted = [...products].sort((a, b) => {
            const aTime = new Date(a.updatedAt || a.createdDate || 0).getTime();
            const bTime = new Date(b.updatedAt || b.createdDate || 0).getTime();
            return bTime - aTime;
          });

          this.topProducts = sorted.slice(0, 6);
          // Template uses recentProducts — provide same list (or adjust window if you prefer)
          this.recentProducts = sorted.slice(0, 6);
        })
    );

    // Linked (agroprocessor) products stream
    this.sub.add(
        this.productService.agroprocessorProducts$.subscribe((links: AgroprocessorProduct[]) => {
          this.totalLinkedProducts = links.length;
          // default to truthy for offline entries without explicit flag
          this.activeLinkedProducts = links.filter(ap => (ap as any).isActive ?? true).length;

          // Template expects `linkedProducts`
          this.linkedProducts = this.totalLinkedProducts;
        })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  // ---- helpers ----

  private buildCategoryBreakdown(products: Product[]): { category: string; count: number; percentage: number }[] {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = (p.category || 'Uncategorized').trim() || 'Uncategorized';
      counts[key] = (counts[key] || 0) + 1;
    }
    const total = products.length || 1;
    return Object.entries(counts)
        .map(([category, count]) => ({
          category,
          count,
          percentage: (count / total) * 100
        }))
        .sort((a, b) => b.count - a.count);
  }

  private buildTypeBreakdown(products: Product[]): { type: string; count: number }[] {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = (p.productType || 'Unknown').trim() || 'Unknown';
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts)
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count);
  }
}
