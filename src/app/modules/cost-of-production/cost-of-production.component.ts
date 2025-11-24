import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  FormArray,
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { CostOfProductionService } from '../../services/cost-of-production.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';

import {
  CostOfProduction as Cop,
  CopLookups,
} from '../../models/cost-of-production.model';

import { CopTemplateService } from '../../services/cop-template.service';
import { CopTemplate } from '../../models/cop-template.model';
import { ChangeDetectorRef } from '@angular/core';


type Ref = { uuid: string; name: string };

type CopSearchFilters = {
  q?: string;
  districtUuid?: string;
  commodityUuid?: string;
  season?: string;
  productionSystem?: string;
  status?: string;
  approvalStatus?: string;
};

@Component({
  selector: 'app-cost-of-production',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './cost-of-production.component.html',
  styleUrls: ['./cost-of-production.component.css'],
})
export class CostOfProductionComponent implements OnInit {
  copForm!: FormGroup;
  showForm = false; // legacy inline create form (kept if you still use it)
  isLoading = false;

  // Data
  copRecords: Cop[] = [];
  filteredCopRecords: Cop[] = [];
  
  // Pagination
  currentPage = 0;
  pageSize = 20;
  totalCount = 0;
  totalPages = 0;

  // Lookups
  seasons: string[] = [];
  productionSystems: string[] = [];
  farmSizeCategories: string[] = [];
  farmSizeUnits: string[] = [];
  frequencyUnits: string[] = [];
  costTypes: string[] = [];
  districts: Ref[] = [];
  units: Ref[] = [];
  commodities: Ref[] = [];
  searchFilters: CopSearchFilters = {};
  
  // Year filtering
  availableYears: number[] = [];
  selectedYear: number = new Date().getFullYear(); // Default to current year
  
  // Track current filter values for year switching
  currentSearchText: string = '';
  currentDistrictUuid: string = '';
  currentCommodityUuid: string = '';
  currentSeason: string = '';
  currentSystem: string = '';
  currentStatus: string = '';
  selectedApprovalStatus: string = '';

  // ----- Template modal state -----
  showTemplateModal = false;
  isLoadingTemplates = false;
  templateSearch = '';
  templates: CopTemplate[] = [];
  templateForm!: FormGroup;

  constructor(
      private fb: FormBuilder,
      private copService: CostOfProductionService,
      private toast: ToastService,
      private auth: AuthService,
      private router: Router,
      private confirmationService: ConfirmationService,
      private templateService: CopTemplateService,
      private cdr: ChangeDetectorRef
  ) {}

  downloadRegistrationForm(): void {
    try {
      this.copService.downloadRegistrationFormPdf();
      this.toast.success('Success', 'Registration form downloaded successfully');
    } catch (error) {
      console.error('Error downloading registration form:', error);
      this.toast.error('Error', 'Failed to download registration form');
    }
  }

  ngOnInit(): void {
    this.buildForm();
    this.buildTemplateForm();
    this.loadLookups();
    // Load all records first to extract years, then load paginated records
    this.loadAllRecordsForYears();
  }

  // ---------- Form ----------
  private buildForm(): void {
    this.copForm = this.fb.group({
      // Associations
      name: [''],
      commodityUuid: ['', Validators.required],
      districtUuid: ['', Validators.required],
      unitUuid: ['', Validators.required],

      // Enums / meta
      season: ['', Validators.required],
      productionSystem: ['', Validators.required],
      farmSizeCategory: ['', Validators.required],
      farmSizeUnit: ['', Validators.required],
      status: ['active', Validators.required],
      copType: ['Crop'],

      // Meta / details
      farmerName: [''],
      dataCollector: [''],
      farmAddress: [''],
      notes: [''],

      // Numeric / dates
      farmSize: [null, [Validators.min(0)]],
      totalProduction: [null, [Validators.min(0)]],
      testDate: [''],

      // GPS reference (optional uuid)
      farmGpsCoordinatesUuid: [''],

      // Input details (array)
      inputDetails: this.fb.array([]),
    });
  }

