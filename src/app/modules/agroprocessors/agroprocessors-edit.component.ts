import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { Subscription, of, switchMap, forkJoin } from 'rxjs';

import { AgroprocessorService } from '../../services/agroprocessor.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-agroprocessors-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './agroprocessors-edit.component.html',
  styleUrls: ['./agroprocessors-edit.component.css']
})
export class AgroprocessorsEditComponent implements OnInit, OnDestroy {
  agroForm!: FormGroup;
  isEditMode = false;
  isSubmitting = false;
  uuid: string | null = null;

  districts: any[] = [];
  businessSizes: any[] = [];
  educationLevels: any[] = [];
  groupTypes: any[] = [];
  genders: any[] = [];
  statusOptions: { key: string; label: string }[] = [
    { key: 'ACTIVE', label: 'Active' },
    { key: 'INACTIVE', label: 'Inactive' },
    { key: 'PENDING', label: 'Pending' }
  ];


  private sub = new Subscription();

  constructor(
      private fb: FormBuilder,
      private agroSvc: AgroprocessorService,
      private toast: ToastService,
      private authService: AuthService,
      private router: Router,
      private route: ActivatedRoute,
      private cd: ChangeDetectorRef
  ) {}

  downloadRegistrationForm(): void {
    try {
      this.agroSvc.downloadRegistrationFormPdf();
      this.toast.success('Success', 'Registration form downloaded successfully');
    } catch (error) {
      console.error('Error downloading registration form:', error);
      this.toast.error('Error', 'Failed to download registration form');
    }
  }

  ngOnInit(): void {
    this.initForm();

    this.uuid = this.route.snapshot.paramMap.get('uuid');
    if (this.uuid) {
      this.isEditMode = true;
      // Load lookups and agroprocessor data together to ensure lookups are ready
      this.loadLookupsAndAgroprocessor(this.uuid);
    } else {
      // For new records, just load lookups
      this.loadLookups();
    }
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  // Permissions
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

  canSave(): boolean {
    return this.isEditMode ? this.canEditAgroprocessor() : this.canCreateAgroprocessor();
  }

  // Group getter for nested controls
  get groupDetails(): FormGroup {
    return this.agroForm.get('groupIndividualDetails') as FormGroup;
  }

  // Initialize form with validators
  private initForm(): void {
    this.agroForm = this.fb.group({
      nameOfAgroprocessor: ['', Validators.required],
      registrationNumber: [''],
      contactPerson: [''],
      phoneNumber: [''],
      emailAddress: ['', Validators.email],
      website: [''],
      businessSize: [null, Validators.required],
      district: [null, Validators.required],
      address: ['', Validators.required],
      ownershipType: [''],
      approvalStatus: ['PENDING'],
      status: ['ACTIVE'],
      description: [''],
      startDate: [null],
      
      // Financial & Operational Information (all nullable/optional)
      annualGrossIncome: [null],
      sourceOfFunds: [''],
      technologyUsed: [''],
      challenges: [''],

      groupIndividualDetails: this.fb.group({
        groupType: [null, Validators.required],
        leaderHighestEducationLevel: [null],
        nameOfGroupIndividual: ['', Validators.required],
        leaderContact: [''], // Not required
        leaderGender: ['', Validators.required],
        leaderPhoneNumber: [''],
        leaderEmailAddress: ['', [Validators.email]],
        numberOfPersonsInGroup: [null, [Validators.required, Validators.min(0)]],
        trainingReceived: ['']
      })
    });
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
        // Convert field names to user-friendly labels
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
      'nameOfAgroprocessor': 'Name of Agroprocessor',
      'businessSize': 'Business Size',
      'district': 'District',
      'address': 'Address',
      'groupType': 'Membership Body Type',
      'nameOfGroupIndividual': 'Group/Individual Name',
      'leaderContact': 'Leader',
      'leaderGender': 'Leader/Individual Gender',
      'numberOfPersonsInGroup': 'Number of Persons in Group',
      'annualGrossIncome': 'Annual Gross Income',
      'sourceOfFunds': 'Source of Funds',
      'technologyUsed': 'Technology Used',
      'challenges': 'Challenges'
    };
    return labels[fieldName] || fieldName;
  }

  // Helper method to check if a field is invalid and should show error
  isFieldInvalid(fieldPath: string): boolean {
    if (!this.agroForm) return false;
    const control = this.agroForm.get(fieldPath);
    if (!control) {
      console.warn(`Control not found: ${fieldPath}`);
      return false;
    }
    const result = control.invalid && (control.touched || control.dirty);
   /* if (result) {
      console.log(`Field ${fieldPath} is invalid: touched=${control.touched}, dirty=${control.dirty}, invalid=${control.invalid}`);
    }*/
    return result;
  }

