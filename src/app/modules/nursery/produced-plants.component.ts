import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NurseryService } from '../../services/nursery.service';
import { PlantApiService } from '../../services/plant.service';
import { ProducedPlant } from '../../models/nursery.model';
import { PlantVariety, VarietyQuery } from '../../models/plant.model';
import { Nursery } from '../../models/nursery.model';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterModule],
  selector: 'app-produced-plants',
  templateUrl: './produced-plants.component.html',
  styleUrls: ['./produced-plants.component.css']
})
export class ProducedPlantsComponent implements OnInit {
  producedPlants: ProducedPlant[] = [];
  filteredProducedPlants: ProducedPlant[] = [];
  nurseries: Nursery[] = [];
  plantVarieties: PlantVariety[] = [];
  plantTypes: string[] = [];
  propagationMethods: string[] = [];
  availabilityOptions: string[] = [];
  technologyOptions: string[] = [];

  constructor(
    private nurseryService: NurseryService,
    private plantApiService: PlantApiService,
    private toastService: ToastService,
    private authService: AuthService
  ) { }

  ngOnInit() {
    // Check permission to view plants
    if (!this.canViewPlants()) {
      this.toastService.error('Access Denied', 'You do not have permission to view plant production data');
      return;
    }
    this.loadNurseries();
    this.loadPlantVarieties();
  }

  loadNurseries() {
    this.nurseryService.getAll().subscribe({
      next: (nurseries: Nursery[]) => {
        this.nurseries = nurseries;
        this.loadProducedPlants();
      },
      error: (error: any) => {
        this.toastService.error('Error', 'Failed to load nurseries');
      }
    });
  }

  loadPlantVarieties() {
    // Load all plant varieties to enrich ProducedPlant data
    this.plantApiService.listVarieties({ max: 200 }).subscribe({
      next: (page) => {
        this.plantVarieties = page.data;
      },
      error: (error) => {
        console.error('Error loading plant varieties:', error);
        this.plantVarieties = [];
      }
    });
  }

  loadProducedPlants() {
    // Extract all produced plants from nurseries
    this.producedPlants = this.nurseries.flatMap(nursery =>
      nursery.producedPlants.map(plant => ({
        ...plant,
        nurseryId: nursery.uuid // Ensure nurseryId is set
      }))
    );

    this.filteredProducedPlants = this.producedPlants;
    this.initializeFilterOptions();
  }

  initializeFilterOptions() {
    // Extract unique plant types
    this.plantTypes = [...new Set(this.producedPlants
      .map(plant => plant.plantType)
      .filter(type => type))];

    // Extract unique propagation methods
    this.propagationMethods = [...new Set(this.producedPlants
      .map(plant => plant.propagationMethod)
      .filter(method => method))] as string[];

    // Extract unique availability options
    this.availabilityOptions = [...new Set(this.producedPlants
      .map(plant => plant.availability)
      .filter(availability => availability))] as string[];

    // Extract unique technology options
    this.technologyOptions = [...new Set(this.producedPlants
      .map(plant => plant.technologyUsed)
      .filter(technologyUsed => technologyUsed))] as string[];
  }

  filterProducedPlants(searchTerm: string, plantType: string, propagationMethod: string, availability: string, technology: string) {
    this.filteredProducedPlants = this.producedPlants.filter(plant => {
      const matchesSearch = !searchTerm ||
        plant.plantName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plant.plantVariety?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesType = !plantType || plant.plantType === plantType;
      const matchesPropagation = !propagationMethod || plant.propagationMethod === propagationMethod;
      const matchesAvailability = !availability || plant.availability === availability;
      const matchesTechnology = !technology || plant.technologyUsed === technology;

      return matchesSearch && matchesType && matchesPropagation && matchesAvailability && matchesTechnology;
    });
  }

  formatStringToCapitalized(value: string | undefined | null): string {
    if (!value) return '';

    return value
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/^\S/, (c) => c.toUpperCase());
  }

  getNurseryName(nurseryId: string | undefined): string {
    if (!nurseryId) {
      return 'N/A';
    }

    const nursery = this.nurseries.find(n => n.uuid === nurseryId);
    return nursery?.nameOfNursery || 'N/A';
  }

  clearFilters(
    searchInput: HTMLInputElement,
    typeFilter: HTMLSelectElement,
    propagationFilter: HTMLSelectElement,
    availabilityFilter: HTMLSelectElement,
    technologyFilter: HTMLSelectElement
  ) {
    searchInput.value = '';
    typeFilter.value = '';
    propagationFilter.value = '';
    availabilityFilter.value = '';
    technologyFilter.value = '';

    // Re-apply filter with cleared values
    this.filterProducedPlants('', '', '', '', '');
  }
  // Attempt to find matching PlantVariety for enriched display
  // Note: This is a weak link based on string matching. Consider adding plantVarietyId to ProducedPlant model.
  getEnrichedPlantInfo(producedPlant: ProducedPlant): PlantVariety | null {
    return this.plantVarieties.find(variety =>
      variety.commonName?.toLowerCase() === producedPlant.plantName?.toLowerCase() &&
      variety.varietyName?.toLowerCase() === producedPlant.plantVariety?.toLowerCase()
    ) || null;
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

  canDeletePlants(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Plant');
  }
}