  private buildTemplateForm(): void {
    this.templateForm = this.fb.group({
      templateUuid: ['', Validators.required],
      name: [''],
      // Optional overrides:
      districtUuid: [''],
      testDate: [''], // send as YYYY-MM-DD
      farmSize: [null, [Validators.min(0)]],
      totalProduction: [null, [Validators.min(0)]],
      productionUnitUuid: [''],
    });
  }

  get inputDetailsArray(): FormArray {
    return this.copForm.get('inputDetails') as FormArray;
  }

  addInputDetail(): void {
    const g = this.fb.group({
      agriInputUuid: ['', Validators.required],
      quantity: [null, [Validators.required, Validators.min(0)]],
      unitUuid: ['', Validators.required],
      unitCost: [null, [Validators.required, Validators.min(0)]],
      costType: ['Variable', Validators.required],
      frequency: [1, [Validators.required, Validators.min(1)]],
      frequencyUnit: ['', Validators.required],

      // Phase 1 additions
      dosage: [null, [Validators.min(0)]],
      dosageUnitUuid: [''],
      applicationDate: [''],
      notes: [''],
    });
    this.inputDetailsArray.push(g);
  }

  removeInputDetail(index: number): void {
    this.inputDetailsArray.removeAt(index);
  }

  // ---------- Lookups ----------
  private loadLookups(): void {
    this.copService.lookups().subscribe({
      next: (lu: CopLookups) => {
        this.seasons = lu.seasons || [];
        this.productionSystems = lu.productionSystems || [];
        this.farmSizeCategories = lu.farmSizeCategories || [];
        this.farmSizeUnits = lu.farmSizeUnits || [];
        this.frequencyUnits = lu.frequencyUnits || [];
        this.costTypes = lu.costTypes || [];

        // Keep as objects so  bind UUID values
        this.districts = (lu.districts || []) as any;
        this.units = (lu.units || []) as any;
        this.commodities = (lu.commodities || []) as any;

        // Default production unit for template override form (first “Pound/LB” if present)
        const pound = this.units.find(u => {
          const n = (u.name || '').toLowerCase();
          return n === 'pound' || n === 'lb' || n === 'lbs';
        });
        if (pound && !this.templateForm.get('productionUnitUuid')?.value) {
          this.templateForm.patchValue({ productionUnitUuid: pound.uuid });
        }
      },
      error: () => this.toast.error('Lookups', 'Failed to load lookups'),
    });
  }

  // ---------- Data ----------
  private loadCopRecords(): void {
    this.isLoading = true;
    
    // For year filtering,  need to load all records for the selected year
    // Then paginate client-side. If no year filter, use server-side pagination.
    if (this.selectedYear) {
      // Load all records for year filtering (paginate client-side)
      this.copService.list({ page: 0, size: 10000 }).subscribe({
        next: (res) => {
          const allRecords = res.content || (Array.isArray(res) ? res : []);
          
          // Filter by year first
          const yearFiltered = allRecords.filter((r: Cop) => {
            if (r.testDate) {
              const recordYear = new Date(r.testDate).getFullYear();
              return recordYear === this.selectedYear;
            }
            return false;
          });
          
          // Store all year-filtered records
          this.copRecords = yearFiltered;
          this.totalCount = yearFiltered.length;
          this.totalPages = Math.ceil(this.totalCount / this.pageSize);
          
          // Apply other client-side filters and pagination
          this.applyClientSideFilters();
          
          this.isLoading = false;
        },
        error: () => {
          this.toast.error('Records', 'Failed to load records');
          this.isLoading = false;
        },
      });
    } else {
      // No year filter - use server-side pagination
      const params: any = {
        page: this.currentPage,
        size: this.pageSize,
        sort: 'createdDate',
        order: 'desc'
      };
      
      this.copService.list(params).subscribe({
        next: (res) => {
          // Handle different response formats
          if (res && res.content) {
            this.copRecords = res.content || [];
            this.totalCount = res.totalElements || res.total || res.content.length;
          } else if (Array.isArray(res)) {
            this.copRecords = res;
            this.totalCount = res.length;
          } else {
            this.copRecords = [];
            this.totalCount = 0;
          }
          
          // Calculate total pages
          this.totalPages = Math.ceil(this.totalCount / this.pageSize);
          
          // Apply client-side filtering (search, district, etc.)
          this.applyClientSideFilters();
          
          this.isLoading = false;
        },
        error: () => {
          this.toast.error('Records', 'Failed to load records');
          this.isLoading = false;
        },
      });
    }
  }
  