  // Helper for nested form group fields
  isNestedFieldInvalid(fieldPath: string): boolean {
    if (!this.agroForm) return false;
    const groupControl = this.agroForm.get('groupIndividualDetails');
    if (!groupControl || !(groupControl instanceof FormGroup)) {
      console.warn(`Nested group not found for field: ${fieldPath}`);
      return false;
    }
    const control = groupControl.get(fieldPath);
    if (!control) {
      console.warn(`Nested control not found: ${fieldPath}`);
      return false;
    }
    const result = control.invalid && (control.touched || control.dirty);
   /* if (result) {
      console.log(`Nested field ${fieldPath} is invalid: touched=${control.touched}, dirty=${control.dirty}, invalid=${control.invalid}`);
    }*/
    return result;
  }

  // Load lookup data
  private loadLookups(): void {
    this.sub.add(
        this.agroSvc.getLookups().subscribe({
          next: (lookups: any) => {
            this.bindLookups(lookups);
          },
          error: (err: any) => {
            console.error('Error loading lookups:', err);
            this.toast.error('Lookup Error', 'Failed to load dropdown data.');
            // Set default status options if lookup fails
            this.statusOptions = [
              { key: 'ACTIVE', label: 'Active' },
              { key: 'INACTIVE', label: 'Inactive' },
              { key: 'PENDING', label: 'Pending' }
            ];
          }
        })
    );
  }

  // Bind lookup data to component properties
  private bindLookups(lookups: any): void {
    this.districts = lookups.districts || [];
    this.businessSizes = lookups.businessSizes || [];
    this.educationLevels = lookups.educationLevels || [];
    this.groupTypes = lookups.membershipBodies || [];
    this.genders = lookups.genders || [];
    this.statusOptions = lookups.statuses || [
      { key: 'ACTIVE', label: 'Active' },
      { key: 'INACTIVE', label: 'Inactive' },
      { key: 'PENDING', label: 'Pending' }
    ];
  }

  // Load both lookups and agroprocessor data together (for edit mode)
  private loadLookupsAndAgroprocessor(uuid: string): void {
    this.sub.add(
      forkJoin({
        lookups: this.agroSvc.getLookups(),
        agroprocessor: this.agroSvc.getByUuid(uuid)
      }).subscribe({
        next: ({ lookups, agroprocessor }) => {
          // First bind lookups so they're available for form patching
          this.bindLookups(lookups);
          // Then patch the form with agroprocessor data
          this.patchFormWithAgroprocessor(agroprocessor);
        },
        error: (err: any) => {
          console.error('Error loading data:', err);
          this.toast.error('Load Error', 'Failed to load agroprocessor data');
          // Still try to load lookups as fallback
          this.loadLookups();
        }
      })
    );
  }

