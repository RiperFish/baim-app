import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { NurseryService } from '../../services/nursery.service';
import { Nursery, CreateNurseryRequest } from '../../models/nursery.model';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-nursery-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './nursery-edit.component.html',
  styleUrls: ['./nursery-edit.component.css']
})
export class NurseryEditComponent implements OnInit {
  nurseryForm: FormGroup;
  isEditMode = false;
  isSubmitting = false;
  nurseryId: string | null = null;
  
  // Dropdown options - loaded from backend
  districts: string[] = [];
  scales: string[] = [];
  types: string[] = [];
  businessModels: string[] = [];
  operationDurations: string[] = [];
  ownershipTypes: string[] = [];
  operationTypes: string[] = ['Producer', 'Trader'];
  statusOptions: string[] = ['active', 'inactive', 'pending'];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private nurseryService: NurseryService,
    private toastService: ToastService,
    private authService: AuthService,
    private cd: ChangeDetectorRef
  ) {
    this.nurseryForm = this.createForm();
  }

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
    this.nurseryId = this.route.snapshot.paramMap.get('uuid');
    this.isEditMode = !!this.nurseryId;

    // Check permissions
    if (this.isEditMode && !this.canEditNursery()) {
      this.toastService.error('Access Denied', 'You do not have permission to edit nurseries');
      this.router.navigate(['/nursery/list']);
      return;
    }

    if (!this.isEditMode && !this.canCreateNursery()) {
      this.toastService.error('Access Denied', 'You do not have permission to create nurseries');
      this.router.navigate(['/nursery/list']);
      return;
    }

    // Load lookups first, then load nursery data if in edit mode
    this.loadLookups(() => {
      if (this.isEditMode && this.nurseryId) {
        this.loadNursery(this.nurseryId);
      }
    });
  }

  loadLookups(callback?: () => void): void {
    this.nurseryService.getLookups().subscribe({
      next: (data) => {
        this.districts = data.districts || [];
        this.scales = data.scales || [];
        this.types = data.types || [];
        this.businessModels = data.businessModels || [];
        this.ownershipTypes = data.ownershipTypes || [];
        this.operationDurations = data.operationDurations || [];
        // Load operationTypes from backend if provided, otherwise use default
        this.operationTypes = data.operationTypes || ['Producer', 'Trader'];
        console.log('Lookups loaded:', {
          districts: this.districts.length,
          scales: this.scales,
          types: this.types,
          businessModels: this.businessModels,
          ownershipTypes: this.ownershipTypes,
          operationDurations: this.operationDurations
        });
        if (callback) {
          callback();
        }
      },
      error: (err) => {
        console.error('Failed to load nursery lookups', err);
        this.toastService?.error('Lookups Error', 'Could not load lookup values.');
        if (callback) {
          callback(); // Still try to load nursery even if lookups fail
        }
      }
    });
  }

  createForm(): FormGroup {
    return this.fb.group({
      nameOfNursery: ['', Validators.required],
      ownerOperatorName: ['', Validators.required],
      contactPerson: ['', Validators.required],
      phoneNumber: ['', Validators.required],
      emailAddress: ['', [Validators.required, Validators.email]],
      website: [''],
      startDate: ['', Validators.required],
      scale: ['', Validators.required],
      type: ['', Validators.required],
      businessModel: ['', Validators.required],
      operationDuration: ['', Validators.required],
      address: ['', Validators.required],
      district: ['', Validators.required],
      sizeAcreage: [''],
      sizeSqFt: [''],
      ownershipType: ['', Validators.required],
      operationType: ['', Validators.required],
      status: ['active', Validators.required]
    });
  }

  loadNursery(uuid: string) {
    this.nurseryService.getByUuid(uuid).subscribe({
      next: (nursery) => {
        if (nursery) {
          const districtName = this.getDistrictName(nursery.district);
          
          // Normalize enum values from backend (lowercase) to lookup format (uppercase)
          const normalizeEnumValue = (value: any, lookupList: string[]): string => {
            if (!value) return '';
            const valueStr = String(value).toUpperCase();
            // Check if exact match exists in lookup list
            const match = lookupList.find(item => item.toUpperCase() === valueStr);
            if (match) return match;
            // If no match, return the value as-is (will be handled by form validation)
            return valueStr;
          };

          // Normalize date for input type="date"
          const normalizeDate = (value: any): string => {
            if (!value) return '';
            try {
              const d = new Date(value);
              return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
            } catch {
              return '';
            }
          };

          // Normalize status value
          const normalizeStatus = (value: any): string => {
            if (!value) return 'active';
            const valueStr = String(value).toLowerCase();
            if (this.statusOptions.includes(valueStr)) return valueStr;
            return 'active';
          };

          const formValues = {
            nameOfNursery: nursery.nameOfNursery || '',
            ownerOperatorName: nursery.ownerOperatorName || '',
            contactPerson: nursery.contactPerson || '',
            phoneNumber: nursery.phoneNumber || '',
            emailAddress: nursery.emailAddress || '',
            website: nursery.website || '',
            startDate: normalizeDate(nursery.startDate),
            scale: normalizeEnumValue(nursery.scale, this.scales),
            type: normalizeEnumValue(nursery.type, this.types),
            businessModel: normalizeEnumValue(nursery.businessModel, this.businessModels),
            operationDuration: normalizeEnumValue(nursery.operationDuration, this.operationDurations),
            address: nursery.address || '',
            district: districtName || '',
            sizeAcreage: nursery.sizeAcreage || '',
            sizeSqFt: nursery.sizeSqFt || '',
            ownershipType: normalizeEnumValue(nursery.ownershipType, this.ownershipTypes),
            operationType: normalizeEnumValue(nursery.operationType, this.operationTypes),
            status: normalizeStatus(nursery.status)
          };
          this.nurseryForm.patchValue(formValues);
        }
      },
      error: (err) => {
        console.error('Error loading nursery:', err);
        this.toastService.error('Load Error', 'Failed to load nursery data');
      }
    });
  }

  onSubmit() {

    // Always mark all fields as touched first
    this.nurseryForm.markAllAsTouched();
    this.markFormGroupTouched(this.nurseryForm);
    
    if (this.nurseryForm.invalid) {
      // Force change detection to ensure validation highlighting appears
      this.cd.detectChanges();
      
      // Log each control's state
      Object.keys(this.nurseryForm.controls).forEach(key => {
        const control = this.nurseryForm.get(key);
        if (control) {
          const isInvalid = control.invalid;
          const isTouched = control.touched;
          const isDirty = control.dirty;
        }
      });
      
      // Count and list missing required fields
      const missingFields: string[] = [];
      this.collectInvalidFields(this.nurseryForm, missingFields);
      const message = missingFields.length > 0 
        ? `Please fill all required fields: ${missingFields.join(', ')}`
        : 'Please fill all required fields.';
      
      this.toastService.warning('Validation Error', message);
      
      // Force another change detection after a brief delay to ensure UI updates
      setTimeout(() => {
        this.cd.detectChanges();
      }, 100);
      
      return;
    }

    this.isSubmitting = true;
      
      const formValue = this.nurseryForm.value;

      if (this.isEditMode && this.nurseryId) {
        const updateData: Partial<Nursery> = {
          nameOfNursery: formValue.nameOfNursery,
          ownerOperatorName: formValue.ownerOperatorName,
          contactPerson: formValue.contactPerson,
          phoneNumber: formValue.phoneNumber,
          emailAddress: formValue.emailAddress,
          website: formValue.website,
          startDate: new Date(formValue.startDate),
          scale: formValue.scale,
          type: formValue.type,
          businessModel: formValue.businessModel,
          operationDuration: formValue.operationDuration,
          address: formValue.address,
          district: formValue.district,
          sizeAcreage: formValue.sizeAcreage ? parseFloat(formValue.sizeAcreage) : undefined,
          sizeSqFt: formValue.sizeSqFt ? parseFloat(formValue.sizeSqFt) : undefined,
          ownershipType: formValue.ownershipType,
          operationType: formValue.operationType,
          status: formValue.status
        };
        
        this.nurseryService.update(this.nurseryId, updateData).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Nursery updated successfully');
            this.router.navigate(['/nursery/list']);
          },
          error: (err) => {
            this.isSubmitting = false;
            console.error('Error updating nursery:', err);
            this.toastService.error('Error', 'Failed to update nursery');
          }
        });
      } else {
        const createData: any = {
          nameOfNursery: formValue.nameOfNursery,
          ownerOperatorName: formValue.ownerOperatorName,
          contactPerson: formValue.contactPerson,
          phoneNumber: formValue.phoneNumber,
          emailAddress: formValue.emailAddress,
          website: formValue.website,
          startDate: new Date(formValue.startDate),
          scale: formValue.scale,
          type: formValue.type,
          businessModel: formValue.businessModel,
          operationDuration: formValue.operationDuration,
          address: formValue.address,
          district: formValue.district,
          sizeAcreage: formValue.sizeAcreage ? parseFloat(formValue.sizeAcreage) : undefined,
          sizeSqFt: formValue.sizeSqFt ? parseFloat(formValue.sizeSqFt) : undefined,
          ownershipType: formValue.ownershipType,
          operationType: formValue.operationType,
          status: formValue.status
        };
        
        this.nurseryService.create(createData).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Nursery created successfully');
            this.router.navigate(['/nursery/list']);
          },
          error: (err) => {
            this.isSubmitting = false;
            console.error('Error creating nursery:', err);
            this.toastService.error('Error', 'Failed to create nursery');
          }
        });
      }
  }

  isFieldInvalid(fieldName: string): boolean {
    if (!this.nurseryForm) return false;
    const control = this.nurseryForm.get(fieldName);
    if (!control) {
      console.warn(`Control not found: ${fieldName}`);
      return false;
    }
    const result = control.invalid && (control.touched || control.dirty);
   /* if (result) {
      console.log(`Field ${fieldName} is invalid: touched=${control.touched}, dirty=${control.dirty}, invalid=${control.invalid}`);
    }*/
    return result;
  }

  // Recursive markAllAsTouched for nested validation
  private markFormGroupTouched(group: FormGroup): void {
    Object.values(group.controls).forEach(control => {
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      } else {
        control.markAsTouched();
        control.markAsDirty();
      }
    });
  }

  // Collect invalid field names for user feedback
  private collectInvalidFields(group: FormGroup, fields: string[]): void {
    Object.keys(group.controls).forEach(key => {
      const control = group.get(key);
      if (control instanceof FormGroup) {
        this.collectInvalidFields(control, fields);
      } else if (control && control.invalid && control.hasError('required')) {
        const label = this.getFieldLabel(key);
        if (label && !fields.includes(label)) {
          fields.push(label);
        }
      }
    });
  }

  // Convert field names to user-friendly labels
  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      'nameOfNursery': 'Nursery Name',
      'ownerOperatorName': 'Owner/Operator Name',
      'contactPerson': 'Contact Person',
      'phoneNumber': 'Phone Number',
      'emailAddress': 'Email Address',
      'startDate': 'Start Date',
      'scale': 'Scale',
      'type': 'Type',
      'businessModel': 'Business Model',
      'operationDuration': 'Operation Duration',
      'address': 'Address',
      'district': 'District',
      'ownershipType': 'Ownership Type',
      'operationType': 'Operation Type',
      'status': 'Status'
    };
    return labels[fieldName] || fieldName;
  }

  goBack() {
    this.router.navigate(['/nursery/list']);
  }

  canSubmitForm(): boolean {
    return this.nurseryForm.valid;
  }

  // Permission check for saving (create or edit)
  canSaveNursery(): boolean {
    return this.isEditMode ? this.canEditNursery() : this.canCreateNursery();
  }

  // Permission check methods
  canCreateNursery(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Nursery');
  }

  canEditNursery(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Nursery');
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