  // Load all records once to extract years (called on init)
  private loadAllRecordsForYears(): void {
    this.copService.list({ page: 0, size: 1000 }).subscribe({
      next: (res) => {
        const allRecords = res.content || (Array.isArray(res) ? res : []);
        // Extract years from this larger set
        const years = new Set<number>();
        const currentYear = new Date().getFullYear();
        
        allRecords.forEach((record: Cop) => {
          if (record.testDate) {
            const date = new Date(record.testDate);
            if (!isNaN(date.getTime())) {
              years.add(date.getFullYear());
            }
          }
        });
        
        years.add(currentYear);
        this.availableYears = Array.from(years).sort((a, b) => b - a);
        
        // Set default year
        if (this.availableYears.includes(currentYear)) {
          this.selectedYear = currentYear;
        } else if (this.availableYears.length > 0) {
          this.selectedYear = this.availableYears[0];
        }
        
        // Now load paginated records
        this.loadCopRecords();
      },
      error: () => {
        // If loading all fails, just proceed with pagination
        this.loadCopRecords();
      }
    });
  }
  
  // Apply client-side filters to paginated results
  private applyClientSideFilters(): void {
    const search = (this.currentSearchText || '').toLowerCase();

    // Apply all filters except year (year is already filtered in loadCopRecords if selected)
    let filtered = this.copRecords.filter((r) => {
      const matchesSearch =
          !search ||
          (r.name || '').toLowerCase().includes(search) ||
          (r.commodity?.name || '').toLowerCase().includes(search) ||
          (r.notes || '').toLowerCase().includes(search) ||
          (r.district?.name || '').toLowerCase().includes(search) ||
          (r.farmerName || '').toLowerCase().includes(search);

      const matchesDistrict =
          !this.currentDistrictUuid ||
          (r as any)?.districtRef?.uuid === this.currentDistrictUuid ||
          r.district?.uuid === this.currentDistrictUuid ||
          r.district === this.currentDistrictUuid ||
          (r as any).districtUuid === this.currentDistrictUuid;

      const matchesCommodity =
          !this.currentCommodityUuid || r.commodity?.uuid === this.currentCommodityUuid;

      const matchesSeason = !this.currentSeason || (r.season || '') === this.currentSeason;

      const matchesSystem = !this.currentSystem || (r.productionSystem || '') === this.currentSystem;

      const currentStatus = (r.status || '').toLowerCase();
      const matchesStatus =
          !this.currentStatus || currentStatus === this.currentStatus.toLowerCase();

      const currentApprovalStatus = (r.approvalStatus || '').toLowerCase();
      const matchesApprovalStatus =
          !this.selectedApprovalStatus || 
          currentApprovalStatus === this.selectedApprovalStatus.toLowerCase() ||
          (!r.approvalStatus && this.selectedApprovalStatus.toLowerCase() === 'pending');

      return (
          matchesSearch &&
          matchesDistrict &&
          matchesCommodity &&
          matchesSeason &&
          matchesSystem &&
          matchesStatus &&
          matchesApprovalStatus
      );
    });
    
    // Sort by created date descending (newest first)
    filtered.sort((a, b) => {
      // Get created date (handle both createdDate and createdAt)
      const getCreatedDate = (record: Cop): number => {
        const dateStr = record.createdDate || record.createdAt;
        if (dateStr) {
          const date = new Date(dateStr);
          if (!isNaN(date.getTime())) {
            return date.getTime();
          }
        }
        return 0; // Put records without dates at the end
      };
      
      const aDate = getCreatedDate(a);
      const bDate = getCreatedDate(b);
      
      // Sort by created date descending (newest first)
      return bDate - aDate;
    });
    
    // Update total count based on filtered results (if year filter is active)
    if (this.selectedYear) {
      this.totalCount = filtered.length;
      this.totalPages = Math.ceil(this.totalCount / this.pageSize);
    }
    
    // Apply pagination
    const startIndex = this.currentPage * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.filteredCopRecords = filtered.slice(startIndex, endIndex);
  }

