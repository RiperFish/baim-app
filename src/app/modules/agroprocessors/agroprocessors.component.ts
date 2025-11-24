import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { User } from '../../models/auth.model';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { Subscription } from 'rxjs';


import {
  AgroprocessorService,
  AgroprocessorMinimal,
  AgroprocessorSearchFilters
} from '../../services/agroprocessor.service';

@Component({
  selector: 'app-agroprocessors',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './agroprocessors.component.html',
  styleUrls: ['./agroprocessors.component.css']
})
export class AgroprocessorsComponent implements OnInit {
  // Use the lightweight list DTOs returned by the service
  agroprocessors: AgroprocessorMinimal[] = [];
  filteredAgroprocessors: AgroprocessorMinimal[] = [];

  // Use the service's search filter type
  searchFilters: AgroprocessorSearchFilters = {};

  // UI helpers - loaded from lookups
  districts: { key: string; label: string }[] = [];
  businessSizes: { key: string; label: string }[] = [];
  statuses: { key: string; label: string }[] = [];
  approvalStatuses: { key: string; label: string }[] = [];

  // Filter values
  searchTerm: string = '';
  selectedDistrict: string = '';
  selectedBusinessSize: string = '';
  selectedStatus: string = '';
  selectedApprovalStatus: string = '';
  productSearchTerm: string = '';

  currentUser: User | null = null;

  sub = new Subscription();
  loading = false;

  constructor(
      private agroprocessorsService: AgroprocessorService,
      private toastService: ToastService,
      private confirmationService: ConfirmationService,
      private authService: AuthService,
      private toast: ToastService
  ) {}

  downloadRegistrationForm(): void {
    try {
      this.agroprocessorsService.downloadRegistrationFormPdf();
      this.toast.success('Success', 'Registration form downloaded successfully');
    } catch (error) {
      console.error('Error downloading registration form:', error);
      this.toast.error('Error', 'Failed to download registration form');
    }
  }

  ngOnInit() {
    // Get current user from AuthService (not from AgroprocessorService)
    this.currentUser = this.authService.currentUser ?? null;
    this.loadLookups();
    this.loadAgroprocessors();
  }

  loadLookups(): void {
    this.sub.add(
      this.agroprocessorsService.getLookups().subscribe({
        next: (lookups: any) => {
          this.districts = lookups.districts || [];
          this.businessSizes = lookups.businessSizes || [];
          this.statuses = lookups.statuses || [
            { key: 'active', label: 'Active' },
            { key: 'inactive', label: 'Inactive' },
            { key: 'pending', label: 'Pending' }
          ];
          this.approvalStatuses = lookups.approvalStatuses || [
            { key: 'approved', label: 'Approved' },
            { key: 'pending', label: 'Pending' },
            { key: 'rejected', label: 'Rejected' }
          ];
        },
        error: (err) => {
          console.error('Failed to load lookups:', err);
          // Fallback to hardcoded values
          this.districts = [
            { key: 'Belize', label: 'Belize' },
            { key: 'Cayo', label: 'Cayo' },
            { key: 'Corozal', label: 'Corozal' },
            { key: 'Orange Walk', label: 'Orange Walk' },
            { key: 'Stann Creek', label: 'Stann Creek' },
            { key: 'Toledo', label: 'Toledo' }
          ];
        }
      })
    );
  }

  loadAgroprocessors(): void {
    this.loading = true;
    this.sub.add(
        this.agroprocessorsService.getAllAgroprocessors().subscribe({
          next: (rows) => {
            this.agroprocessors = rows;
            this.applyFilters();
            this.loading = false;
          },
          error: (err) => {
            console.error('Failed to load agroprocessors', err);
            this.toast.error('Load Error', 'Unable to fetch agroprocessors');
            this.loading = false;
          },
        })
    );
  }
  // Calculate total processing capacity if the row provides it
  // (list rows are minimal; some views may pass a richer object)
  getAgroprocessorTotalCapacity(agro: AgroprocessorMinimal): number {
    const list = agro?.processingCapacityPerProduct ?? [];
    return list.reduce((total, item) => total + (item?.capacity ?? 0), 0);
  }

