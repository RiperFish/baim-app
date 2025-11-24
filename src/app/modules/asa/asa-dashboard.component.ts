import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';     // *ngFor, *ngIf
import { RouterModule } from '@angular/router';     // [routerLink]
import { AsaApiService } from '../../services/asa.api.service';
import { AgriInput } from '../../models/asa.models';

type ParentSlice = { name: string; count: number; percentage: number };

@Component({
  selector: 'app-asa-dashboard',
  standalone: true,
  templateUrl: './asa-dashboard.component.html',
  styleUrls: ['./asa-dashboard.component.css'],
  imports: [CommonModule, RouterModule],
})
export class AsaDashboardComponent implements OnInit {
  stats = {
    totalAgriInputs: 0,
    withCommodity: 0,
    topLevelInputs: 0,
    recentEdited: 0,
  };

  recentAgriInputs: AgriInput[] = [];
  parentDistribution: ParentSlice[] = [];

  totalForParents = 0;

  constructor(private api: AsaApiService) {}

  ngOnInit(): void {
    this.api.list('', 500).subscribe((response) => {
      // Handle different response formats
      const items: AgriInput[] = Array.isArray(response) 
        ? response 
        : (response?.data ?? response?.items ?? []);
      
      const total = response?.total ?? response?.meta?.total ?? items.length;
      
      this.stats.totalAgriInputs = total || 0;

      if (!items || items.length === 0) {
        // If no items, reset all stats
        this.stats.withCommodity = 0;
        this.stats.topLevelInputs = 0;
        this.stats.recentEdited = 0;
        this.recentAgriInputs = [];
        this.parentDistribution = [];
        this.totalForParents = 0;
        return;
      }

      const now = Date.now();
      const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

      this.stats.withCommodity = items.filter(i => !!i.commodity).length;
      this.stats.topLevelInputs = items.filter(i => !i.parent).length;
      this.stats.recentEdited = items.filter(i => {
        const d: any = (i as any).editedDate || (i as any).createdDate;
        return d ? (now - new Date(d).getTime()) <= THIRTY_DAYS : false;
      }).length;

      // Recent list (by edited/created date)
      const sorted = [...items].sort((a: any, b: any) => {
        const da = new Date((a as any).editedDate || (a as any).createdDate || 0).getTime();
        const db = new Date((b as any).editedDate || (b as any).createdDate || 0).getTime();
        return db - da || a.name.localeCompare(b.name);
      });
      this.recentAgriInputs = sorted.slice(0, 4);

      // NEW: Parent distribution (group by parent or 'Top-level')
      const counts = new Map<string, number>();
      items.forEach(i => {
        const key = i.parent?.name ?? 'Top-level';
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      const denom = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
      this.parentDistribution = [...counts.entries()]
          .map(([name, count]) => ({ name, count, percentage: Math.round((count / denom) * 100) }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12); // keep panel compact
      this.totalForParents = this.parentDistribution
          .reduce((sum, p) => sum + (p?.count || 0), 0);
    });
  }

  canViewHelp(): boolean {
    return true;
  }

  parentIcon(name: string): string {
    return name === 'Top-level' ? 'fas fa-sitemap' : 'fas fa-level-up-alt';
  }

  parentLabel(ai: AgriInput): string {
    const p = ai?.parent;
    return p && p.name ? `Child of ${p.name}` : 'Top-level';
  }
}