  // Extract available years from COP records (from current page)
  private extractAvailableYears(): void {
    // Only add years from current page if not already loaded
    if (this.availableYears.length === 0) {
      const years = new Set<number>();
      const currentYear = new Date().getFullYear();
      
      this.copRecords.forEach(record => {
        if (record.testDate) {
          const date = new Date(record.testDate);
          if (!isNaN(date.getTime())) {
            years.add(date.getFullYear());
          }
        }
      });
      
      years.add(currentYear);
      this.availableYears = Array.from(years).sort((a, b) => b - a);
    }
  }

  // ---------- Actions ----------
  save(): void {
    if (this.copForm.invalid) {
      this.toast.warning('Validation', 'Please fill the required fields');
      this.copForm.markAllAsTouched();
      return;
    }
    
    const formValue = this.copForm.value;
    
    // Generate default name if not provided
    let name = (formValue.name && formValue.name.trim()) || null;
    if (!name) {
      const parts: string[] = [];
      
      // Add commodity name
      if (formValue.commodityUuid) {
        const commodity = this.commodities.find(c => c.uuid === formValue.commodityUuid);
        if (commodity?.name) {
          parts.push(commodity.name);
        }
      }
      
      // Add district name
      if (formValue.districtUuid) {
        const district = this.districts.find(d => d.uuid === formValue.districtUuid);
        if (district?.name) {
          parts.push(district.name);
        }
      }
      
      // Add year from testDate or current year
      let year: number | null = null;
      if (formValue.testDate) {
        const date = new Date(formValue.testDate);
        if (!isNaN(date.getTime())) {
          year = date.getFullYear();
        }
      }
      if (!year) {
        year = new Date().getFullYear();
      }
      parts.push(String(year));
      
      // Construct name if  have at least one part
      if (parts.length > 0) {
        name = parts.join(' - ');
      }
    }
    
    // Create payload with generated name
    const payload = { ...formValue, name };
    
    this.copService.create(payload).subscribe({
      next: (rec: Cop) => {
        this.toast.success('Created', 'Record saved successfully');
        this.showForm = false;
        this.copForm.reset({ status: 'active', copType: 'Crop' });
        (this.copForm.get('inputDetails') as FormArray).clear();
        if ((rec as any)?.uuid) {
          this.router.navigate(['/cost-of-production/view', (rec as any).uuid]);
        } else {
          this.loadCopRecords();
        }
      },
      error: (err) => {
        // Handle session expiration specifically
        if (err?.status === 401) {
          this.toast.error(
            'Session Expired', 
            'Your session expired while saving. Please sign in again and try again.'
          );
        } else {
          this.toast.error('Create', 'Could not save record');
        }
      },
    });
  }

  viewRecord(r: Cop): void {
    const uuid = (r as any)?.uuid;
    if (uuid) this.router.navigate(['/cost-of-production/view', uuid]);
  }

  deleteRecord(uuid: string) {
    const rec = this.copRecords.find(r => (r as any)?.uuid === uuid);
    const name = (rec as any)?.commodity?.name || (rec as any)?.commodityName || 'this record';
    this.confirmationService.confirmDelete(name).then((confirmed: boolean) => {
      if (!confirmed) return;
      this.copService.deleteCopRecord(uuid).subscribe({
        next: () => {
          this.toast.success('Deleted', 'Record deleted');
          this.loadCopRecords();
        },
        error: () => this.toast.error('Delete Failed', 'Could not delete record'),
      });
    });
  }

