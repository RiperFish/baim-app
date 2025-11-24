import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { PlantApiService } from '../../services/plant.service';
import { PlantVariety, PlantSpecies, CreatePlantVarietyRequest } from '../../models/plant.model';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { take } from 'rxjs/operators';

@Component({
  selector: 'app-plant-variety-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="dashboard-content-container">
      <div class="page-header">
        <div class="page-title">
          <h1>{{ isEditMode ? 'Edit' : 'Create' }} Plant Variety</h1>
        </div>
        
        <button class="btn btn-secondary" (click)="goBack()">
          <i class="fas fa-arrow-left"></i> Back
        </button>
      </div>

      
      <form [formGroup]="varietyForm" (ngSubmit)="onSubmit()">
        <!-- Basic Information -->
        <div class="form-section">
          <div class="form-section-header">
            <h3>
              <div class="form-header-icon">
                <i class="fa fa-address-card"></i>
              </div>
              Basic Information
            </h3>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">
                Common Name *
                <i class="fas fa-question-circle help-icon" title="Common name for this plant variety"></i>
              </label>
              <input
                type="text"
                class="form-control"
                formControlName="commonName"
                placeholder="e.g., Tommy Atkins"
                [class.error]="isFieldInvalid('commonName')"
              >
              <small class="form-help">Enter the common name used for this specific variety</small>
              <div class="error-message" *ngIf="isFieldInvalid('commonName')">
                Common name is required
              </div>
            </div>
            
            <div class="form-group">
              <label class="form-label">
                Variety Name
                <i class="fas fa-question-circle help-icon" title="Specific variety or cultivar name"></i>
              </label>
              <input
                type="text"
                class="form-control"
                formControlName="varietyName"
                placeholder="e.g., Tommy Atkins"
              >
              <small class="form-help">Specific variety or cultivar name if different from common name</small>
            </div>
          </div>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">
                Scientific Name
                <i class="fas fa-question-circle help-icon" title="Scientific name including variety designation"></i>
              </label>
              <input
                type="text"
                class="form-control"
                formControlName="scientificName"
                placeholder="e.g., Mangifera indica 'Tommy Atkins'"
              >
              <small class="form-help">Scientific name with variety designation in quotes</small>
            </div>
            <div class="form-group">
              <label class="form-label">
                Propagation Method
                <i class="fas fa-question-circle help-icon" title="Primary method used to propagate this variety"></i>
              </label>
              <select
                class="form-control"
                formControlName="propagationMethod">
                <option value="">Select Method</option>
                <option *ngFor="let method of propagationMethods" [value]="method.value">
                  {{ method.displayName }}
                </option>
              </select>
              <small class="form-help">Select the primary method used to propagate this variety</small>
            </div>
          </div>
        </div>

        <!-- Growing Information -->
        <div class="form-section">
          <div class="form-section-header">
            <h3>
              <div class="form-header-icon">
                <i class="fas fa-seedling"></i>
              </div>
              Growing Information
            </h3>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">
                Maturity Days
                <i class="fas fa-question-circle help-icon" title="Number of days from planting to harvest/maturity"></i>
              </label>
              <input
                type="number"
                class="form-control"
                formControlName="maturityDays"
                min="1"
                placeholder="e.g., 90"
              >
              <small class="form-help">Average number of days from planting to harvest or maturity</small>
            </div>
            <div class="form-group">
              <label class="form-label">
                Average Yield (kg)
                <i class="fas fa-question-circle help-icon" title="Expected yield per plant or per unit area"></i>
              </label>
              <input
                type="number"
                class="form-control"
                formControlName="averageYieldKg"
                min="0"
                step="0.1"
                placeholder="e.g., 25.5"
              >
              <small class="form-help">Average expected yield in kilograms per plant or per unit area</small>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">
                Climate Requirements
                <i class="fas fa-question-circle help-icon" title="Preferred climate conditions for optimal growth"></i>
              </label>
              <input
                type="text"
                class="form-control"
                formControlName="climate"
                placeholder="e.g., Tropical, Subtropical"
              >
              <small class="form-help">Describe the ideal climate conditions for this variety</small>
            </div>
            <div class="form-group">
              <label class="form-label">
                Soil Requirements
                <i class="fas fa-question-circle help-icon" title="Preferred soil type and conditions"></i>
              </label>
              <input
                type="text"
                class="form-control"
                formControlName="soil"
                placeholder="e.g., Well-drained, Sandy loam"
              >
              <small class="form-help">Describe the preferred soil type and drainage requirements</small>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">
              Characteristics
              <i class="fas fa-question-circle help-icon" title="Physical and growth characteristics of this variety"></i>
            </label>
            <textarea
              class="form-control"
              formControlName="characteristics"
              rows="3"
              placeholder="Describe the variety's characteristics"
            ></textarea>
            <small class="form-help">Describe physical appearance, growth habits, and distinguishing features</small>
          </div>

          <div class="form-group">
            <label class="form-label">
              Uses
              <i class="fas fa-question-circle help-icon" title="Primary uses and applications of this variety"></i>
            </label>
            <textarea
              class="form-control"
              formControlName="uses"
              rows="3"
              placeholder="Describe the variety's uses"
            ></textarea>
            <small class="form-help">Describe how this variety is typically used (food, medicine, ornamental, etc.)</small>
          </div>
        </div>

        <!-- Additional Flags -->
        <div class="form-section">
          <div class="form-section-header">
            <h3>
              <div class="form-header-icon">
                <i class="fas fa-flag"></i>
              </div>
              Additional Flags
            </h3>
          </div>
          <div class="checkbox-group">
            <div class="checkbox-item">
              <input 
                type="checkbox" 
                id="plantPriority"
                formControlName="plantPriority">
              <label for="plantPriority">
                Plant Priority
                <i class="fas fa-question-circle help-icon" title="Mark as high priority for cultivation programs"></i>
              </label>
            </div>
            <small class="form-help">Mark as a high priority variety for special attention in cultivation programs</small>
            
            <div class="checkbox-item">
              <input 
                type="checkbox" 
                id="marketPlant"
                formControlName="marketPlant">
              <label for="marketPlant">
                Market Plant
                <i class="fas fa-question-circle help-icon" title="Indicates commercial viability and market demand"></i>
              </label>
            </div>
            <small class="form-help">Indicates if this variety has commercial value and is typically sold in markets</small>
          </div>
        </div>

        <!-- Description -->
        <div class="form-section">
          <div class="form-section-header">
            <h3>
              <div class="form-header-icon">
                <i class="fa fa-file-text"></i>
              </div>
              Description
            </h3>
          </div>
          <div class="form-group">
            <label class="form-label">
              Description
              <i class="fas fa-question-circle help-icon" title="Detailed description of this plant variety"></i>
            </label>
            <textarea
              class="form-control"
              formControlName="description"
              rows="4"
              placeholder="Optional description of the plant variety"
            ></textarea>
            <small class="form-help">Provide a comprehensive description of this variety's unique characteristics and features</small>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-secondary" (click)="goBack()">
            Cancel
          </button>
          <button 
            type="submit" 
            class="btn btn-primary"
            [disabled]="varietyForm.invalid || isSubmitting">
            {{ isSubmitting ? 'Saving...' : (isEditMode ? 'Update' : 'Create') }} Variety
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .form-section {
      margin-bottom: 40px;
      padding: 16px;
      background-color: var(--sidebar-gray);
      border-radius: 8px;
      border-left: 4px solid var(--primary-green);

      background: var(--card-background);
      border-radius: 8px;
      box-shadow: 0 1px 0 rgba(124, 179, 66, 0.1);
      overflow: hidden;
      border: 1px solid var(--border-light);
      border: 1.5px solid #e3e3e3;
      background: #f8fafb;
      /* box-shadow: none; */
      background: #f3ebe547;
      background: #fff;
      height: fit-content;
      box-shadow: var(--shadow-light);
    }

    .form-section-header {
      /* background: var(--primary-green); */
      color: #000;
      /* padding: 12px; */
      padding-bottom: 12px;
      border-bottom: 1px solid #e3e3e3;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .form-header-icon {
      width: 32px;
      height: 32px;
      border-radius: 4px;
      border: 1px solid #7cb34242;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--primary-green);
      font-size: 16px;
      flex-shrink: 0;
      background: white;
    }

    .form-section-header h3 {
      color: var(--text-primary);
      color: #2d2f40;
      margin: 0;
      font-size: 18px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-bottom: 12px;
      padding-inline: 8px;
    }

    .form-row:last-child,
    .form-row:last-child .form-group {
      margin-bottom: 8px;
    }

    .form-row .form-group {
      padding-inline: 0;
    }

    .form-group {
      margin-bottom: 20px;
      padding-inline: 8px;
    }

    .form-label {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
      font-weight: 400;
      color: var(--text-primary);
      font-size: 14px;
    }

    .form-control {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border-light);
      border-radius: 4px;
      font-size: 14px;
      transition: border-color 0.3s ease;
    }

    .form-control:focus {
      outline: none;
      border-color: var(--primary-color);
      box-shadow: 0 0 0 2px rgba(76, 175, 80, 0.2);
    }

    .form-control.error {
      border-color: #dc3545;
    }

    .error-message {
      color: #dc3545;
      font-size: 12px;
      margin-top: 5px;
    }

    .checkbox-group {
      display: flex;
      flex-direction: column;
      gap: 15px;
    }

    .checkbox-item {
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
    }

    .checkbox-item input[type="checkbox"] {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }

    .checkbox-item label {
      cursor: pointer;
      margin-bottom: 0;
      font-weight: 500;
    }

    .form-text {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 4px;
    }

    .card {
      background: white;
      border-radius: 8px;
      padding: 30px;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .form-actions {
      display: flex;
      gap: 15px;
      justify-content: flex-end;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid var(--border-light);
    }

    @media (max-width: 768px) {
      .edit-container {
        margin-left: 0;
        padding: 20px;
      }

      .page-header {
        flex-direction: column;
        gap: 20px;
        align-items: stretch;
      }

      .form-row {
        grid-template-columns: 1fr;
      }

      .form-actions {
        flex-direction: column;
      }
    }
  `]
})
export class PlantVarietyEditComponent implements OnInit {
  varietyForm: FormGroup;
  isEditMode = false;
  isSubmitting = false;
  varietyId: string | null = null;
  speciesId: string | null = null;
  parentSpecies: PlantSpecies | null = null;

  // Propagation methods from API
  propagationMethods: { value: string; displayName: string; }[] = [];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private plantService: PlantApiService,
    private toastService: ToastService,
    private authService: AuthService
  ) {
    this.varietyForm = this.createForm();
  }

  ngOnInit() {
    this.varietyId = this.route.snapshot.paramMap.get('uuid');
    this.speciesId = this.route.snapshot.paramMap.get('speciesId');
    this.isEditMode = !!this.varietyId;

    // Check permissions
    if (this.isEditMode && !this.canEditVariety()) {
      this.toastService.error('Access Denied', 'You do not have permission to edit plant varieties');
      this.router.navigate(['/plant-species/list']);
      return;
    }

    if (!this.isEditMode && !this.canCreateVariety()) {
      this.toastService.error('Access Denied', 'You do not have permission to create plant varieties');
      this.router.navigate(['/plant-species/list']);
      return;
    }

    // Load propagation methods
    this.plantService.propagationMethods$.subscribe(methods => {
      this.propagationMethods = methods;
    });
    
    // Load variety data if in edit mode (don't wait for propagation methods, match them when they load)
    if (this.isEditMode && this.varietyId) {
      this.loadVariety(this.varietyId);
    }
    
    if (!this.isEditMode && this.speciesId) {
      this.loadParentSpecies(this.speciesId);
    }
  }

  createForm(): FormGroup {
    return this.fb.group({
      commonName: ['', Validators.required],
      varietyName: [''],
      scientificName: [''],
      propagationMethod: [''],
      maturityDays: [''],
      averageYieldKg: [''],
      climate: [''],
      soil: [''],
      characteristics: [''],
      uses: [''],
      description: [''],
      plantPriority: [false],
      marketPlant: [false],
      isActive: [true]
    });
  }

  loadVariety(uuid: string) {
    if (!uuid) {
      // console.error('No UUID provided');
      this.toastService.error('Error', 'No variety ID provided');
      this.router.navigate(['/plant-species/list']);
      return;
    }
    
    this.plantService.getVarietyByUuid(uuid).subscribe({
      next: (variety) => {
        this.populateForm(variety);
        if (variety.speciesUuid) {
          this.loadParentSpecies(variety.speciesUuid);
        }
      },
      error: (error) => {
        console.error('Error loading variety:', error);
        console.error('Error details:', {
          status: error.status,
          statusText: error.statusText,
          message: error.message,
          url: error.url,
          error: error.error
        });
        const errorMessage = error.error?.error || error.error?.message || 'Failed to load plant variety';
        this.toastService.error('Error', errorMessage);
        // Don't navigate away immediately, let user see the error
      }
    });
  }

  loadParentSpecies(speciesUuid: string) {
    this.plantService.getSpeciesByUuid(speciesUuid).subscribe({
      next: (species) => {
        this.parentSpecies = species;
      },
      error: (error) => {
        console.error('Error loading parent species:', error);
        this.parentSpecies = null;
      }
    });
  }

  populateForm(variety: PlantVariety) {
    // Find matching propagation method value from lookup
    let propagationMethodValue = '';
    let foundMatch = false;
    if (variety.propagationMethod) {
      const methodStr = String(variety.propagationMethod).toUpperCase();
      // Try to find matching method in loaded propagation methods
      const matchingMethod = this.propagationMethods.find(
        method => method.value.toUpperCase() === methodStr ||
                  method.displayName.toUpperCase() === methodStr
      );
      if (matchingMethod) {
        propagationMethodValue = matchingMethod.value;
        foundMatch = true;
      } else {
        // If methods not loaded yet, use the raw value and update later
        propagationMethodValue = String(variety.propagationMethod);
      }
    }

    this.varietyForm.patchValue({
      commonName: variety.commonName || '',
      varietyName: variety.varietyName || '',
      scientificName: variety.scientificName || '',
      propagationMethod: propagationMethodValue,
      maturityDays: variety.maturityDays || null,
      averageYieldKg: variety.averageYieldKg || null,
      climate: variety.climate || '',
      soil: variety.soil || '',
      characteristics: variety.characteristics || '',
      uses: variety.uses || '',
      description: variety.description || '',
      plantPriority: variety.plantPriority || false,
      marketPlant: variety.marketPlant || false,
      isActive: variety.isActive !== false
    });

    // If propagation methods weren't loaded when  set the method, update it when they load
    if (propagationMethodValue && !foundMatch && this.propagationMethods.length === 0) {
      this.plantService.propagationMethods$.pipe(take(1)).subscribe(methods => {
        if (methods.length > 0) {
          const methodStr = propagationMethodValue.toUpperCase();
          const match = methods.find(
            method => method.value.toUpperCase() === methodStr ||
                     method.displayName.toUpperCase() === methodStr
          );
          if (match) {
            this.varietyForm.patchValue({ propagationMethod: match.value });
          }
        }
      });
    }
  }

  onSubmit() {
    if (this.varietyForm.valid) {
      this.isSubmitting = true;
      
      const formValue = this.varietyForm.value;

      if (this.isEditMode && this.varietyId) {
        const updateData: Partial<PlantVariety> = {
          commonName: formValue.commonName.trim(),
          varietyName: formValue.varietyName?.trim() || null,
          scientificName: formValue.scientificName?.trim() || null,
          propagationMethod: formValue.propagationMethod || null,
          maturityDays: formValue.maturityDays ? Number(formValue.maturityDays) : null,
          averageYieldKg: formValue.averageYieldKg ? Number(formValue.averageYieldKg) : null,
          climate: formValue.climate?.trim() || null,
          soil: formValue.soil?.trim() || null,
          characteristics: formValue.characteristics?.trim() || null,
          uses: formValue.uses?.trim() || null,
          description: formValue.description?.trim() || null,
          plantPriority: formValue.plantPriority || false,
          marketPlant: formValue.marketPlant || false,
          isActive: formValue.isActive !== false
        };
        
        this.plantService.updateVariety(this.varietyId, updateData).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Plant variety updated successfully');
            this.goBack();
          },
          error: (error) => {
            this.isSubmitting = false;
            console.error('Error updating variety:', error);
            this.toastService.error('Error', 'Failed to update plant variety');
          }
        });
      } else if (this.parentSpecies) {
        const createData: CreatePlantVarietyRequest = {
          speciesUuid: this.parentSpecies.uuid!,
          commonName: formValue.commonName.trim(),
          varietyName: formValue.varietyName?.trim() || undefined,
          scientificName: formValue.scientificName?.trim() || undefined,
          propagationMethod: formValue.propagationMethod || undefined,
          maturityDays: formValue.maturityDays ? Number(formValue.maturityDays) : undefined,
          averageYieldKg: formValue.averageYieldKg ? Number(formValue.averageYieldKg) : undefined,
          climate: formValue.climate?.trim() || undefined,
          soil: formValue.soil?.trim() || undefined,
          characteristics: formValue.characteristics?.trim() || undefined,
          uses: formValue.uses?.trim() || undefined,
          description: formValue.description?.trim() || undefined,
          plantPriority: formValue.plantPriority || false,
          marketPlant: formValue.marketPlant || false,
          isActive: formValue.isActive !== false
        };
        
        this.plantService.createVariety(createData).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.toastService.success('Success', 'Plant variety created successfully');
            this.goBack();
          },
          error: (error) => {
            this.isSubmitting = false;
            console.error('Error creating variety:', error);
            this.toastService.error('Error', 'Failed to create plant variety');
          }
        });
      }
    }
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.varietyForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  goBack() {
    if (this.parentSpecies) {
      this.router.navigate(['/plant-species/view', this.parentSpecies.uuid]);
    } else {
      this.router.navigate(['/plant-species/list']);
    }
  }

  // Permission check methods
  canCreateVariety(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canEditVariety(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }
}