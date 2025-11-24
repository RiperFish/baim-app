import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { AgroprocessorService, AgroprocessorMinimal } from '../../services/agroprocessor.service';
import { Agroprocessor } from '../../models/agroprocessor.model';

@Component({
    selector: 'app-agroprocessors-dashboard',
    standalone: true,
    imports: [CommonModule, RouterModule],
    templateUrl: './agroprocessors-dashboard.component.html',
    styleUrls: ['./agroprocessors-dashboard.component.css']
})
export class AgroprocessorsDashboardComponent implements OnInit, OnDestroy {
    totalProcessors = 0;
    activeAgroprocessors = 0;
    totalCapacity = 0;
    totalProducts = 0;
    recent: AgroprocessorMinimal[] = [];
    regionalData: { region: string; count: number; percentage: number }[] = [];
    recentAgroprocessors: Agroprocessor[] = [];

    loading = false;
    error?: string;
    private sub = new Subscription();

    constructor(private agroSvc: AgroprocessorService) {}

    downloadRegistrationForm(): void {
        try {
            this.agroSvc.downloadRegistrationFormPdf();
        } catch (error) {
            console.error('Error downloading registration form:', error);
        }
    }

    ngOnInit(): void {
        // Try to load stats from backend, but also load all data to compute stats
        this.loadStats();
        this.loadAllAgroprocessors();
    }

    private loadStats(): void {
        this.agroSvc.getStats().subscribe({
            next: (stats) => {
                // Only use stats if they have meaningful data
                if (stats && (stats.total > 0 || stats.active > 0)) {
                    this.totalProcessors = stats.total ?? 0;
                    this.activeAgroprocessors = stats.active ?? 0;
                    this.totalProducts = stats.totalProducts ?? 0;
                    this.totalCapacity = stats.totalCapacity ?? 0;
                    if (stats.byDistrict && Object.keys(stats.byDistrict).length > 0) {
                        this.regionalData = Object.entries(stats.byDistrict ?? {}).map(([district, count]: [string, any]) => ({
                            region: district,
                            count,
                            percentage: this.totalProcessors ? (count / this.totalProcessors) * 100 : 0,
                        }));
                    }
                }
            },
            error: (err) => {
                console.error('Failed to load stats from backend, will compute from data', err);
            }
        });
    }

    private loadAllAgroprocessors(): void {
        this.loading = true;

        // Try getAllDetailed first (like reports component), fallback to getAllAgroprocessors
        this.agroSvc.getAllDetailed().subscribe({
            next: (response: any) => {
                // Process the response (handles various structures)
                this.processAgroprocessorsData(response);
            },
            error: (err) => {
                console.error('Dashboard: getAllDetailed failed, trying getAllAgroprocessors...', err);
                // Fallback to getAllAgroprocessors
                this.agroSvc.getAllAgroprocessors().subscribe({
                    next: (fallbackData: any) => {
                        this.processAgroprocessorsData(fallbackData);
                    },
                    error: (fallbackErr) => {
                        this.error = 'Failed to load agroprocessors';
                        this.loading = false;
                    }
                });
            }
        });
    }

    private processAgroprocessorsData(data: any): void {
        // Handle flexible API structure (data/items/array)
        let agroprocessors: Agroprocessor[] = [];
        
        if (Array.isArray(data)) {
            agroprocessors = data;
        } else if (data?.data && Array.isArray(data.data)) {
            agroprocessors = data.data;
        } else if (data?.items && Array.isArray(data.items)) {
            agroprocessors = data.items;
        } else if (data?.content && Array.isArray(data.content)) {
            agroprocessors = data.content;
        } else {
            console.warn('Dashboard: Unexpected data structure:', data);
            agroprocessors = [];
        }

        if (!agroprocessors || agroprocessors.length === 0) {
            console.warn('Dashboard: No agroprocessors to process');
            this.loading = false;
            return;
        }

        // Compute stats from the data
        this.computeStats(agroprocessors);

        // Sort by createdDate (newest first) and take first 5
        this.recentAgroprocessors = [...agroprocessors]
            .sort((a, b) => {
                const dateA = new Date(a.createdDate || 0).getTime();
                const dateB = new Date(b.createdDate || 0).getTime();
                return dateB - dateA;
            })
            .slice(0, 5);

        // Compute regional distribution
        this.buildRegionalData(agroprocessors);

        this.loading = false;
    }

    private computeStats(agroprocessors: Agroprocessor[]): void {
        this.totalProcessors = agroprocessors.length;
        this.activeAgroprocessors = agroprocessors.filter(
            (ap) => (ap.status || '').toLowerCase() === 'active'
        ).length;

        // Count distinct products from linked products
        const productSet = new Set<string>();
        let totalCapacitySum = 0;

        agroprocessors.forEach((ap) => {
            // Count products from processingCapacityPerProduct
            if (ap.processingCapacityPerProduct && Array.isArray(ap.processingCapacityPerProduct)) {
                ap.processingCapacityPerProduct.forEach((p: any) => {
                    if (p?.productName) {
                        productSet.add(p.productName);
                    }
                    if (p?.capacity) {
                        totalCapacitySum += Number(p.capacity) || 0;
                    }
                });
            }
        });

        this.totalProducts = productSet.size;
        this.totalCapacity = totalCapacitySum;

        // If stats endpoint didn't return regional data, compute it here
        if (this.regionalData.length === 0) {
            this.buildRegionalData(agroprocessors);
        }
    }

    private buildRegionalData(agroprocessors: Agroprocessor[]): void {
        if (!agroprocessors?.length) {
            this.regionalData = [];
            return;
        }

        const districtCounts: Record<string, number> = {};
        agroprocessors.forEach((ap: any) => {
            const districtName = this.getDistrictName(ap.district);
            if (districtName) {
                districtCounts[districtName] = (districtCounts[districtName] || 0) + 1;
            }
        });

        const total = this.totalProcessors || agroprocessors.length;
        this.regionalData = Object.entries(districtCounts).map(([region, count]) => ({
            region,
            count,
            percentage: total ? (count / total) * 100 : 0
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
