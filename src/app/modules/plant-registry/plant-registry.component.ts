import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { PlantApiService } from '../../services/plant.service';
import { AuthService } from '../../services/auth.service';
import {
  PlantSpecies,
  CreatePlantSpeciesRequest,
  SpeciesQuery,
  PlantCategory
} from '../../models/plant.model';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';

@Component({
  selector: 'app-plant-registry',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './plant-registry.component.html',
  styleUrls: ['./plant-registry.component.css']
})
export class PlantRegistryComponent implements OnInit {
  showForm = false;
  isLoading = false;
  species: PlantSpecies[] = [];
  filteredSpecies: PlantSpecies[] = [];
  speciesForm: FormGroup;
  searchFilters: SpeciesQuery = {};

  // Pagination
  currentPage = 0;
  pageSize = 20;
  totalRecords = 0;

  // Categories from API
  categories: { value: string; displayName: string; }[] = [];

  // Expose Math to template
  Math = Math;

  constructor(
    private fb: FormBuilder,
    private plantService: PlantApiService,
    private toastService: ToastService,
    private confirmationService: ConfirmationService,
    private authService: AuthService
  ) {
    this.speciesForm = this.createForm();
  }

  ngOnInit() {
    this.loadSpecies();
    this.loadCategories();
  }

  loadCategories() {
    this.plantService.plantCategories$.subscribe(categories => {
      this.categories = categories;
    });
  }

  createForm(): FormGroup {
    return this.fb.group({
      commonName: ['', Validators.required],
      scientificName: [''],
      speciesName: [''],
      family: [''],
      category: [''],
      description: [''],
      code: [''],
      plantPriority: [false],
      marketPlant: [false],
      isActive: [true]
    });
  }

  loadSpecies() {
    this.isLoading = true;
    const query: SpeciesQuery = {
      ...this.searchFilters,
      max: this.pageSize,
      offset: this.currentPage * this.pageSize,
      sort: 'commonName',
      order: 'asc'
    };

    this.plantService.listSpecies(query).subscribe({
      next: (page) => {
        this.species = page.data;
        this.filteredSpecies = page.data;
        this.totalRecords = page.total;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading species:', error);
        this.toastService.error('Error', 'Failed to load plant species');
        this.isLoading = false;
      }
    });
  }

  onSubmit() {
    if (this.speciesForm.valid) {
      this.isLoading = true;

      const request: CreatePlantSpeciesRequest = {
        commonName: this.speciesForm.value.commonName.trim(),
        scientificName: this.speciesForm.value.scientificName?.trim() || undefined,
        speciesName: this.speciesForm.value.speciesName?.trim() || undefined,
        family: this.speciesForm.value.family?.trim() || undefined,
        category: this.speciesForm.value.category || undefined,
        description: this.speciesForm.value.description?.trim() || undefined,
        code: this.speciesForm.value.code?.trim() || undefined,
        plantPriority: this.speciesForm.value.plantPriority || false,
        marketPlant: this.speciesForm.value.marketPlant || false,
        isActive: this.speciesForm.value.isActive !== false
      };

      this.plantService.createSpecies(request).subscribe({
        next: () => {
          this.isLoading = false;
          this.toastService.success('Success', 'Plant species registered successfully');
          this.cancelForm();
          this.loadSpecies();
        },
        error: (error) => {
          this.isLoading = false;
          console.error('Error creating species:', error);
          this.toastService.error('Error', 'Failed to register plant species');
        }
      });
    }
  }

  cancelForm() {
    this.showForm = false;
    this.speciesForm.reset();
    this.speciesForm.patchValue({ isActive: true });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.speciesForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  filterSpecies(searchTerm?: string, category?: string, family?: string, activeStatus?: string) {
    let isActive: boolean | undefined;
    if (activeStatus === 'true') {
      isActive = true;
    } else if (activeStatus === 'false') {
      isActive = false;
    } else {
      isActive = undefined;
    }

    this.searchFilters = {
      commonName: searchTerm,
      category: category as PlantCategory,
      family: family,
      isActive: isActive
    };

    this.currentPage = 0; // Reset to first page
    this.loadSpecies();
  }

  /* clearFilters() {
    this.searchFilters = {};
    this.currentPage = 0;
    this.loadSpecies();
  } */
  clearFilters(
    searchInput: HTMLInputElement, categoryFilter: HTMLSelectElement, familyFilter: HTMLInputElement, activeFilter: HTMLSelectElement
  ) {
    searchInput.value = '';
    categoryFilter.value = '';
    familyFilter.value = '';
    activeFilter.value = '';
    // Re-apply filter with cleared values
    this.filterSpecies('', '', '', '');
  }

  deleteSpecies(uuid: string) {
    const species = this.species.find(s => s.uuid === uuid);
    const name = species ? `${species.commonName}` : 'this species';

    this.confirmationService.confirmDelete(name).then(confirmed => {
      if (confirmed) {
        if (species?.uuid) {
          this.plantService.deleteSpecies(species.uuid).subscribe({
            next: () => {
              this.toastService.success('Success', 'Plant species deleted successfully');
              this.loadSpecies();
            },
            error: (error) => {
              console.error('Error deleting species:', error);
              this.toastService.error('Error', 'Failed to delete plant species');
            }
          });
        }
      }
    });
  }

  updateStatus(uuid: string, isActive: boolean) {
    const species = this.species.find(s => s.uuid === uuid);
    const action = isActive ? 'activate' : 'deactivate';
    this.confirmationService.confirmAction(
      'Update Status',
      `Are you sure you want to ${action} this plant species?`,
      'warning'
    ).then(confirmed => {
      if (confirmed && species?.uuid) {
        this.plantService.updateSpecies(species.uuid, { isActive }).subscribe({
          next: () => {
            this.toastService.info('Status Updated', `Plant species ${action}d successfully`);
            this.loadSpecies();
          },
          error: (error) => {
            console.error('Error updating status:', error);
            this.toastService.error('Error', 'Failed to update status');
          }
        });
      }
    });
  }

  // Pagination methods
  nextPage() {
    if ((this.currentPage + 1) * this.pageSize < this.totalRecords) {
      this.currentPage++;
      this.loadSpecies();
    }
  }

  previousPage() {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadSpecies();
    }
  }

  goToPage(page: number) {
    if (page >= 0 && page < this.totalPages) {
      this.currentPage = page;
      this.loadSpecies();
    }
  }

  changePageSize(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadSpecies();
  }

  get totalPages(): number {
    return Math.ceil(this.totalRecords / this.pageSize);
  }

  get hasNextPage(): boolean {
    return (this.currentPage + 1) * this.pageSize < this.totalRecords;
  }

  get hasPreviousPage(): boolean {
    return this.currentPage > 0;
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

  trackByUuid(_: number, species: PlantSpecies): string {
    return species.uuid || '';
  }

  // Helper methods
  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  // RBAC methods
  canViewSpecies(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }

  canCreateSpecies(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canEditSpecies(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }

  canDeleteSpecies(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Plant');
  }
}