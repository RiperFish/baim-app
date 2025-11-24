import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { PlantApiService } from '../../services/plant.service';
import { PlantSpecies, CreatePlantSpeciesRequest, PlantCategory } from '../../models/plant.model';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { take } from 'rxjs/operators';

@Component({
  selector: 'app-plant-registry-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './plant-registry-edit.component.html',
  styleUrls: ['./plant-registry-edit.component.css']
})
export class PlantRegistryEditComponent implements OnInit {
  speciesForm: FormGroup;
  isEditMode = false;
  isSubmitting = false;
  
  // Categories from API
  categories: { value: string; displayName: string; }[] = [];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private plantService: PlantApiService,
    private toastService: ToastService,
    private authService: AuthService,
    private cd: ChangeDetectorRef
  ) {
    this.speciesForm = this.createForm();
  }

  ngOnInit() {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    this.isEditMode = !!uuid;

    // Check permissions
    if (this.isEditMode && !this.canEditSpecies()) {
      this.toastService.error('Access Denied', 'You do not have permission to edit plant species');
      this.router.navigate(['/plant-species/list']);
      return;
    }

    if (!this.isEditMode && !this.canCreateSpecies()) {
      this.toastService.error('Access Denied', 'You do not have permission to create plant species');
      this.router.navigate(['/plant-species/list']);
      return;
    }
    
    // Load categories
    this.plantService.plantCategories$.subscribe(categories => {
      this.categories = categories;
    });
    
    // Load species data if in edit mode (don't wait for categories,  match them when they load)
    if (this.isEditMode && uuid) {
      this.loadSpecies(uuid);
    }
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

  loadSpecies(uuid: string) {
    this.plantService.getSpeciesByUuid(uuid).subscribe({
      next: (species: PlantSpecies) => {
        // Find matching category value from lookup
        let categoryValue = '';
        let foundMatch = false;
        if (species.category) {
          const categoryStr = String(species.category).toUpperCase();
          // Try to find matching category in loaded categories
          const matchingCategory = this.categories.find(
            cat => cat.value.toUpperCase() === categoryStr || 
                   cat.displayName.toUpperCase() === categoryStr
          );
          if (matchingCategory) {
            categoryValue = matchingCategory.value;
            foundMatch = true;
          } else {
            // If categories not loaded yet, use the raw value and update later
            categoryValue = String(species.category);
          }
        }

        this.speciesForm.patchValue({
          commonName: species.commonName || '',
          scientificName: species.scientificName || '',
          speciesName: species.speciesName || '',
          family: species.family || '',
          category: categoryValue,
          description: species.description || '',
          code: species.code || '',
          plantPriority: species.plantPriority || false,
          marketPlant: species.marketPlant || false,
          isActive: species.isActive !== false
        });

        // If categories weren't loaded when  set the category, update it when they load
        if (categoryValue && !foundMatch && this.categories.length === 0) {
          this.plantService.plantCategories$.pipe(take(1)).subscribe(cats => {
            if (cats.length > 0) {
              const catStr = categoryValue.toUpperCase();
              const match = cats.find(
                cat => cat.value.toUpperCase() === catStr || 
                       cat.displayName.toUpperCase() === catStr
              );
              if (match) {
                this.speciesForm.patchValue({ category: match.value });
              }
            }
          });
        }
      },
      error: (error: any) => {
        console.error('Error loading species:', error);
        this.toastService.error('Error', 'Failed to load plant species');
        this.router.navigate(['/plant-species/list']);
      }
    });
  }

  onSubmit() {

    // Mark all fields as touched and dirty to trigger validation
    this.speciesForm.markAllAsTouched();
    this.markFormGroupTouched(this.speciesForm);
    
    // Force change detection
    this.cd.detectChanges();
    setTimeout(() => {
      this.cd.detectChanges();
    }, 100);
    
    if (!this.speciesForm.valid) {
      const missingFields: string[] = [];
      this.collectInvalidFields(this.speciesForm, missingFields);
      const fieldLabels = missingFields.map(f => this.getFieldLabel(f)).join(', ');
      this.toastService.error('Validation Error', `Please fill in all required fields: ${fieldLabels}`);
      return;
    }
    
    this.isSubmitting = true;
    
    const formValue = this.speciesForm.value;

      if (this.isEditMode) {
        const uuid = this.route.snapshot.paramMap.get('uuid')! as string;
        const updateData: Partial<PlantSpecies> = {
          commonName: formValue.commonName.trim(),
          scientificName: formValue.scientificName?.trim() || null,
          speciesName: formValue.speciesName?.trim() || null,
          family: formValue.family?.trim() || null,
          category: formValue.category || null,
          description: formValue.description?.trim() || null,
          code: formValue.code?.trim() || null,
          plantPriority: formValue.plantPriority || false,
          marketPlant: formValue.marketPlant || false,
          isActive: formValue.isActive !== false
        };
        
        this.plantService.updateSpecies(uuid, updateData).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Plant species updated successfully');
            this.router.navigate(['/plant-species/view', uuid]);
          },
          error: (error) => {
            this.isSubmitting = false;
            console.error('Error updating species:', error);
            this.toastService.error('Error', 'Failed to update plant species');
          }
        });
      } else {
        const createData: CreatePlantSpeciesRequest = {
          commonName: formValue.commonName.trim(),
          scientificName: formValue.scientificName?.trim() || undefined,
          speciesName: formValue.speciesName?.trim() || undefined,
          family: formValue.family?.trim() || undefined,
          category: formValue.category || undefined,
          description: formValue.description?.trim() || undefined,
          code: formValue.code?.trim() || undefined,
          plantPriority: formValue.plantPriority || false,
          marketPlant: formValue.marketPlant || false,
          isActive: formValue.isActive !== false
        };
        
        this.plantService.createSpecies(createData).subscribe({
          next: (createdSpecies) => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Plant species created successfully');
            // Navigate to view page if UUID is available, otherwise go to list
            if (createdSpecies?.uuid) {
              this.router.navigate(['/plant-species/view', createdSpecies.uuid]);
            } else {
              this.router.navigate(['/plant-species/list']);
            }
          },
          error: (error) => {
            this.isSubmitting = false;
            console.error('Error creating species:', error);
            this.toastService.error('Error', 'Failed to create plant species');
          }
        });
      }
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.speciesForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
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
      'commonName': 'Common Name'
    };
    return labels[fieldName] || fieldName;
  }

  goBack() {
    this.router.navigate(['/plant-species/list']);
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  canSubmitForm(): boolean {
    return this.speciesForm.valid;
  }

  canSaveSpecies(): boolean {
    return this.isEditMode ? this.canEditSpecies() : this.canCreateSpecies();
  }

  // RBAC methods
  canCreateSpecies(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canEditSpecies(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }
}