import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { AsaApiService } from '../../services/asa.api.service';
import { AgriInput } from '../../models/asa.models';

type Option = { uuid: string; name: string; hierarchy?: string };
type ParentAgg = { parent: string; count: number; pct: number };
type DepthAgg  = { depth: number; count: number; pct: number };

@Component({
  selector: 'app-asa-reports',
  standalone: true,
  templateUrl: './asa-reports.component.html',
  styleUrls: ['./asa-reports.component.css'],
  imports: [CommonModule, FormsModule, RouterModule, DecimalPipe]
})
export class AsaReportsComponent implements OnInit {
  private api = inject(AsaApiService);

  // data
  all = signal<AgriInput[]>([]);
  filtered = signal<AgriInput[]>([]);

  // filters (bound with ngModel in template)
  searchTerm = '';
  selectedCommodity = '';
  selectedParent = '';
  updatedWithinDays = 0;
  showTopLevelOnly = false;
  showWithCommodityOnly = false;

  // select options (template expects these names)
  commodityOptions: Option[] = [];
  parentOptions: Option[] = [];

  // precomputed lookups
  private commodityMap = signal<Map<string, string>>(new Map()); // uuid -> name
  private parentMap    = signal<Map<string, string>>(new Map()); // uuid -> name

  ngOnInit(): void {
    // load ASA
    this.api.list('', 2000).subscribe(({ items }) => {
      this.all.set(items || []);
      this.filtered.set(items || []);
      this.rebuildLookups();
    });

    // load parents (use agri inputs themselves)
    this.api.list('', 2000).subscribe(({ items }) => {
      const opts = (items || []).map(i => ({ uuid: i.uuid, name: i.name, hierarchy: i.hierarchy }));
      this.parentOptions = opts.sort((a,b)=>a.name.localeCompare(b.name));
    });

    // load commodities through the same API if you already surface commodity on AgriInput
    // create unique list from the loaded ASA set
    this.api.list('', 2000).subscribe(({ items }) => {
      const uniq = new Map<string, Option>();
      (items || []).forEach(i => {
        const c = i.commodity;
        if (c?.uuid && !uniq.has(c.uuid)) {
          uniq.set(c.uuid, { uuid: c.uuid, name: c.name, hierarchy: c.hierarchy });
        }
      });
      // Sort by hierarchy first (if available), then by name
      this.commodityOptions = Array.from(uniq.values()).sort((a, b) => {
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
    });
  }

  private rebuildLookups() {
    const cMap = new Map<string,string>();
    const pMap = new Map<string,string>();
    for (const i of this.all()) {
      if (i.commodity?.uuid) cMap.set(i.commodity.uuid, i.commodity.name);
      if (i.uuid) pMap.set(i.uuid, i.name);
    }
    this.commodityMap.set(cMap);
    this.parentMap.set(pMap);
  }

  /* ---------------- Filters ---------------- */

  applyFilters(): void {
    const term = (this.searchTerm || '').toLowerCase().trim();
    const now = Date.now();
    const days = +this.updatedWithinDays || 0;
    const msWindow = days > 0 ? days * 24 * 60 * 60 * 1000 : 0;

    const out = this.all().filter(i => {
      if (term) {
        const hay = `${i.name} ${i.hierarchy ?? ''} ${i.description ?? ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (this.selectedCommodity) {
        if (i.commodity?.uuid !== this.selectedCommodity) return false;
      }
      if (this.selectedParent) {
        if (i.parent?.uuid !== this.selectedParent) return false;
      }
      if (this.showTopLevelOnly && i.parent) return false;
      if (this.showWithCommodityOnly && !i.commodity) return false;

      if (msWindow) {
        const d: any = (i as any).editedDate || (i as any).createdDate;
        if (!d) return false;
        if (now - new Date(d).getTime() > msWindow) return false;
      }
      return true;
    });

    this.filtered.set(out);
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedCommodity = '';
    this.selectedParent = '';
    this.updatedWithinDays = 0;
    this.showTopLevelOnly = false;
    this.showWithCommodityOnly = false;
    this.filtered.set(this.all());
  }

  /* ---------------- Numbers as method-style getters (template calls them) ---------------- */

  totalAsa = computed(() => this.filtered().length);

  topLevelAsa(): number {
    return this.filtered().filter(i => !i.parent).length;
  }
  withCommodity(): number {
    return this.filtered().filter(i => !!i.commodity).length;
  }
  recentlyEdited(): number {
    const THIRTY = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return this.filtered().filter(i => {
      const d: any = (i as any).editedDate || (i as any).createdDate;
      return d ? (now - new Date(d).getTime()) <= THIRTY : false;
    }).length;
  }

  /* ---------------- Aggregations returned as arrays (template uses *ngFor on method calls) ---------------- */

  /** Commodity cards */
  commodityBreakdown() {
    const counts = new Map<string, number>();
    this.filtered().forEach(i => {
      const name = i.commodity?.name || 'Unassigned';
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    const total = Math.max(1, this.filtered().length);
    return [...counts.entries()]
        .map(([name, count]) => ({ name, count, percentage: Math.round((count / total) * 100) }));
  }

  /** Parent distribution cards */
  parentDistribution(): ParentAgg[] {
    const counts = new Map<string, number>();
    this.filtered().forEach(i => {
      const key = i.parent?.name || 'Top-level';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const total = Math.max(1, this.filtered().length);
    return [...counts.entries()]
        .map(([parent, count]) => ({ parent, count, pct: Math.round((count / total) * 100) }))
        .sort((a,b)=>b.count-a.count);
  }

  /** Depth cards: how deep each item is in the hierarchy */
  hierarchyDepth(): DepthAgg[] {
    const depthCounts = new Map<number, number>();
    const depthOf = (i: AgriInput) => {
      let d = 0; let n: any = i;
      while (n?.parent) { d++; n = n.parent; }
      return d;
    };
    this.filtered().forEach(i => {
      const d = depthOf(i);
      depthCounts.set(d, (depthCounts.get(d) || 0) + 1);
    });
    const total = Math.max(1, this.filtered().length);
    return [...depthCounts.entries()]
        .map(([depth, count]) => ({ depth, count, pct: Math.round((count / total) * 100) }))
        .sort((a,b)=>a.depth-b.depth);
  }

  /* ---------------- Exports ---------------- */

  exportAllAsaCsv(): void {
    const rows = [
      ['UUID','Name','Hierarchy','Parent','Commodity','Description','CreatedDate','EditedDate'],
    ];
    this.filtered().forEach(i => {
      rows.push([
        i.uuid,
        i.name,
        i.hierarchy ?? '',
        i.parent?.name ?? '',
        i.commodity?.name ?? '',
        (i.description ?? '').replace(/\n/g,' '),
        (i as any).createdDate ?? '',
        (i as any).editedDate ?? '',
      ]);
    });
    this.downloadCsv(rows, 'asa_list.csv');
  }

  exportAsaByTypeCsv(): void {
    const rows = [['Type','Count']];
    const counts = new Map<string, number>();
    this.filtered().forEach(i => {
      const key = i.commodity?.name || 'Unassigned';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    [...counts.entries()].sort((a,b)=>b[1]-a[1]).forEach(([k,v]) => rows.push([k, String(v)]));
    this.downloadCsv(rows, 'asa_by_type.csv');
  }

  exportParentDistributionCsv(): void {
    const rows = [['Parent','Count','Percent']];
    this.parentDistribution().forEach(p => rows.push([p.parent, String(p.count), `${p.pct}%`]));
    this.downloadCsv(rows, 'asa_parent_distribution.csv');
  }

  private downloadCsv(rows: (string | number)[][], filename: string) {
    const csv = rows.map(r => r.map(v => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
    }).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  /* ---------------- Icons ---------------- */

  getCommodityIcon(name: string): string {
    if (name === 'Unassigned') return 'fas fa-question-circle';
    if (/seed|input/i.test(name)) return 'fas fa-seedling';
    if (/service/i.test(name))   return 'fas fa-tools';
    if (/activity/i.test(name))  return 'fas fa-tasks';
    return 'fas fa-box';
  }
}