  // ---------- List helpers ----------
  isInputDetailFieldInvalid(i: number, name: string): boolean {
    const g = this.inputDetailsArray.at(i) as FormGroup;
    const c = g.get(name);
    return !!(c && c.invalid && (c.touched || c.dirty));
  }

  calculateInputTotal(i: number): number {
    const g = this.inputDetailsArray.at(i) as FormGroup;
    const q = Number(g.get('quantity')?.value ?? 0);
    const unitCost = Number(g.get('unitCost')?.value ?? 0);
    const freq = Number(g.get('frequency')?.value ?? 1);
    return (q * unitCost) * (freq || 1);
  }

  getCommodityName(r: Cop): string {
    return ((r as any)?.commodity?.name || (r as any)?.commodityName || '—');
  }
  getDistrict(r: Cop): string {
    return ((r as any)?.district?.toString?.() || (r as any)?.district || '—');
  }
  getStatus(r: Cop): string {
    return ((r as any)?.status || 'pending');
  }

  filterCop(
      searchText: string = '',
      districtUuid: string = '',
      commodityUuid: string = '',
      season: string = '',
      system: string = '',
      status: string = '',
      approvalStatus: string = ''
  ): void {
    // Store current filter values
    this.currentSearchText = searchText || '';
    this.currentDistrictUuid = districtUuid || '';
    this.currentCommodityUuid = commodityUuid || '';
    this.currentSeason = season || '';
    this.currentSystem = system || '';
    this.currentStatus = status || '';
    this.selectedApprovalStatus = approvalStatus || '';
    
    // Reset to first page when filters change
    this.currentPage = 0;
    
    // Reload records from server with new filters
    this.loadCopRecords();
  }

  // Method to change selected year
  selectYear(year: number): void {
    this.selectedYear = year;
    // Reset to first page when year changes
    this.currentPage = 0;
    // Reload records with new year filter
    this.loadCopRecords();
  }
  
