import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NurseryService } from '../../services/nursery.service';
import { AuthService } from '../../services/auth.service';
import { Nursery, NurserySearchFilters } from '../../models/nursery.model';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
  selector: 'app-nursery',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './nursery.component.html',
  styleUrls: ['./nursery.component.css']
})
export class NurseryComponent implements OnInit, OnDestroy {
  nurseries: Nursery[] = [];
  filteredNurseries: Nursery[] = [];
  searchFilters: NurserySearchFilters = {};

  // Pagination
  currentPage = 0;
  pageSize = 20;
  totalCount = 0;
  totalPages = 0;
  loading = false;

  // Filter options from backend
  districts: string[] = [];
  scales: string[] = [];
  types: string[] = [];
  businessModels: string[] = [];
  ownershipTypes: string[] = [];
  operationTypes: string[] = ['Producer', 'Trader'];

  // Debouncing for text inputs
  private searchSubject = new Subject<string>();
  private subscriptions = new Subscription();

  constructor(
    private nurseryService: NurseryService,
    private toastService: ToastService,
    private confirmationService: ConfirmationService,
    private authService: AuthService
  ) { }

  downloadRegistrationForm(): void {
    try {
      this.nurseryService.downloadRegistrationFormPdf();
      this.toastService.success('Success', 'Registration form downloaded successfully');
    } catch (error) {
      console.error('Error downloading registration form:', error);
      this.toastService.error('Error', 'Failed to download registration form');
    }
  }

