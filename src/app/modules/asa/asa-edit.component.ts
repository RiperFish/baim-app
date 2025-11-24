import { Component, OnInit, inject, signal, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';

import { environment } from '../../../environments/environment';
import { AsaApiService } from '../../services/asa.api.service';
import { AgriInput } from '../../models/asa.models';
import { ToastService } from '../../services/toast.service';

type Option = { uuid: string; name: string; hierarchy?: string };

@Component({
  selector: 'app-asa-edit',
  standalone: true,
  templateUrl: './asa-edit.component.html',
  styleUrls: ['./asa-edit.component.css'],
  imports: [
    CommonModule,            // *ngIf, *ngFor, etc.
    RouterModule,            // [routerLink] used by back button, etc.
    ReactiveFormsModule      // [formGroup], formControlName
  ],
})
export class AsaEditComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(AsaApiService);
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);

  isEditMode = signal(false);
  isSubmitting = signal(false);
  loadingRefs = signal(true);
  currentUuid: string | null = null;

  // refs for selects
  parentOptions: Option[] = [];
  commodityOptions: Option[] = [];
  
  // Searchable parent ASA dropdown
  parentSearchTerm = signal('');
  filteredParentOptions: Option[] = [];
  showParentDropdown = signal(false);
  
  // Searchable commodity dropdown
  commoditySearchTerm = signal('');
  filteredCommodityOptions: Option[] = [];
  showCommodityDropdown = signal(false);

  // Reactive form (ASA == AgriInput)
  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    description: [''],
    parentUuid: [null],     // optional
    commodityUuid: [null],  // optional
  });

  // convenience
  get f() { return this.form.controls; }
  isFieldInvalid(field: string) {
    const c = this.form.get(field);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  private markFormGroupTouched(group: FormGroup): void {
    Object.keys(group.controls).forEach(key => {
      const control = group.get(key);
      if (control) {
        control.markAsTouched();
        control.markAsDirty();
        if (control instanceof FormGroup) {
          this.markFormGroupTouched(control);
        }
      }
    });
  }

  private collectInvalidFields(group: FormGroup, fields: string[]): void {
    Object.keys(group.controls).forEach(key => {
      const control = group.get(key);
      if (control && control.invalid && (control.dirty || control.touched)) {
        fields.push(key);
        if (control instanceof FormGroup) {
          this.collectInvalidFields(control, fields);
        }
      }
    });
  }

  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      'name': 'ASA Name'
    };
    return labels[fieldName] || fieldName;
  }

  ngOnInit(): void {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    this.isEditMode.set(!!uuid);
    this.currentUuid = uuid;

    // Initialize search terms
    this.parentSearchTerm.set('');
    this.commoditySearchTerm.set('');

    // Subscribe to form changes to update parent search term when form is patched
    // Note: This subscription may fire during initial form patching, but  handle that
    // by setting the search term in loadAsaData after a setTimeout
    this.form.get('parentUuid')?.valueChanges.subscribe((parentUuid) => {
      if (parentUuid && this.parentOptions.length > 0) {
        const parent = this.parentOptions.find(p => p.uuid === parentUuid);
        if (parent) {
          // Only update if the search term is empty or different (to avoid clearing during load)
          const currentTerm = this.parentSearchTerm();
          const newTerm = parent.hierarchy || parent.name;
          if (!currentTerm || currentTerm !== newTerm) {
            this.parentSearchTerm.set(newTerm);
          }
        }
        // Don't clear if parentUuid exists but parent not found - might be loading
        // The loadAsaData method will handle setting the correct value
      } else if (!parentUuid) {
        // Only clear if parentUuid is explicitly null/empty
        this.parentSearchTerm.set('');
      }
    });

    // Subscribe to form changes to update commodity search term when form is patched
    this.form.get('commodityUuid')?.valueChanges.subscribe((commodityUuid) => {
      if (commodityUuid && this.commodityOptions.length > 0) {
        const commodity = this.commodityOptions.find(c => c.uuid === commodityUuid);
        if (commodity) {
          this.commoditySearchTerm.set(commodity.hierarchy || commodity.name);
        } else {
          this.commoditySearchTerm.set('');
        }
      } else {
        this.commoditySearchTerm.set('');
      }
    });

    // load parent + commodity options first, then load ASA data if editing
    this.loadReferenceData().then(() => {
      if (uuid) {
        this.loadAsaData(uuid);
      }
    });
  }

  private async loadReferenceData(): Promise<void> {
    return new Promise((resolve) => {
      let loadedCount = 0;
      const totalLoads = 2;

      const checkComplete = () => {
        loadedCount++;
        if (loadedCount === totalLoads) {
          this.loadingRefs.set(false);
          resolve();
        }
      };

      // Load parent options from AgriInput domain (same domain as ASA)
      // This loads all existing ASAs that can be used as parents
      this.api.list('', 2000).subscribe({
        next: ({ items }) => {
          this.parentOptions = (items || []).map(i => ({
            uuid: i.uuid,
            name: i.name,
            hierarchy: i.hierarchy
          })).sort((a, b) => {
            // Sort alphabetically by name first, then by hierarchy for better organization
            const nameCompare = (a.name || '').localeCompare(b.name || '');
            if (nameCompare !== 0) return nameCompare;
            // If names are equal, sort by hierarchy
            const aHierarchy = a.hierarchy || a.name;
            const bHierarchy = b.hierarchy || b.name;
            return aHierarchy.localeCompare(bHierarchy);
          });
          this.filteredParentOptions = [...this.parentOptions];
          checkComplete();
        },
        error: (err) => {
          this.parentOptions = [];
          this.filteredParentOptions = [];
          this.toastService.warning('Warning', 'Could not load parent ASAs. You can still create a top-level ASA.');
          checkComplete();
        }
      });

      // Load commodities from backend Commodity domain
      // Endpoint: /api/commodity/list returns commodityService.edgeCommodities as JSON array
      const commodityUrl = `${environment.apiUrl}/commodity/list`;

      this.http.get<any>(commodityUrl).subscribe({
        next: (res) => {

          let commodities: Option[] = [];
          
          // Handle different response formats
          if (Array.isArray(res)) {
            commodities = res;
          } else if (res?.items && Array.isArray(res.items)) {
            commodities = res.items;
          } else if (res?.data && Array.isArray(res.data)) {
            commodities = res.data;
          } else if (res?.content && Array.isArray(res.content)) {
            commodities = res.content;
          } else {
            console.warn('Unexpected commodities response format:', res);
          }
          
          // Log first few commodities to see structure
          /*if (commodities.length > 0) {
            console.log('First commodity sample:', commodities[0]);
          }*/
          
          // Map and filter commodities - ONLY use uuid, never fall back to id
          const mappedCommodities = commodities
            .map((c: any): Option | null => {
              // ONLY use uuid - never fall back to id
              // Filter out any commodities without a valid UUID string
              if (!c.uuid || typeof c.uuid !== 'string' || c.uuid.trim() === '') {
                console.warn('Commodity missing valid UUID, filtering out:', c);
                return null;
              }
              const mapped: Option = {
                uuid: c.uuid.trim(), // Ensure it's a string UUID
                name: c.name || '',
                hierarchy: c.hierarchy || ''
              };
              return mapped;
            })
            .filter((c: Option | null): c is Option => {
              // Type guard: ensure c is not null and has required fields
              if (!c) return false;
              const hasUuid = !!c.uuid && typeof c.uuid === 'string' && c.uuid.trim() !== '';
              const hasName = !!c.name && c.name.trim().length > 0;
              if (!hasUuid || !hasName) {
                console.warn('Filtered out commodity (missing uuid or name):', c);
              }
              return hasUuid && hasName;
            });
          
          // Sort the filtered commodities by hierarchy first (if available), then by name
          this.commodityOptions = mappedCommodities.sort((a, b) => {
            // If both have hierarchy, sort by hierarchy
            if (a.hierarchy && b.hierarchy) {
              const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
              if (hierarchyCompare !== 0) return hierarchyCompare;
            }
            // If only one has hierarchy, prioritize it
            if (a.hierarchy && !b.hierarchy) return -1;
            if (!a.hierarchy && b.hierarchy) return 1;
            // If neither has hierarchy, or hierarchy is equal, sort by name
            return (a.name || '').localeCompare(b.name || '');
          });
          // Initialize filtered commodity options
          this.filteredCommodityOptions = [...this.commodityOptions];
          // Force change detection to ensure options are rendered
          this.cdr.detectChanges();
          checkComplete();
        },
        error: (err) => {
          console.error('Error loading commodities from /api/commodity/list:', err);
          console.error('Commodities API error details:', err.status, err.statusText, err.error);
          this.commodityOptions = [];
          this.toastService.warning('Warning', 'Could not load commodities. You can still create ASA without selecting a commodity.');
          checkComplete();
        }
      });
    });
  }

  private loadAsaData(uuid: string): void {
    this.api.get(uuid).subscribe({
      next: (ai) => {
        // Wait for reference data to be loaded before patching form
        if (this.loadingRefs()) {
          // If still loading, wait a bit and try again
          setTimeout(() => this.loadAsaData(uuid), 100);
          return;
        }

        // Exclude current ASA from parent options in edit mode
        this.parentOptions = this.parentOptions.filter(p => p.uuid !== uuid);
        
        // If the parent exists in the API response but isn't in parentOptions, add it
        if (ai.parent?.uuid && !this.parentOptions.find(p => p.uuid === ai.parent?.uuid)) {
          this.parentOptions.push({
            uuid: ai.parent.uuid,
            name: ai.parent.name || '',
            hierarchy: ai.parent.name || '' // Use name as hierarchy if hierarchy is not available
          });
          // Re-sort after adding
          this.parentOptions.sort((a, b) => {
            const nameCompare = (a.name || '').localeCompare(b.name || '');
            if (nameCompare !== 0) return nameCompare;
            const aHierarchy = a.hierarchy || a.name;
            const bHierarchy = b.hierarchy || b.name;
            return aHierarchy.localeCompare(bHierarchy);
          });
        }
        
        this.filteredParentOptions = [...this.parentOptions];

        // Find selected parent and commodity for display
        const selectedParent = ai.parent ? this.parentOptions.find(p => p.uuid === ai.parent?.uuid) : null;

        // Patch form first
        this.form.patchValue({
          name: ai.name || '',
          description: ai.description || '',
          parentUuid: ai.parent?.uuid || null,
          commodityUuid: ai.commodity?.uuid || null,
        });

        // Set search terms after patching form, using setTimeout to ensure it happens after valueChanges
        setTimeout(() => {
          if (selectedParent) {
            const displayValue = selectedParent.hierarchy || selectedParent.name;
            this.parentSearchTerm.set(displayValue);
          } else if (ai.parent?.uuid) {
            // If parent exists but wasn't found, use the name from API response
            const displayValue = ai.parent.name || '';
            this.parentSearchTerm.set(displayValue);
          }

          const selectedCommodity = ai.commodity ? this.commodityOptions.find(c => c.uuid === ai.commodity?.uuid) : null;
          if (selectedCommodity) {
            this.commoditySearchTerm.set(selectedCommodity.hierarchy || selectedCommodity.name);
          } else if (ai.commodity?.uuid) {
            // If commodity exists but wasn't found, use the name from API response
            this.commoditySearchTerm.set(ai.commodity.name || '');
          }
        }, 0);
      },
      error: (err) => {
        console.error('Error loading ASA data:', err);
        this.toastService.error('Error', 'Failed to load ASA data. Please try again.');
        this.router.navigate(['/asa/list']);
      }
    });
  }

  // Searchable parent ASA methods
  onParentSearchChange(searchTerm: string): void {
    this.parentSearchTerm.set(searchTerm);
    const term = searchTerm.toLowerCase().trim();
    
    if (!term) {
      this.filteredParentOptions = [...this.parentOptions];
    } else {
      this.filteredParentOptions = this.parentOptions.filter(p => {
        const nameMatch = p.name.toLowerCase().includes(term);
        const hierarchyMatch = p.hierarchy?.toLowerCase().includes(term);
        return nameMatch || hierarchyMatch;
      }).sort((a, b) => {
        // Prioritize name matches, then hierarchy matches
        const aNameMatch = a.name.toLowerCase().includes(term);
        const bNameMatch = b.name.toLowerCase().includes(term);
        if (aNameMatch && !bNameMatch) return -1;
        if (!aNameMatch && bNameMatch) return 1;
        // If both match the same way, sort alphabetically by name, then hierarchy
        const nameCompare = (a.name || '').localeCompare(b.name || '');
        if (nameCompare !== 0) return nameCompare;
        const aHierarchy = a.hierarchy || a.name;
        const bHierarchy = b.hierarchy || b.name;
        return aHierarchy.localeCompare(bHierarchy);
      });
    }
    
    this.showParentDropdown.set(true);
  }

  selectParent(parent: Option): void {
    this.form.patchValue({ parentUuid: parent.uuid });
    // Update search term after form update (outside template rendering)
    setTimeout(() => {
      this.parentSearchTerm.set(parent.hierarchy || parent.name);
    }, 0);
    this.showParentDropdown.set(false);
  }

  onParentInputFocus(): void {
    if (this.filteredParentOptions.length > 0) {
      this.showParentDropdown.set(true);
    }
  }

  onParentInputBlur(): void {
    // Delay to allow click on dropdown item
    setTimeout(() => {
      this.showParentDropdown.set(false);
    }, 200);
  }

  getParentDisplayValue(): string {
    const parentUuid = this.form.get('parentUuid')?.value;
    if (!parentUuid) {
      return '';
    }
    const parent = this.parentOptions.find(p => p.uuid === parentUuid);
    if (parent) {
      return parent.hierarchy || parent.name;
    }
    return '';
  }

  // Searchable commodity methods
  onCommoditySearchChange(searchTerm: string): void {
    this.commoditySearchTerm.set(searchTerm);
    const term = searchTerm.toLowerCase().trim();
    
    if (!term) {
      this.filteredCommodityOptions = [...this.commodityOptions];
    } else {
      this.filteredCommodityOptions = this.commodityOptions.filter(c => {
        const nameMatch = c.name.toLowerCase().includes(term);
        const hierarchyMatch = c.hierarchy?.toLowerCase().includes(term);
        return nameMatch || hierarchyMatch;
      }).sort((a, b) => {
        // Sort by hierarchy first (if available), then by name
        // If both have hierarchy, sort by hierarchy
        if (a.hierarchy && b.hierarchy) {
          const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
          if (hierarchyCompare !== 0) return hierarchyCompare;
        }
        // If only one has hierarchy, prioritize it
        if (a.hierarchy && !b.hierarchy) return -1;
        if (!a.hierarchy && b.hierarchy) return 1;
        // If neither has hierarchy, or hierarchy is equal, sort by name
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    
    this.showCommodityDropdown.set(true);
  }

  selectCommodity(commodity: Option): void {
    // Ensure using a UUID string, not a numeric ID
    if (!commodity.uuid || typeof commodity.uuid !== 'string') {
      console.error('ERROR: Commodity selected without valid UUID string:', commodity);
      this.toastService.error('Error', 'Selected commodity does not have a valid UUID');
      return;
    }
    
    // Validate UUID format (basic check - should be a non-empty string)
    const uuidStr = commodity.uuid.trim();
    if (uuidStr === '' || /^\d+$/.test(uuidStr)) {
      console.error('ERROR: Commodity UUID appears to be numeric ID instead of UUID:', uuidStr);
      this.toastService.error('Error', 'Commodity must use UUID, not numeric ID');
      return;
    }
    
    this.form.patchValue({ commodityUuid: uuidStr });
    // Update search term after form update (outside template rendering)
    setTimeout(() => {
      this.commoditySearchTerm.set(commodity.hierarchy || commodity.name);
    }, 0);
    this.showCommodityDropdown.set(false);
  }

  onCommodityInputFocus(): void {
    if (this.filteredCommodityOptions.length > 0) {
      this.showCommodityDropdown.set(true);
    }
  }

  onCommodityInputBlur(): void {
    // Delay to allow click on dropdown item
    setTimeout(() => {
      this.showCommodityDropdown.set(false);
    }, 200);
  }

  getCommodityDisplayValue(): string {
    const commodityUuid = this.form.get('commodityUuid')?.value;
    if (!commodityUuid) {
      return '';
    }
    const commodity = this.commodityOptions.find(c => c.uuid === commodityUuid);
    if (commodity) {
      return commodity.hierarchy || commodity.name;
    }
    return '';
  }

  canSubmitForm(): boolean {
    return this.form.valid && !this.isSubmitting();
  }

  canSaveAsa(): boolean {
    return !this.isSubmitting();
  }

  onSubmit() {

    // Mark all fields as touched and dirty to trigger validation
    this.form.markAllAsTouched();
    this.markFormGroupTouched(this.form);
    
    // Force change detection
    this.cdr.detectChanges();
    setTimeout(() => {
      this.cdr.detectChanges();
    }, 100);
    
    if (!this.form.valid) {
      const missingFields: string[] = [];
      this.collectInvalidFields(this.form, missingFields);
      const fieldLabels = missingFields.map(f => this.getFieldLabel(f)).join(', ');
      this.toastService.error('Validation Error', `Please fill in all required fields: ${fieldLabels}`);
      return;
    }
    
    this.isSubmitting.set(true);

    const formValue = this.form.value;

    const payload: any = {
      name: (formValue.name || '').trim(),
    };

    // Convert empty strings to null for optional fields
    payload.description = formValue.description?.trim() || null;
    
    // Handle parentUuid - ensure it's a valid UUID string or null
    // Accept both string and number types, convert to string
    const parentUuidValue = formValue.parentUuid;
    if (parentUuidValue != null && parentUuidValue !== '') {
      const parentUuidStr = String(parentUuidValue).trim();
      payload.parentUuid = parentUuidStr !== '' ? parentUuidStr : null;
    } else {
      payload.parentUuid = null;
    }
    
    // Handle commodityUuid - ensure it's a valid UUID string or null
    // Accept both string and number types, convert to string
    const commodityUuidValue = formValue.commodityUuid;
    if (commodityUuidValue != null && commodityUuidValue !== '') {
      const commodityUuidStr = String(commodityUuidValue).trim();
      payload.commodityUuid = commodityUuidStr !== '' ? commodityUuidStr : null;
    } else {
      payload.commodityUuid = null;
    }

    const uuid = this.route.snapshot.paramMap.get('uuid');

    const done = (saved: AgriInput) => {
      this.isSubmitting.set(false);
      const action = this.isEditMode() ? 'updated' : 'created';
      
      this.toastService.success('Success', `ASA ${action} successfully!`);
      
      // Ensure  have a valid UUID before navigating
      const savedUuid = saved?.uuid || (this.isEditMode() ? uuid : null);
      if (savedUuid) {
        this.router.navigate(['/asa/view', savedUuid]);
      } else {
        console.error('No UUID available for navigation. Response:', saved);
        this.toastService.warning('Warning', 'ASA saved but could not navigate to view. Please refresh the list.');
        this.router.navigate(['/asa/list']);
      }
    };

    const fail = (error: any) => {
      this.isSubmitting.set(false);
      console.error('Error saving ASA:', error);
      
      let errorMessage = 'Failed to save ASA. Please try again.';
      let errorDetails = '';

      // Parse backend error response
      if (error?.error) {
        if (typeof error.error === 'object') {
          // Backend validation errors (422)
          if (error.status === 422) {
            const errors = error.error;
            if (errors.errors) {
              // Grails validation errors format
              const errorList = Array.isArray(errors.errors) 
                ? errors.errors.map((e: any) => e.defaultMessage || e.message || e).join(', ')
                : JSON.stringify(errors.errors);
              errorMessage = 'Validation failed';
              errorDetails = errorList;
            } else if (errors.message) {
              errorMessage = errors.message;
              errorDetails = errors.details || '';
            }
          } else if (error.error.message) {
            errorMessage = error.error.message;
            errorDetails = error.error.details || '';
          }
        } else if (typeof error.error === 'string') {
          errorMessage = error.error;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }

      if (errorDetails) {
        this.toastService.error(errorMessage, errorDetails);
      } else {
        this.toastService.error('Save Error', errorMessage);
      }
    };

    if (this.isEditMode()) {
      this.api.update(uuid!, payload).subscribe({ next: done, error: fail });
    } else {
      this.api.create(payload).subscribe({ next: done, error: fail });
    }
  }

  goBack() {
    this.router.navigate(['/asa/list']);
  }
}
