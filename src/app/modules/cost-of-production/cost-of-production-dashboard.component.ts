import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { CostOfProduction } from '../../models/cost-of-production.model';

type RegionalRow = { region: string; count: number; percentage: number };

@Component({
  selector: 'app-cost-of-production-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './cost-of-production-dashboard.component.html',
  styleUrls: ['./cost-of-production-dashboard.component.css']
})
export class CostOfProductionDashboardComponent implements OnInit {
  // data
  records: CostOfProduction[] = [];
  recentRecords: CostOfProduction[] = [];
  regionalData: RegionalRow[] = [];

  // quick stats
  totalRecords = 0;
  validatedRecords = 0;
  pendingRecords = 0;
  avgCostPerUnit = 0;

  // constants
  readonly districts = ['Belize', 'Cayo', 'Corozal', 'Orange Walk', 'Stann Creek', 'Toledo'];

  constructor(
      private copService: CostOfProductionService,
      private auth: AuthService,
      private toast: ToastService,
      private router: Router
  ) {}

  ngOnInit(): void {
    this.copService.getAllCopRecords().subscribe({
      next: (rows) => {
        this.records = Array.isArray(rows) ? rows : [];
        this.computeStats();
        this.buildRecent();
        this.buildRegional();
      },
      error: () => this.toast.error('Error', 'Failed to load COP dashboard data')
    });
  }

  // ---------- derived data ----------
  private getDistrictName(r: CostOfProduction): string {
    const d: any = (r as any).district;
    return typeof d === 'string' ? d : (d?.name ?? (r as any).districtName ?? 'Unknown');
  }

  private safeTime(v: any): number {
    if (!v) return 0;
    const d = new Date(v as any);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  }

  private computeStats(): void {
    this.totalRecords = this.records.length;

    this.validatedRecords = this.records.filter(r => (r as any).approvalStatus === 'approved').length;
    this.pendingRecords = this.records.filter(r => !(r as any).approvalStatus || (r as any).approvalStatus === 'pending').length;

    const withUnit = this.records
        .map(r => (r as any).costPerUnit)
        .filter((n: any) => typeof n === 'number' && isFinite(n)) as number[];

    this.avgCostPerUnit = withUnit.length
        ? withUnit.reduce((a, b) => a + b, 0) / withUnit.length
        : 0;
  }

  private buildRecent(): void {
    this.recentRecords = [...this.records]
        .sort((a, b) => this.safeTime((b as any).testDate) - this.safeTime((a as any).testDate))
        .slice(0, 6);
  }

  private buildRegional(): void {
    if (!this.totalRecords) {
      this.regionalData = this.districts.map(d => ({ region: d, count: 0, percentage: 0 }));
      return;
    }
    const counts = new Map<string, number>();
    this.records.forEach(r => {
      const name = this.getDistrictName(r);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    });

    const rows: RegionalRow[] = this.districts.map(region => {
      const count = counts.get(region) ?? 0;
      const percentage = (count / this.totalRecords) * 100;
      return { region, count, percentage };
    });

    // keep districts order consistent with the sidebar image
    this.regionalData = rows;
  }

  // ---------- UI helpers ----------
  statusBadgeClass(r: CostOfProduction): string {
    const s = ((r as any).approvalStatus ?? '').toLowerCase();
    if (s === 'approved') return 'badge-success';
    if (s === 'pending' || !s) return 'badge-warning';
    if (s === 'rejected') return 'badge-danger';
    if (s === 'revision_requested') return 'badge-warning';
    return 'badge-warning';
  }

  recordSubtitle(r: CostOfProduction): string {
    const district = this.getDistrictName(r);
    const size = (r as any).farmSize ? `${(r as any).farmSize} ${(r as any).farmSizeUnit ?? ''}`.trim() : '';
    const season = (r as any).season ?? '';
    return [district, size, season].filter(Boolean).join(' • ');
  }

  recordDate(r: CostOfProduction): string {
    const t = this.safeTime((r as any).testDate);
    return t ? new Date(t).toLocaleDateString() : '';
  }

  // ---------- actions ----------
  exportReport(): void {
    this.toast.info('Export', 'Export functionality will be implemented soon');
  }

  downloadRegistrationForm(): void {
    try {
      this.copService.downloadRegistrationFormPdf();
      this.toast.success('Success', 'Registration form downloaded successfully');
    } catch (error) {
      console.error('Error downloading registration form:', error);
      this.toast.error('Error', 'Failed to download registration form');
    }
  }

  // permissions (optional)
  canCreate(): boolean { return this.auth.hasPermission('ROLE_CREATE_COP'); }
}