  // Enhanced search and filter - client-side filtering for better UX
  filterAgroprocessors(
    searchTerm?: string,
    district?: string,
    businessSize?: string,
    status?: string,
    approvalStatus?: string,
    product?: string
  ) {
    // Update filter values
    if (searchTerm !== undefined) this.searchTerm = searchTerm || '';
    if (district !== undefined) this.selectedDistrict = district || '';
    if (businessSize !== undefined) this.selectedBusinessSize = businessSize || '';
    if (status !== undefined) this.selectedStatus = status || '';
    if (approvalStatus !== undefined) this.selectedApprovalStatus = approvalStatus || '';
    if (product !== undefined) this.productSearchTerm = product || '';

    this.applyFilters();
  }

  // Apply all active filters
  private applyFilters(): void {
    let filtered = [...this.agroprocessors];

    // Name search
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase().trim();
      filtered = filtered.filter(ap =>
        (ap.nameOfAgroprocessor || '').toLowerCase().includes(term) ||
        (ap.registrationNumber || '').toLowerCase().includes(term) ||
        (ap.contactPerson || '').toLowerCase().includes(term)
      );
    }

    // District filter
    if (this.selectedDistrict) {
      filtered = filtered.filter(ap => {
        let district = '';
        if (typeof ap.district === 'string') {
          district = ap.district;
        } else if (ap.district && typeof ap.district === 'object') {
          district = (ap.district as any)?.key || (ap.district as any)?.label || '';
        }
        
        // Normalize for comparison (case-insensitive, trimmed)
        const districtNormalized = district.toLowerCase().trim();
        const selectedNormalized = this.selectedDistrict.toLowerCase().trim();
        
        // Direct match
        if (districtNormalized === selectedNormalized) {
          return true;
        }
        
        // Check if it matches the lookup label
        const districtLookup = this.districts.find(d => d.key === this.selectedDistrict);
        if (districtLookup) {
          const lookupLabelNormalized = districtLookup.label.toLowerCase().trim();
          if (districtNormalized === lookupLabelNormalized) {
            return true;
          }
        }
        
        // Check if any lookup matches the stored value
        const matchingLookup = this.districts.find(d => 
          d.key.toLowerCase().trim() === districtNormalized ||
          d.label.toLowerCase().trim() === districtNormalized
        );
        if (matchingLookup && matchingLookup.key === this.selectedDistrict) {
          return true;
        }
        
        return false;
      });
    }

    // Business size filter
    if (this.selectedBusinessSize) {
      filtered = filtered.filter(ap => {
        let size = '';
        if (typeof ap.businessSize === 'string') {
          size = ap.businessSize;
        } else if (ap.businessSize && typeof ap.businessSize === 'object') {
          size = (ap.businessSize as any)?.key || (ap.businessSize as any)?.label || '';
        }
        
        // Normalize for comparison (case-insensitive, trimmed)
        const sizeNormalized = size.toLowerCase().trim();
        const selectedNormalized = this.selectedBusinessSize.toLowerCase().trim();
        
        // Direct match
        if (sizeNormalized === selectedNormalized) {
          return true;
        }
        
        // Check if it matches the lookup label
        const sizeLookup = this.businessSizes.find(s => s.key === this.selectedBusinessSize);
        if (sizeLookup) {
          const lookupLabelNormalized = sizeLookup.label.toLowerCase().trim();
          if (sizeNormalized === lookupLabelNormalized) {
            return true;
          }
        }
        
        // Check if any lookup matches the stored value
        const matchingLookup = this.businessSizes.find(s => 
          s.key.toLowerCase().trim() === sizeNormalized ||
          s.label.toLowerCase().trim() === sizeNormalized
        );
        if (matchingLookup && matchingLookup.key === this.selectedBusinessSize) {
          return true;
        }
        
        return false;
      });
    }

    // Status filter
    if (this.selectedStatus) {
      filtered = filtered.filter(ap => {
        const status = (ap.status || '').toLowerCase();
        return status === this.selectedStatus.toLowerCase();
      });
    }

    // Approval status filter
    if (this.selectedApprovalStatus) {
      filtered = filtered.filter(ap => {
        const approvalStatus = (ap.approvalStatus || '').toLowerCase();
        return approvalStatus === this.selectedApprovalStatus.toLowerCase();
      });
    }

    // Product search filter
    if (this.productSearchTerm.trim()) {
      const term = this.productSearchTerm.toLowerCase().trim();
      filtered = filtered.filter(ap => {
        // Check processingCapacityPerProduct
        const products = ap.processingCapacityPerProduct || [];
        const hasMatchingProduct = products.some((p: any) =>
          (p.productName || '').toLowerCase().includes(term)
        );
        return hasMatchingProduct;
      });
    }