  ngOnInit() {
    this.loadLookups();
    this.loadNurseries();

    // Setup debounced search
    this.subscriptions.add(
      this.searchSubject.pipe(
        debounceTime(300),
        distinctUntilChanged()
      ).subscribe(() => {
        this.currentPage = 0; // Reset to first page on search
        this.loadNurseries();
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  loadLookups() {
    this.nurseryService.getLookups().subscribe({
      next: (data) => {
        this.districts = data.districts || [];
        this.scales = data.scales || [];
        this.types = data.types || [];
        this.businessModels = data.businessModels || [];
        this.ownershipTypes = data.ownershipTypes || [];
        // Load operationTypes from backend if provided, otherwise use default
        this.operationTypes = data.operationTypes || ['Producer', 'Trader'];
      },
      error: (err) => {
        console.error('Failed to load lookups:', err);
      }
    });
  }

  formatStringToCapitalized(value: string): string {
    if (!value) return '';

    return value
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/^\S/, (c) => c.toUpperCase());
  }

  loadNurseries() {
    this.loading = true;
    const params: any = {
      max: this.pageSize,
      offset: this.currentPage * this.pageSize,
      sort: 'createdDate',
      order: 'desc'
    };

    // Add filters
    if (this.searchFilters.name) {
      params.name = this.searchFilters.name;
    }
    if (this.searchFilters.district) {
      params.district = this.searchFilters.district;
    }
    if (this.searchFilters.scale) {
      params.scale = this.searchFilters.scale;
    }
    if (this.searchFilters.type) {
      params.type = this.searchFilters.type;
    }
    if (this.searchFilters.businessModel) {
      params.businessModel = this.searchFilters.businessModel;
    }
    if (this.searchFilters.ownershipType) {
      params.ownershipType = this.searchFilters.ownershipType;
    }
    if (this.searchFilters.operationType) {
      params.operationType = this.searchFilters.operationType;
    }
    if (this.searchFilters.status) {
      params.status = this.searchFilters.status;
    }

    this.nurseryService.getAll(params).subscribe({
      next: (response: any) => {
        // Handle paginated response structure
        if (response && response.data) {
          this.filteredNurseries = response.data;
          this.totalCount = response.meta?.total || response.data.length;
        } else {
          this.filteredNurseries = Array.isArray(response) ? response : [];
          this.totalCount = this.filteredNurseries.length;
        }

        this.totalPages = Math.ceil(this.totalCount / this.pageSize);
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading nurseries:', err);
        this.toastService.error('Error', 'Failed to load nurseries');
        this.loading = false;
      }
    });
  }

  filterNurseries(searchTerm?: string, district?: string, ownershipType?: string, scale?: string, businessModel?: string, type?: string, operationType?: string) {
    this.searchFilters = {
      name: searchTerm || undefined,
      district: district || undefined,
      ownershipType: ownershipType || undefined,
      scale: scale || undefined,
      businessModel: businessModel || undefined,
      type: type || undefined,
      operationType: operationType || undefined
    };

    this.currentPage = 0; // Reset to first page when filters change
    this.loadNurseries();
  }
  clearFilters(
    searchInput: HTMLInputElement,
    districtFilter: HTMLSelectElement,
    typeFilter: HTMLSelectElement,
    ownershipTypeFilter: HTMLSelectElement,
    operationTypeFilter: HTMLSelectElement,
    scaleFilter: HTMLSelectElement,
    businessModelFilter: HTMLSelectElement
  ) {
    searchInput.value = '';
    districtFilter.value = '';
    typeFilter.value = '';
    ownershipTypeFilter.value = '';
    operationTypeFilter.value = '';
    scaleFilter.value = '';
    businessModelFilter.value = '';

    // Re-apply filter with cleared values
    this.filterNurseries('', '', '', '', '', '', '');
  }

  onSearchInput(value: string) {
    this.searchFilters.name = value || undefined;
    this.searchSubject.next(value);
  }

  // Pagination methods
  goToPage(page: number) {
    if (page >= 0 && page < this.totalPages) {
      this.currentPage = page;
      this.loadNurseries();
    }
  }

  nextPage() {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadNurseries();
    }
  }

  previousPage() {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadNurseries();
    }
  }

  changePageSize(size: number) {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadNurseries();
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

  deleteNursery(uuid: string) {
    const nursery = this.filteredNurseries.find(n => n.uuid === uuid);
    const name = nursery?.nameOfNursery || 'this nursery';

    this.confirmationService.confirmDelete(name).then(confirmed => {
      if (confirmed) {
        this.nurseryService.delete(uuid).subscribe({
          next: () => {
            this.toastService.success('Success', 'Nursery deleted successfully');
            this.loadNurseries();
          },
          error: (err) => {
            console.error('Error deleting nursery:', err);
            this.toastService.error('Error', 'Failed to delete nursery');
          }
        });
      }
    });
  }

  updateStatus(uuid: string, status: 'active' | 'inactive') {
    this.confirmationService.confirmAction(
      'Update Status',
      `Are you sure you want to change the status to ${status}?`,
      'warning'
    ).then(confirmed => {
      if (confirmed) {
        this.nurseryService.updateStatus(uuid, status).subscribe({
          next: () => {
            this.toastService.info('Status Updated', `Nursery status changed to ${status}`);
            this.loadNurseries();
          },
          error: (err) => {
            console.error('Error updating status:', err);
            this.toastService.error('Error', 'Failed to update status');
          }
        });
      }
    });
  }

  // Permission check methods
  public canCreateNursery(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Nursery');
  }

  public canViewNursery(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Nursery');
  }

  public canEditNursery(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Nursery');
  }

  public canDeleteNursery(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Nursery');
  }

  public canApprove(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Nursery') || this.authService.hasRole('unit_manager');
  }

  // Approval workflow methods
  public approveNursery(uuid: string) {
    this.confirmationService.confirm({
      title: 'Approve Nursery',
      message: 'Please provide approval comments for this nursery registration.',
      confirmText: 'Approve',
      cancelText: 'Cancel',
      type: 'success',
      requireInput: true,
      inputLabel: 'Approval Comments',
      inputPlaceholder: 'Enter your approval comments...'
    }).then((comments) => {
      if (comments) {
        this.nurseryService.approveNursery(uuid, comments as string).subscribe({
          next: () => {
            this.toastService.success('Approved', 'Nursery has been approved');
            this.loadNurseries();
          },
          error: (err) => {
            console.error('Error approving nursery:', err);
            this.toastService.error('Error', 'Failed to approve nursery');
          }
        });
      }
    });
  }

  public rejectNursery(uuid: string) {
    this.confirmationService.confirm({
      title: 'Reject Nursery',
      message: 'Please provide a reason for rejecting this nursery registration.',
      confirmText: 'Reject',
      cancelText: 'Cancel',
      type: 'danger',
      requireInput: true,
      inputLabel: 'Rejection Reason',
      inputPlaceholder: 'Enter the reason for rejection...'
    }).then((comments) => {
      if (comments) {
        this.nurseryService.rejectNursery(uuid, comments as string).subscribe({
          next: () => {
            this.toastService.warning('Rejected', 'Nursery registration has been rejected');
            this.loadNurseries();
          },
          error: (err) => {
            console.error('Error rejecting nursery:', err);
            this.toastService.error('Error', 'Failed to reject nursery');
          }
        });
      }
    });
  }

  /*public requestRevision(uuid: string) {
    this.confirmationService.confirm({
      title: 'Request Revision',
      message: 'Please specify what revisions are needed for this nursery registration.',
      confirmText: 'Request Revision',
      cancelText: 'Cancel',
      type: 'warning',
      requireInput: true,
      inputLabel: 'Revision Requirements',
      inputPlaceholder: 'Enter revision requirements...'
    }).then((comments) => {
      if (comments) {
        this.nurseryService.requestRevision(uuid, comments as string).subscribe(() => {
          this.toastService.info('Revision Requested', 'Revision has been requested');
          this.loadNurseries();
        });
      }
    });
  }*/

  /*  public generateCertificate(uuid: string) {
      const nursery = this.nurseries.find(n => n.uuid === uuid);
      if (!nursery || nursery.approvalStatus !== 'approved') {
        return;
      }
  
      this.confirmationService.confirm({
        title: 'Generate Certificate',
        message: 'Are you sure you want to generate a certificate for this approved nursery?',
        confirmText: 'Generate',
        cancelText: 'Cancel',
        type: 'success'
      }).then((confirmed) => {
        if (confirmed) {
          this.nurseryService.generateCertificate(uuid).subscribe({
            next: (response) => {
              this.toastService.success('Certificate Generated', `Certificate ${response.certificateNumber} has been generated`);
            },
            error: (error: any) => {
              console.error('Error generating certificate:', error);
              this.toastService.error('Error', 'Failed to generate certificate');
            }
          });
        }
      });
    }*/

  // Helper methods for template
  public getUniqueSpeciesCount(nursery: Nursery): number {
    const uniqueSpecies = [...new Set(nursery.producedPlants.map(p => p.plantName))];
    return uniqueSpecies.length;
  }

  public getTotalPlantsCount(nursery: Nursery): number {
    return nursery.producedPlants.reduce((sum, p) => sum + (p.quantity || 0), 0);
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
}