  // Pagination methods
  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages) {
      this.currentPage = page;
      this.loadCopRecords();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadCopRecords();
    }
  }

  previousPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadCopRecords();
    }
  }

  changePageSize(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadCopRecords();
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

  // Expose Math to template
  Math = Math;

  // Helper to get current year for template
  getCurrentYear(): number {
    return new Date().getFullYear();
  }


  // =======================
  // Templates: UI workflow
  // =======================


  isUseTemplateDisabled(): boolean {
    return this.isLoadingTemplates || !this.templateForm?.get('templateUuid')?.value;
  }

  onTemplateSearch(term: string): void {
    this.templateSearch = (term || '').trim();
    this.loadTemplates();
  }

// ensure the selection actually sets the control + marks it touched
  selectTemplate(t: CopTemplate): void {
    if (!t?.uuid) return;
    this.templateForm.get('templateUuid')?.setValue(t.uuid);
    this.templateForm.get('templateUuid')?.markAsDirty();
    
    // Auto-generate a suggested name if name field is empty
    if (!this.templateForm.get('name')?.value && t.name) {
      const date = this.templateForm.get('testDate')?.value || new Date().toISOString().split('T')[0];
      const year = date ? new Date(date).getFullYear() : new Date().getFullYear();
      const suggestedName = `${t.name} - ${year}`;
      this.templateForm.patchValue({ name: suggestedName });
    }
    
    // Optional defaults from the template:
    if (!this.templateForm.get('farmSize')?.value && t.defaultFarmSize != null) {
      this.templateForm.patchValue({ farmSize: t.defaultFarmSize });
    }
    if (!this.templateForm.get('totalProduction')?.value && t.defaultTotalProduction != null) {
      this.templateForm.patchValue({ totalProduction: t.defaultTotalProduction });
    }
  }

  createFromTemplate(): void {
    // guard: template must be chosen
    const tplCtrl = this.templateForm.get('templateUuid');
    if (!tplCtrl?.value) {
      this.toast.warning('Template', 'Please select a template first.');
      tplCtrl?.markAsTouched();
      return;
    }

    // build overrides from the form (only truthy values)
    const v = this.templateForm.value;
    const selectedTemplate = this.templates.find(t => t.uuid === v.templateUuid);
    
    // Generate default name if not provided
    let name = (v.name && v.name.trim()) || null;
    if (!name && selectedTemplate) {
      const parts: string[] = [];
      
      // Add template name or commodity name
      if (selectedTemplate.name) {
        parts.push(selectedTemplate.name);
      } else if (selectedTemplate.commodity?.name) {
        parts.push(selectedTemplate.commodity.name);
      }
      
      // Add district name if selected
      if (v.districtUuid) {
        const district = this.districts.find(d => d.uuid === v.districtUuid);
        if (district?.name) {
          parts.push(district.name);
        }
      }
      
      // Add year from testDate or current year
      let year: number | null = null;
      if (v.testDate) {
        const date = new Date(v.testDate);
        if (!isNaN(date.getTime())) {
          year = date.getFullYear();
        }
      }
      if (!year) {
        year = new Date().getFullYear();
      }
      parts.push(String(year));
      
      // Construct name if  have at least one part
      if (parts.length > 0) {
        name = parts.join(' - ');
      }
    }
    
    const overrides: any = {};
    if (name) overrides.name = name;
    if (v.districtUuid) overrides.districtUuid = v.districtUuid;
    if (v.testDate) overrides.testDate = v.testDate; // 'YYYY-MM-DD' OK for backend
    if (v.farmSize != null) overrides.farmSize = Number(v.farmSize);
    if (v.totalProduction != null) overrides.totalProduction = Number(v.totalProduction);
    if (v.productionUnitUuid) overrides.productionUnitUuid = v.productionUnitUuid;

    this.isLoadingTemplates = true;
    this.templateService.instantiate(v.templateUuid, overrides).subscribe({
      next: (res) => {
        this.isLoadingTemplates = false;
        this.showTemplateModal = false;
        const uuid = (res as any)?.uuid;
        if (uuid) {
          this.toast.success('Created', 'COP created from template');
          this.router.navigate(['/cost-of-production/view', uuid]);
        } else {
          this.toast.info('Created', 'COP created (no UUID returned). Refreshing list…');
          this.loadCopRecords();
        }
      },
      error: (err) => {
        this.isLoadingTemplates = false;
        const msg = err?.error?.message || 'Failed to create from template';
        this.toast.error('Create Failed', msg);
        // keep the modal open so the user can correct things
      }
    });
  }

  // Opens the modal and primes the form + results

// Fetch templates with current search term
  private loadTemplates(): void {
    this.isLoadingTemplates = true;
    const q = (this.templateSearch || '').trim();
    this.templateService.list({ q, max: 50, page: 0 }).subscribe({
      next: (page) => {
        this.templates = page?.content || [];
        this.isLoadingTemplates = false;
      },
      error: (err) => {
        this.isLoadingTemplates = false;
        this.templates = [];
        console.warn('[Templates] load failed', err);
      }
    });
  }
  openTemplateModal(evt?: Event): void {
    evt?.preventDefault();
    this.templateSearch = '';
    this.showTemplateModal = true;

    // reset override form
    this.templateForm.reset({
      templateUuid: '',
      name: '',
      districtUuid: '',
      testDate: '',
      farmSize: null,
      totalProduction: null,
      productionUnitUuid: this.templateForm.get('productionUnitUuid')?.value || ''
    });

    this.loadTemplates();

    // if anything prevented change detection (rare), nudge it:
    this.cdr.detectChanges();
  }

  closeTemplateModal(): void {
    this.showTemplateModal = false;
    this.cdr.detectChanges();
  }


  // ---------- Permission helpers ----------
  canCreateCOP(): boolean {
    return this.auth.hasPermission('ROLE_CREATE_COP');
  }
  canEditCOP(): boolean {
    return this.auth.hasPermission('ROLE_EDIT_COP');
  }
  canDeleteCOP(): boolean {
    return (
        this.auth.hasPermission('ROLE_DELETE_COP') ||
        this.auth.hasPermission('ROLE_EDIT_COP')
    );
  }



}
