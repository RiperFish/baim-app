import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PlantApiService } from '../../services/plant.service';
import { PlantSpecies, PlantVariety, PlantStats } from '../../models/plant.model';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-plant-registry-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './plant-registry-dashboard.component.html',
  styleUrls: ['./plant-registry-dashboard.component.css']
})
export class PlantRegistryDashboardComponent implements OnInit {
  // Core statistics
  stats: PlantStats = {
    totalSpecies: 0,
    totalVarieties: 0,
    activeSpecies: 0,
    activeVarieties: 0,
    byCategory: {},
    byPropagationMethod: {},
    byFamily: {},
    prioritySpecies: 0,
    marketableSpecies: 0,
    priorityVarieties: 0,
    marketableVarieties: 0
  };

  // Recent activity
  recentSpecies: PlantSpecies[] = [];
  recentVarieties: PlantVariety[] = [];

  // Quick insights
  topCategories: Array<{name: string, count: number, percentage: number}> = [];
  topFamilies: Array<{name: string, count: number, percentage: number}> = [];

  constructor(
    private plantService: PlantApiService,
    private toastService: ToastService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.loadDashboardData();
  }

  loadDashboardData() {
    // Load statistics
    this.plantService.getPlantStats().subscribe({
      next: (stats) => {
        this.stats = stats;
        this.calculateTopCategories();
        this.calculateTopFamilies();
      },
      error: (error) => {
        console.error('Error loading plant stats:', error);
        this.toastService.error('Error', 'Failed to load plant statistics');
      }
    });

    // Load recent species
    this.plantService.listSpecies({ max: 5, sort: 'createdDate', order: 'desc' }).subscribe({
      next: (page) => {
        this.recentSpecies = page.data;
      },
      error: (error) => {
        console.error('Error loading recent species:', error);
      }
    });

    // Load recent varieties
    this.plantService.listVarieties({ max: 5, sort: 'createdDate', order: 'desc' }).subscribe({
      next: (page) => {
        this.recentVarieties = page.data;
      },
      error: (error) => {
        console.error('Error loading recent varieties:', error);
      }
    });
  }

  private calculateTopCategories() {
    const maxCount = Math.max(...Object.values(this.stats.byCategory));
    this.topCategories = Object.entries(this.stats.byCategory)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([name, count]) => ({
        name: this.getCategoryDisplayName(name),
        count,
        percentage: maxCount > 0 ? (count / maxCount) * 100 : 0
      }));
  }

  private calculateTopFamilies() {
    const maxCount = Math.max(...Object.values(this.stats.byFamily));
    this.topFamilies = Object.entries(this.stats.byFamily)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([name, count]) => ({
        name,
        count,
        percentage: maxCount > 0 ? (count / maxCount) * 100 : 0
      }));
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      'FRUIT': 'fas fa-apple-alt',
      'VEGETABLE': 'fas fa-carrot',
      'ORNAMENTAL': 'fas fa-flower',
      'HERB': 'fas fa-leaf',
      'GRAIN': 'fas fa-wheat',
      'TREE': 'fas fa-tree',
      'OTHER': 'fas fa-seedling'
    };
    return icons[category] || 'fas fa-leaf';
  }

  exportReport() {
    const reportData = {
      generatedAt: new Date().toISOString(),
      statistics: this.stats,
      topCategories: this.topCategories,
      topFamilies: this.topFamilies,
      recentSpecies: this.recentSpecies.map(s => ({
        commonName: s.commonName,
        scientificName: s.scientificName,
        category: s.category,
        family: s.family,
        isActive: s.isActive,
        plantPriority: s.plantPriority,
        marketPlant: s.marketPlant
      })),
      recentVarieties: this.recentVarieties.map(v => ({
        commonName: v.commonName,
        varietyName: v.varietyName,
        propagationMethod: v.propagationMethod,
        maturityDays: v.maturityDays,
        isActive: v.isActive
      }))
    };

    const dataStr = JSON.stringify(reportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `plant-registry-dashboard-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    
    this.toastService.success('Report Exported', 'Plant registry dashboard data has been downloaded');
  }

  canViewHelp(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }
}