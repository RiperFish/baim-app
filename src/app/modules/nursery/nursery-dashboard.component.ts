import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { NurseryService } from '../../services/nursery.service';
import { ToastService } from '../../services/toast.service';
import { Nursery } from '../../models/nursery.model';

type NurseryStats = {
  totalNurseries: number;
  byStatus?: Record<string, number | unknown>;
  byDistrict?: Record<string, number | unknown>;
  lastUpdated?: string | Date;
  [k: string]: any;
};

@Component({
  selector: 'app-nursery-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe, TitleCasePipe, DecimalPipe],
  templateUrl: './nursery-dashboard.component.html',
  styleUrls: ['./nursery-dashboard.component.css'],
})
export class NurseryDashboardComponent implements OnInit, OnDestroy {
  private sub = new Subscription();

  // ---- Stats (safe defaults) ----
  stats: NurseryStats = { totalNurseries: 0 };
  totalNurseries = 0;
  approvedCount = 0;
  pendingCount = 0;
  rejectedCount = 0;

  // Regional breakdown used by template
  regionalData: { region: string; count: number; percentage: number }[] = [];

  // Recent list
  recentNurseries: Nursery[] = [];

  // KPIs expected by the template
  activeNurseries = 0;
  homeScaleNurseries = 0;
  totalPlantTypes = 0;

  constructor(
      private nurseryService: NurseryService,
      private toast: ToastService
  ) {}

  downloadRegistrationForm(): void {
    try {
      this.nurseryService.downloadRegistrationFormPdf();
    } catch (error) {
      console.error('Error downloading registration form:', error);
    }
  }

  ngOnInit(): void {
    // Load stats for summary cards
    this.nurseryService.getStats().subscribe({
      next: (stats) => {
        this.totalNurseries = stats?.totalNurseries || 0;
        this.activeNurseries = stats?.activeNurseries || 0;
        this.totalPlantTypes = stats?.totalPlantTypes || 0;
        this.homeScaleNurseries = stats?.homeScaleNurseries || 0;
      },
      error: (err) => console.error('Failed to load stats', err)
    });

    // Load nurseries list (for recent registrations + region breakdown)
    this.nurseryService.getAll().subscribe({
      next: (res: any) => {
        // Handle flexible API structure (data/items/array)
        const nurseries: any[] = res?.data || res?.items || res || [];

        //  Sort by createdDate (newest first)
        this.recentNurseries = [...nurseries]
            .sort((a, b) => new Date(b.createdDate).getTime() - new Date(a.createdDate).getTime())
            .slice(0, 5);

        //  Compute regional distribution
        this.buildRegionalData(nurseries);
      },
      error: (err) => console.error('Failed to load nurseries', err)
    });
  }

  private buildRegionalData(nurseries: any[]): void {
    if (!nurseries?.length) {
      this.regionalData = [];
      return;
    }

    const districtCounts: Record<string, number> = {};
    nurseries.forEach((n: any) => {
      const districtName = this.getDistrictName(n.district);
      if (districtName) {
        districtCounts[districtName] = (districtCounts[districtName] || 0) + 1;
      }
    });

    const total = nurseries.length;
    this.regionalData = Object.entries(districtCounts).map(([region, count]) => ({
      region,
      count,
      percentage: (count / total) * 100
    }));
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

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }



}