  // Patch form with agroprocessor data (called after lookups are loaded)
  private patchFormWithAgroprocessor(agro: any): void {
    if (!agro) return;

    // --- Helper to normalize backend values to lookup keys ---
    const resolveLookupKey = (list: any[], value: any) => {
      if (!value) return null;
      if (list.some((l) => l.key === value)) return value;

      if (typeof value === 'object') {
        const objKey = value.key || value.uuid || value.id;
        if (objKey && list.some((l) => l.key === objKey)) return objKey;
      }

      const match = list.find(
          (l) =>
              String(l.label).toLowerCase() === String(value).toLowerCase() ||
              String(l.key).toLowerCase() === String(value).toLowerCase()
      );
      return match ? match.key : value;
    };

    // --- Helper to normalize date string for <input type="date"> ---
    const normalizeDate = (value: any): string | null => {
      if (!value) return null;
      const d = new Date(value);
      return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
    };

    // --- Resolve status key ---
    const resolveStatusKey = (value: any): string => {
      if (!value) return 'ACTIVE';
      const valueStr = String(value).toUpperCase();
      const match = this.statusOptions.find(
        (s) => s.key.toUpperCase() === valueStr || s.label.toUpperCase() === valueStr
      );
      return match ? match.key : valueStr;
    };

    // --- Patch main form ---
    this.agroForm.patchValue({
      nameOfAgroprocessor: agro.nameOfAgroprocessor ?? '',
      registrationNumber: agro.registrationNumber ?? '',
      contactPerson: agro.contactPerson ?? '',
      phoneNumber: agro.phoneNumber ?? '',
      emailAddress: agro.emailAddress ?? '',
      website: agro.website ?? '',
      businessSize: resolveLookupKey(this.businessSizes, agro.businessSize),
      district: resolveLookupKey(this.districts, agro.district),
      address: agro.address ?? '',
      educationLevel: resolveLookupKey(this.educationLevels, agro.educationLevel),
      description: (agro as any).description ?? '',
      ownershipType: agro.ownership ?? '',
      approvalStatus: agro.approvalStatus ?? 'PENDING',
      status: resolveStatusKey(agro.status),
      startDate: normalizeDate(agro.startDate),
      
      // Financial & Operational Information
      annualGrossIncome: agro.annualGrossIncome ?? null,
      sourceOfFunds: agro.sourceOfFunds ?? '',
      technologyUsed: agro.technologyUsed ?? '',
      challenges: agro.challenges ?? '',
    });

    // --- Group / Individual Details ---
    if (agro.groupIndividualDetails) {
      const gid = agro.groupIndividualDetails;
      this.agroForm.get('groupIndividualDetails')?.patchValue({
        groupType: resolveLookupKey(this.groupTypes, gid.groupType),
        nameOfGroupIndividual: gid.nameOfGroupIndividual ?? '',
        leaderContact: gid.leaderContact ?? '',
        leaderGender: resolveLookupKey(this.genders, gid.leaderGender),
        leaderPhoneNumber: gid.leaderPhoneNumber ?? '',
        leaderEmailAddress: gid.leaderEmailAddress ?? '',
        leaderHighestEducationLevel: resolveLookupKey(
            this.educationLevels,
            gid.leaderHighestEducationLevel
        ),
        numberOfPersonsInGroup: gid.numberOfPersonsInGroup ?? null,
        trainingReceived: gid.trainingReceived ?? '',
      });
    }

    // Force change detection to update dropdowns
    this.cd.detectChanges();
  }


  // Save / Update
  onSubmit(): void {

    // Always mark all fields as touched first
    this.agroForm.markAllAsTouched();
    this.markFormGroupTouched(this.agroForm);
    
    if (this.agroForm.invalid) {
      // Force change detection to ensure validation highlighting appears
      this.cd.detectChanges();

      // Log each control's state
      Object.keys(this.agroForm.controls).forEach(key => {
        const control = this.agroForm.get(key);
        if (control) {
          const isInvalid = control.invalid;
          const isTouched = control.touched;
          const isDirty = control.dirty;

          if (control instanceof FormGroup) {
            Object.keys(control.controls).forEach(nestedKey => {
              const nestedControl = control.get(nestedKey);
             /* if (nestedControl) {
                console.log(`  ${key}.${nestedKey}: invalid=${nestedControl.invalid}, touched=${nestedControl.touched}, dirty=${nestedControl.dirty}, errors=`, nestedControl.errors);
              }*/
            });
          }
        }
      });
      
      // Count and list missing required fields
      const missingFields: string[] = [];
      this.collectInvalidFields(this.agroForm, missingFields);
      const message = missingFields.length > 0 
        ? `Please fill all required fields: ${missingFields.join(', ')}`
        : 'Please fill all required fields.';
      
      this.toast.warning('Validation Error', message);
      
      // Force another change detection after a brief delay to ensure UI updates
      setTimeout(() => {
        this.cd.detectChanges();
      }, 100);
      
      return;
    }

    if (!this.canSave()) {
      this.toast.warning('Access Denied', 'You do not have permission to perform this action.');
      return;
    }

    this.isSubmitting = true;
    const payload = this.agroForm.value;

    const request$ = this.isEditMode
        ? this.agroSvc.update(this.uuid!, payload)
        : this.agroSvc.create(payload);

    this.sub.add(
        request$.subscribe({
          next: (savedAgro: any) => {
            this.toast.success('Saved', 'Agroprocessor saved successfully!');
            this.isSubmitting = false;

            if (this.isEditMode) {
              const uuid = savedAgro?.uuid || this.uuid;
              this.router.navigate(['/agroprocessors/view', uuid]);
            } else {
              this.router.navigate(['/agroprocessors']);
            }
          },
          error: (err: any) => {
            console.error('Error saving agroprocessor:', err);
            this.toast.error('Save Error', 'Unable to save agroprocessor data.');
            this.isSubmitting = false;
          }
        })
    );
  }



  // Navigation
  goBack(): void {
    this.router.navigate(['/agroprocessors']);
  }

  goBackToView(): void {
    if (this.uuid) {
      this.router.navigate(['/agroprocessors/view', this.uuid]);
    } else {
      this.goBack();
    }
  }
}