    this.filteredAgroprocessors = filtered;
  }

  // Clear all filters
  clearFilters(): void {
    this.searchTerm = '';
    this.selectedDistrict = '';
    this.selectedBusinessSize = '';
    this.selectedStatus = '';
    this.selectedApprovalStatus = '';
    this.productSearchTerm = '';
    this.applyFilters();
  }

  //  Approval actions (for Unit Managers)
  approveAgroprocessor(uuid: string) {
    // if (this.currentUser?.role?.name === 'ROLE_EDIT_Agroprocessor') {
      this.confirmationService
          .promptForInput(
              'Approve Agroprocessor',
              'Please provide approval comments for this agroprocessor.',
              'Approval Comments',
              'Enter your approval comments...'
          )
          .then((comments) => {
            if (comments) {
              this.agroprocessorsService.approveAgroprocessor(uuid, comments).subscribe(() => {
                this.toastService.success('Approved', 'Agroprocessor has been approved');
                this.loadAgroprocessors();
              });
            }
          });
    // }
  }

  rejectAgroprocessor(uuid: string) {
    // if (this.currentUser?.role?.name === 'ROLE_EDIT_Agroprocessor') {
      this.confirmationService
          .promptForInput(
              'Reject Agroprocessor',
              'Please provide a reason for rejecting this agroprocessor.',
              'Rejection Reason',
              'Enter the reason for rejection...'
          )
          .then((comments) => {
            if (comments) {
              this.agroprocessorsService.rejectAgroprocessor(uuid, comments).subscribe(() => {
                this.toastService.warning('Rejected', 'Agroprocessor has been rejected');
                this.loadAgroprocessors();
              });
            }
          });
    // }
  }

  requestRevision(uuid: string) {
    // if (this.currentUser?.role?.name === 'ROLE_EDIT_Agroprocessor') {
      this.confirmationService
          .promptForInput(
              'Request Revision',
              'Please specify what revisions are needed for this agroprocessor.',
              'Revision Requirements',
              'Enter revision requirements...'
          )
          .then((comments) => {
            if (comments) {
              this.agroprocessorsService.requestRevision(uuid, comments).subscribe(() => {
                this.toastService.info('Revision Requested', 'Revision has been requested');
                this.loadAgroprocessors();
              });
            }
          });
    // }
  }

  // Generate certificate
  generateCertificate(uuid: string) {
    this.confirmationService
        .confirmAction(
            'Generate Certificate',
            'Are you sure you want to generate a certificate for this agroprocessor?',
            'success'
        )
        .then((confirmed) => {
          if (confirmed) {
            this.agroprocessorsService.generateCertificate(uuid).subscribe((certificate: Blob) => {
              // download the generated blob (likely PDF)
              const url = URL.createObjectURL(certificate);
              const a = document.createElement('a');
              a.href = url;
              a.download = `agroprocessor-certificate-${uuid}.pdf`;
              a.click();
              URL.revokeObjectURL(url);

              this.toastService.success('Certificate Generated', 'Certificate has been generated successfully');
              this.loadAgroprocessors();
            });
          }
        });
  }

  // Update status (for Unit Managers)
  updateStatus(uuid: string, newStatus: 'active' | 'inactive') {
    if (this.currentUser?.role?.name === 'unit_manager') {
      this.confirmationService
          .confirmAction('Update Status', `Are you sure you want to change the status to ${newStatus}?`, 'warning')
          .then((confirmed) => {
            if (confirmed) {
              this.agroprocessorsService.updateStatus(uuid, newStatus).subscribe(() => {
                this.toastService.info('Status Updated', `Agroprocessor status changed to ${newStatus}`);
                this.loadAgroprocessors();
              });
            }
          });
    }
  }

  // Permission checks
  canCreateAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Agroprocessor');
  }

  canViewAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Agroprocessor');
  }

  canEditAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Agroprocessor');
  }

  canDeleteAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Agroprocessor');
  }

  canApprove(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Agroprocessor') || this.authService.hasRole('unit_manager');
  }

  deleteAgroprocessor(uuid: string) {
    const agroprocessor = this.agroprocessors.find((ap) => ap.uuid === uuid);
    const name = agroprocessor?.nameOfAgroprocessor || 'this agroprocessor';

    this.confirmationService.confirmDelete(name).then((confirmed) => {
      if (confirmed) {
        this.agroprocessorsService.delete(uuid).subscribe(() => {
          this.toastService.success('Success', 'Agroprocessor deleted successfully');
          this.loadAgroprocessors();
        });
      }
    });
  }
}
