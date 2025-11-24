import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PlantApiService } from '../../services/plant.service';
import { PlantSpecies, PlantVariety, SpeciesQuery, VarietyQuery } from '../../models/plant.model';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

interface SpeciesWithVarieties {
  species: PlantSpecies;
  varieties: PlantVariety[];
  varietyCount: number;
  isExpanded: boolean;
}

@Component({
  selector: 'app-plant-relationships',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './plant-relationships.component.html',
  styleUrls: ['./plant-relationships.component.css']
})
export class PlantRelationshipsComponent implements OnInit {
  speciesWithVarieties: SpeciesWithVarieties[] = [];
  filteredSpeciesWithVarieties: SpeciesWithVarieties[] = [];
  isLoading = false;
  
  // Search and filter controls
  searchTerm = '';
  selectedCategory = '';
  selectedPropagationMethod = '';
  showOnlyWithVarieties = false;
  showOnlyPriority = false;
  showOnlyMarketable = false;
  
  // Statistics
  totalSpecies = 0;
  totalVarieties = 0;
  speciesWithVarietiesCount = 0;
  speciesWithoutVarietiesCount = 0;
  
  // Categories and propagation methods from API
  categories: { value: string; displayName: string; }[] = [];
  propagationMethods: { value: string; displayName: string; }[] = [];

  constructor(
    private plantService: PlantApiService,
    private authService: AuthService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    // Check permission to view plants
    if (!this.canViewPlants()) {
      this.toastService.error('Access Denied', 'You do not have permission to view plant data');
      return;
    }
    
    this.loadCategories();
    this.loadPropagationMethods();
    this.loadPlantRelationships();
  }

  loadCategories() {
    this.plantService.plantCategories$.subscribe(categories => {
      this.categories = categories;
    });
  }

  loadPropagationMethods() {
    this.plantService.propagationMethods$.subscribe(methods => {
      this.propagationMethods = methods;
    });
  }

  loadPlantRelationships() {
    this.isLoading = true;
    
    // Load all species first
    const speciesQuery: SpeciesQuery = {
      max: 200,
      sort: 'commonName',
      order: 'asc'
    };

    this.plantService.listSpecies(speciesQuery).subscribe({
      next: (speciesPage) => {
        const species = speciesPage.data;
        this.totalSpecies = species.length;
        
        // Load varieties for each species
        const varietyPromises = species.map(s => {
          if (s.uuid) {
            const varietyQuery: VarietyQuery = {
              speciesUuid: s.uuid,
              max: 50,
              sort: 'varietyName',
              order: 'asc'
            };
            return this.plantService.listVarieties(varietyQuery).toPromise();
          }
          return Promise.resolve({ data: [], total: 0, offset: 0, max: 0 });
        });

        Promise.all(varietyPromises).then(varietyPages => {
          this.speciesWithVarieties = species.map((s, index) => {
            const varieties = varietyPages[index]?.data || [];
            return {
              species: s,
              varieties: varieties,
              varietyCount: varieties.length,
              isExpanded: false
            };
          });

          this.calculateStatistics();
          this.applyFilters();
          this.isLoading = false;
        }).catch(error => {
          console.error('Error loading varieties:', error);
          this.isLoading = false;
          this.toastService.error('Error', 'Failed to load plant varieties');
        });
      },
      error: (error) => {
        console.error('Error loading species:', error);
        this.isLoading = false;
        this.toastService.error('Error', 'Failed to load plant species');
      }
    });
  }

  calculateStatistics() {
    this.totalVarieties = this.speciesWithVarieties.reduce((sum, s) => sum + s.varietyCount, 0);
    this.speciesWithVarietiesCount = this.speciesWithVarieties.filter(s => s.varietyCount > 0).length;
    this.speciesWithoutVarietiesCount = this.speciesWithVarieties.filter(s => s.varietyCount === 0).length;
  }

  applyFilters() {
    this.filteredSpeciesWithVarieties = this.speciesWithVarieties.filter(item => {
      const species = item.species;
      const varieties = item.varieties;
      
      // Search term filter
      const searchMatch = !this.searchTerm || 
        species.commonName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        species.scientificName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        varieties.some(v => 
          v.commonName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
          v.varietyName?.toLowerCase().includes(this.searchTerm.toLowerCase())
        );
      
      // Category filter
      const categoryMatch = !this.selectedCategory || species.category === this.selectedCategory;
      
      // Propagation method filter
      const propagationMatch = !this.selectedPropagationMethod || 
        varieties.some(v => v.propagationMethod === this.selectedPropagationMethod);
      
      // Varieties filter
      const varietiesMatch = !this.showOnlyWithVarieties || item.varietyCount > 0;
      
      // Priority filter
      const priorityMatch = !this.showOnlyPriority || 
        species.plantPriority || varieties.some(v => v.plantPriority);
      
      // Marketable filter
      const marketableMatch = !this.showOnlyMarketable || 
        species.marketPlant || varieties.some(v => v.marketPlant);
      
      return searchMatch && categoryMatch && propagationMatch && varietiesMatch && priorityMatch && marketableMatch;
    });
  }

  toggleSpeciesExpansion(index: number) {
    this.filteredSpeciesWithVarieties[index].isExpanded = !this.filteredSpeciesWithVarieties[index].isExpanded;
  }

  expandAll() {
    this.filteredSpeciesWithVarieties.forEach(item => item.isExpanded = true);
  }

  collapseAll() {
    this.filteredSpeciesWithVarieties.forEach(item => item.isExpanded = false);
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  getPropagationMethodDisplayName(method: string): string {
    return this.plantService.getPropagationMethodDisplayName(method);
  }

  getCategoryIcon(category?: string): string {
    const icons: Record<string, string> = {
      'FRUIT': 'fas fa-apple-alt',
      'VEGETABLE': 'fas fa-carrot',
      'ORNAMENTAL': 'fas fa-flower',
      'HERB': 'fas fa-leaf',
      'GRAIN': 'fas fa-wheat',
      'LEGUME': 'fas fa-seedling',
      'ROOT': 'fas fa-carrot',
      'TUBER': 'fas fa-circle',
      'SPICE': 'fas fa-pepper-hot',
      'TREE': 'fas fa-tree',
      'SHRUB': 'fas fa-tree',
      'VINE': 'fas fa-vine',
      'OTHER': 'fas fa-leaf'
    };
    return icons[category || 'OTHER'] || 'fas fa-leaf';
  }

  getPropagationIcon(method?: string): string {
    const icons: Record<string, string> = {
      'SEED': 'fas fa-seedling',
      'CUTTING': 'fas fa-cut',
      'GRAFTING': 'fas fa-tree',
      'TISSUE_CULTURE': 'fas fa-flask',
      'LAYERING': 'fas fa-layer-group',
      'DIVISION': 'fas fa-expand-arrows-alt',
      'OTHER': 'fas fa-leaf'
    };
    return icons[method || 'OTHER'] || 'fas fa-leaf';
  }

  // Permission check methods
  canViewPlants(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }

  canCreatePlants(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canEditPlants(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }
}