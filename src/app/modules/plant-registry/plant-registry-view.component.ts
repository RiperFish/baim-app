import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { Validators } from '@angular/forms';
import { PlantApiService } from '../../services/plant.service';
import { PlantSpecies, PlantVariety, VarietyQuery, CreatePlantVarietyRequest } from '../../models/plant.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-plant-registry-view',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './plant-registry-view.component.html',
  styleUrls: ['./plant-registry-view.component.css']
})
export class PlantRegistryViewComponent implements OnInit, OnDestroy {
  species: PlantSpecies | null = null;
  varieties: PlantVariety[] = [];
  showImageUpload = false;
  showVarietyForm = false;
  imageUploadForm: FormGroup;
  varietyForm: FormGroup;
  isUploadingImage = false;
  isSubmittingVariety = false;
  selectedImageFile: File | null = null;
  imagePreviewUrl: string | null = null;
  speciesImageBlobUrl: string | null = null;
  
  // Propagation methods from API
  propagationMethods: { value: string; displayName: string; }[] = [];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private plantService: PlantApiService,
    private confirmationService: ConfirmationService,
    private toastService: ToastService,
    private authService: AuthService
  ) {
    this.imageUploadForm = this.fb.group({
      imageFile: [null]
    });
    this.varietyForm = this.createVarietyForm();
  }

  ngOnInit() {
    const uuid = this.route.snapshot.paramMap.get('uuid'); // Route param is 'id' but contains UUID
    
    if (uuid) {
      // Check view permission
      if (!this.canViewSpecies()) {
        this.toastService.error('Access Denied', 'You do not have permission to view plant species details');
        this.router.navigate(['/plant-species/list']);
        return;
      }
      this.loadSpecies(uuid);
    }
    this.loadPropagationMethods();
  }

  createVarietyForm(): FormGroup {
    return this.fb.group({
      commonName: ['', Validators.required],
      varietyName: [''],
      scientificName: [''],
      propagationMethod: [''],
      maturityDays: [''],
      averageYieldKg: [''],
      description: ['']
    });
  }

  loadPropagationMethods() {
    this.plantService.propagationMethods$.subscribe(methods => {
      this.propagationMethods = methods;
    });
  }

  private loadSpecies(uuid: string) {
    this.plantService.getSpeciesByUuid(uuid).subscribe({
      next: (species) => {
        this.species = species;
        this.loadSpeciesImage(species);
        this.loadVarieties(species.uuid!);
      },
      error: (error) => {
        console.error('Error loading species:', error);
        this.species = null;
        this.toastService.error('Error', 'Failed to load plant species details');
      }
    });
  }

  private loadVarieties(speciesUuid: string) {
    const query: VarietyQuery = {
      speciesUuid: speciesUuid,
      max: 50, // Load up to 50 varieties for display
      sort: 'varietyName',
      order: 'asc'
    };

    this.plantService.listVarieties(query).subscribe({
      next: (page) => {
        this.varieties = page.data;
      },
      error: (error) => {
        console.error('Error loading varieties:', error);
        this.varieties = [];
      }
    });
  }

  private loadSpeciesImage(species: PlantSpecies) {
    // Clean up previous blob URL to prevent memory leaks
    if (this.speciesImageBlobUrl) {
      URL.revokeObjectURL(this.speciesImageBlobUrl);
      this.speciesImageBlobUrl = null;
    }
    
    // Only load image if species has an image file and  haven't already loaded it
    if (species.uuid && species.imageFileName && !this.speciesImageBlobUrl) {
      this.plantService.getSpeciesImageBlob(species.uuid).subscribe({
        next: (blobUrl) => {
          this.speciesImageBlobUrl = blobUrl;
          // Force change detection
          setTimeout(() => {
          }, 100);
        },
        error: (error) => {
          console.error('PlantRegistryViewComponent: error loading image:', error);
          console.error('PlantRegistryViewComponent: error details:', error.status, error.statusText);

          this.speciesImageBlobUrl = null;
        }
      });
    } else {
      console.log('PlantRegistryViewComponent: no image to load');
      console.log('PlantRegistryViewComponent: species.uuid exists?', !!species.uuid);
      console.log('PlantRegistryViewComponent: species.imageFileName exists?', !!species.imageFileName);
    }
  }

  onVarietySubmit() {
    if (this.varietyForm.valid && this.species) {
      this.isSubmittingVariety = true;
      
      const request: CreatePlantVarietyRequest = {
        speciesUuid: this.species.uuid!,
        commonName: this.varietyForm.value.commonName,
        varietyName: this.varietyForm.value.varietyName || undefined,
        scientificName: this.varietyForm.value.scientificName || undefined,
        propagationMethod: this.varietyForm.value.propagationMethod || undefined,
        maturityDays: this.varietyForm.value.maturityDays || undefined,
        averageYieldKg: this.varietyForm.value.averageYieldKg || undefined,
        description: this.varietyForm.value.description || undefined,
        isActive: true
      };

      this.plantService.createVariety(request).subscribe({
        next: () => {
          this.isSubmittingVariety = false;
          this.toastService.success('Success', 'Plant variety created successfully');
          this.cancelVarietyForm();
          this.loadVarieties(this.species!.uuid!);
        },
        error: (error: any) => {
          this.isSubmittingVariety = false;
          console.error('Error creating variety:', error);
          this.toastService.error('Error', 'Failed to create plant variety');
        }
      });
    }
  }

  cancelVarietyForm() {
    this.showVarietyForm = false;
    this.varietyForm.reset();
  }

  isVarietyFieldInvalid(fieldName: string): boolean {
    const field = this.varietyForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  deleteSpecies() {
    if (this.species) {
      const name = this.species.commonName;
      this.confirmationService.confirmDelete(name).then(confirmed => {
        if (confirmed && this.species) {
          this.plantService.deleteSpecies(this.species.uuid!).subscribe({
            next: () => {
              this.toastService.success('Success', 'Plant species deleted successfully');
              this.router.navigate(['/plant-species/list']);
            },
            error: (error) => {
              console.error('Error deleting species:', error);
              this.toastService.error('Error', 'Failed to delete plant species');
            }
          });
        }
      });
    }
  }


  updateStatus() {
    if (this.species) {
      const newStatus = !this.species.isActive;
      const action = newStatus ? 'activate' : 'deactivate';
      this.confirmationService.confirmAction(
        'Update Status',
        `Are you sure you want to ${action} this plant species?`,
        'warning'
      ).then(confirmed => {
        if (confirmed && this.species) {
          this.plantService.updateSpecies(this.species.uuid!, { isActive: newStatus }).subscribe({
            next: (updated) => {
              this.species = updated;
              this.toastService.info('Status Updated', `Plant species ${action}d successfully`);
            },
            error: (error) => {
              console.error('Error updating status:', error);
              this.toastService.error('Error', 'Failed to update status');
            }
          });
        }
      });
    }
  }

  getDisplayImageUrl(): string {
    if (this.speciesImageBlobUrl) {
      return this.speciesImageBlobUrl;
    }
    
    return 'assets/no_image.svg';
  }

  onImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        this.toastService.error('Invalid File', 'Please select a valid image file');
        return;
      }

      // Validate file size (max 10MB to match backend)
      const maxFileSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxFileSize) {
        const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);
        this.toastService.error('File Too Large', `Maximum file size is 10MB. Your file is ${fileSizeMB}MB`);
        return;
      }

      this.selectedImageFile = file;
      
      // Create preview URL and check dimensions
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        this.imagePreviewUrl = result;
        
        // Check image dimensions to warn about very large images
        const img = new Image();
        img.onload = () => {
          const maxDimension = 8000;
          if (img.width > maxDimension || img.height > maxDimension) {
            // Use warning instead of error since backend will auto-resize
            console.warn(`Large image detected: ${img.width}x${img.height}. Backend will automatically resize.`);
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    }
  }

  uploadImage() {
    if (this.selectedImageFile && this.species) {
      this.isUploadingImage = true;
      
      this.plantService.uploadSpeciesImage(this.species.uuid!, this.selectedImageFile).subscribe({
        next: (updatedSpecies: PlantSpecies) => {
          this.isUploadingImage = false;
          this.toastService.success('Image Uploaded', 'Species image has been updated successfully');
          this.cancelImageUpload();
          // Update the species with the response data and reload to get fresh image URL
          this.species = updatedSpecies;
          // Load the new image
          this.loadSpeciesImage(this.species);
        },
        error: (error: any) => {
          this.isUploadingImage = false;
          console.error('Error uploading image:', error);
          console.error('Error status:', error.status);
          console.error('Error statusText:', error.statusText);
          console.error('Error message:', error.message);
          console.error('Error URL:', error.url);
          
          // Extract backend error details
          let errorMessage = 'An error occurred while uploading the image';
          let errorDetails = '';
          
          if (error.error) {
            // Backend returns: {error, details, correlationId}
            if (typeof error.error === 'object') {
              errorMessage = error.error.error || errorMessage;
              errorDetails = error.error.details || '';
              const correlationId = error.error.correlationId || '';
              
              if (correlationId) {
                console.error('Correlation ID:', correlationId);
                errorDetails += correlationId ? ` (ID: ${correlationId})` : '';
              }
            } else if (typeof error.error === 'string') {
              errorMessage = error.error;
            }
          } else if (error.message) {
            errorMessage = error.message;
          }
          
          // Show detailed error message
          if (errorDetails) {
            this.toastService.error(errorMessage, errorDetails);
          } else {
            this.toastService.error('Upload Error', errorMessage);
          }
        }
      });
    }
  }

  cancelImageUpload() {
    this.showImageUpload = false;
    this.selectedImageFile = null;
    this.imagePreviewUrl = null;
    this.imageUploadForm.reset();
  }

  onImageError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (!img.src.includes('no_image.svg')) {
      img.src = 'assets/no_image.svg';
    }
  }

  ngOnDestroy() {
    // Clean up blob URL to prevent memory leaks
    if (this.speciesImageBlobUrl) {
      URL.revokeObjectURL(this.speciesImageBlobUrl);
    }
  }

  getCategoryDisplayName(category: string): string {
    return this.plantService.getCategoryDisplayName(category);
  }

  getPropagationMethodDisplayName(method: string): string {
    return this.plantService.getPropagationMethodDisplayName(method);
  }

  getParentPlantName(parentId: string): string {
    // This method is no longer needed as species don't have parents in the new API
    return 'N/A';
  }

  // RBAC methods
  canViewSpecies(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_Plant');
  }

  canEditSpecies(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }

  canDeleteSpecies(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Plant');
  }

  canCreateVariety(): boolean {
    return this.authService.hasPermission('ROLE_CREATE_Plant');
  }

  canEditVariety(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Plant');
  }
}