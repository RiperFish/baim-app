import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription, switchMap, forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import {
  CommonModule,
  TitleCasePipe,
  DatePipe,
  DecimalPipe,
} from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  FormArray,
} from '@angular/forms';

import { Agroprocessor } from '../../models/agroprocessor.model';
import { AgroprocessorProduct, LinkProductRequest } from '../../models/product.model';
import { AgroprocessorService,   AgroprocessorMinimal, AgroprocessorSearchFilters } from '../../services/agroprocessor.service';
import { ToastService } from '../../services/toast.service';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';
import { ChangeDetectorRef } from '@angular/core';
import { environment } from '../../../environments/environment';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { ConfirmationService } from '../../services/confirmation.service';
import { AuthService } from '../../services/auth.service';


// Google Maps
declare const google: any;

type PickerProduct = { uuid: string; productName: string; productType?: string };

@Component({
  standalone: true,
  selector: 'app-agroprocessors-view',
  templateUrl: './agroprocessors-view.component.html',
  styleUrls: ['./agroprocessors-view.component.css'],
  imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule, TitleCasePipe, DatePipe, DecimalPipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AgroprocessorsViewComponent implements OnInit, OnDestroy {
  // ========= Data =========
  agroprocessor!: Agroprocessor;
  links: AgroprocessorProduct[] = [];
  loading = false;

  attachments: any[] = [];
  isUploading = false;
  isLoadingAttachments = false;

  selectedAttachment: any = null;
  showPreviewModal = false;
  error: string | null | undefined = null;

  // Attachment categorization
  selectedAttachmentType: string = 'SUPPORT_DOCUMENT';
  activeAttachmentTab: 'images' | 'documents' | 'certificates' = 'images';
  
  // Cache for attachment URLs to prevent re-evaluation
  private attachmentUrlCache = new Map<string, SafeResourceUrl | SafeUrl | null>();
  private attachmentBlobCache = new Map<string, string>(); // Store blob URLs
  private failedImageAttachments = new Set<string>();
  
  // Cached filtered attachments to prevent re-filtering on every change detection
  private _images: any[] = [];
  private _supportDocuments: any[] = [];
  private _certificates: any[] = [];

  // ========= Options for selects =========
  availableProducts: PickerProduct[] = [];
  productionUnits: any[] = [];
  productionTimeframes: any[] = [];
  units: any[] = [];
  packagingMaterials: any[] = [];
  rawMaterialSuppliers: string[] = [];
  shelfLifeUnits: string[] = ['days', 'weeks', 'months', 'years'];
  storageConditionOptions: string[] = [
    'Cool, dry place',
    'Refrigerated (2-8°C)',
    'Frozen (-18°C or below)',
    'Room temperature',
    'Controlled atmosphere',
    'Other'
  ];

  // ========= Link Product Form =========
  showLinkProductForm = false;
  linkProductForm: FormGroup;
  isSubmittingProduct = false;

  products: Product[] = [];
  filteredProducts: Product[] = [];
  productSearchTerm: string = '';
  showProductDropdown: boolean = false;
  editingLinkedProduct: any = null;
  uploading = false;


  // Image upload properties
  showImageUpload = false;
  imageUploadForm!: FormGroup;
  isUploadingImage = false;
  selectedImageFile: File | null = null;
  imagePreviewUrl: string | null = null;
  agroprocessorImageBlobUrl: string | null = null;


  get rawMaterialsFA(): FormArray {
    return this.linkProductForm.get('rawMaterials') as FormArray;
  }
  get targetMarketsFA(): FormArray {
    return this.linkProductForm.get('targetMarkets') as FormArray;
  }
  get rawMaterials(): string[] {
    return (this.rawMaterialsFA.value as string[]) || [];
  }
  get targetMarkets(): string[] {
    return (this.targetMarketsFA.value as string[]) || [];
  }

  // ========= Map state =========
  currentMapType: 'roadmap' | 'satellite' = 'roadmap';

  // preview (Location card)
  private previewMap?: any;
  private previewMarker?: any;
  private previewTries = 0;

  // picker overlay
  isPickingLocation = false;
  draftLatLng: { lat: number; lng: number } | null = null;
  private pickerMap?: any;
  private pickerMarker?: any;

  private sub?: Subscription;

  constructor(
      private route: ActivatedRoute,
      private router: Router,
      private fb: FormBuilder,
      private agSvc: AgroprocessorService,
      private toast: ToastService,
      private productService: ProductService,
      private cd: ChangeDetectorRef,
      private sanitizer: DomSanitizer,
      private confirmationService: ConfirmationService,
      private authService: AuthService


  ) {
    this.linkProductForm = this.fb.group({
      productUuid: ['', Validators.required],
      productName: [''],
      productionCapacity: [null, [Validators.required, Validators.min(0)]],
      productionUnit: ['', Validators.required],
      productionTimeframe: ['', Validators.required],
      pricePerUnit: [null],
      currency: ['BZD'],
      rawMaterials: this.fb.array([], Validators.required),
      targetMarkets: this.fb.array([], Validators.required),
      specification: this.fb.group({
        size: ['', Validators.required],
        unit: ['', Validators.required],
        packagingMaterial: ['', Validators.required],
        shelfLife: [null],
        shelfLifeUnit: ['months'],
        storageConditions: [''],
      }),
    });

    this.imageUploadForm = this.fb.group({
      imageFile: [null]
    });
  }

  // ============================================================
  // Lifecycle
  // ============================================================
  ngOnInit(): void {
    this.sub = this.route.paramMap
        .pipe(
            switchMap((pm) => {
              const uuid = pm.get('uuid');
              this.loading = true;
              this.error = undefined;
              if (!uuid) {
                this.loading = false;
                throw new Error('Missing agroprocessor id');
              }
              return this.agSvc.getByUuid(uuid);
            })
        )
        .subscribe({
          next: (ag: Agroprocessor) => {
            this.agroprocessor = ag;
            this.loading = false;
            this.loadLinks();
            // Load image if agroprocessor has an image
            if (ag.imageFileName) {
              this.loadAgroprocessorImage(ag);
            }
            // Kick the preview map once the view has painted
            this.previewTries = 0;
            this.safeInitPreviewMap();
          },
          error: () => {
            this.error = 'Failed to load agroprocessor';
            this.loading = false;
          },
        });

    this.loadProducts();
    this.loadProductionUnits();
    this.loadProductionTimeframes();
    const watcher = setInterval(() => {
      if (this.agroprocessor?.uuid) {
        this.loadAttachments();
        clearInterval(watcher);
      }
    }, 300);
    // Keep the map healthy on window resizes
    window.addEventListener('resize', this.onWindowResize);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    window.removeEventListener('resize', this.onWindowResize);
    // Clean up blob URL to prevent memory leaks
    if (this.agroprocessorImageBlobUrl) {
      URL.revokeObjectURL(this.agroprocessorImageBlobUrl);
    }
  }

  private loadProducts(): void {
    this.productService.getAll().subscribe({
      next: (data) => {
        // Handle both array and object responses
        let productsArray: Product[] = [];
        if (Array.isArray(data)) {
          productsArray = data;
        } else if (data && typeof data === 'object') {
          // Handle object responses (e.g., { items: [...], total: ... })
          productsArray = (data as any).items || (data as any).data || (data as any).content || [];
        }
        
        // Filter to only include active products
        productsArray = productsArray.filter(p => 
          p.status && p.status.toLowerCase() === 'active'
        );
        
        // Sort products alphabetically by product name
        this.products = productsArray.sort((a, b) => {
          const nameA = (a.productName || '').toLowerCase();
          const nameB = (b.productName || '').toLowerCase();
          return nameA.localeCompare(nameB);
        });
        
        this.filteredProducts = this.products;
      },
      error: (err) => {
        console.error('Failed to load products:', err);
        this.products = [];
        this.filteredProducts = [];
      }
    });
  }

  onProductSearchChange(searchTerm: string): void {
    this.productSearchTerm = searchTerm || '';
    if (!this.productSearchTerm.trim()) {
      this.filteredProducts = this.products;
    } else {
      const term = this.productSearchTerm.toLowerCase().trim();
      this.filteredProducts = this.products.filter(p => 
        (p.productName || '').toLowerCase().includes(term) ||
        (p.productType || '').toLowerCase().includes(term) ||
        (p.category || '').toLowerCase().includes(term)
      ).sort((a, b) => {
        // Keep filtered results sorted alphabetically
        const nameA = (a.productName || '').toLowerCase();
        const nameB = (b.productName || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
    }
    this.showProductDropdown = true;
  }

  selectProduct(product: Product): void {
    this.linkProductForm.patchValue({ productUuid: product.uuid });
    this.productSearchTerm = product.productName || '';
    this.showProductDropdown = false;
    this.cd.markForCheck();
  }

  onProductInputFocus(): void {
    this.showProductDropdown = true;
    if (!this.productSearchTerm) {
      this.filteredProducts = this.products;
    }
  }

  onProductInputBlur(): void {
    // Delay to allow click events on dropdown items to fire first
    setTimeout(() => {
      this.showProductDropdown = false;
      this.cd.markForCheck();
    }, 200);
  }

  private onWindowResize = () => {
    try {
      if (this.previewMap) {
        google.maps.event.trigger(this.previewMap, 'resize');
      }
    } catch {}
  };

  // ============================================================
  // Coordinate helpers (support gpsCoordinates or legacy gps)
  // ============================================================
  get lat(): number | null {
    const a: any = this.agroprocessor;
    const v = a?.gpsCoordinates?.latitude ?? a?.gps?.lat;
    return typeof v === 'number' ? v : null;
  }
  get lng(): number | null {
    const a: any = this.agroprocessor;
    const v = a?.gpsCoordinates?.longitude ?? a?.gps?.lng;
    return typeof v === 'number' ? v : null;
  }
  hasCoords(): boolean {
    return this.lat !== null && this.lng !== null;
  }

  // ============================================================
  // Linked products
  // ============================================================
  get linkedProducts(): AgroprocessorProduct[] {
    return this.links || [];
  }

  get linkedProductsCount(): number {
    return (this.links || []).length;
  }

  trackByLinkedProductUuid(index: number, item: AgroprocessorProduct): string {
    return item.uuid || index.toString();
  }

  // Derived from linked products
  get productCategories(): string[] {
    if (!this.links || this.links.length === 0) return [];
    const categories = new Set<string>();
    this.links.forEach(link => {
      if (link.product?.category) {
        // Handle both string and object formats
        const category = typeof link.product.category === 'string' 
          ? link.product.category 
          : (link.product.category as any)?.label || (link.product.category as any)?.name || '';
        if (category && category.trim()) {
          categories.add(category.trim().toLowerCase().replace(/_/g, ' ').replace(/^\S/, (c: string) => c.toUpperCase()));
        }
      }
    });
    console.log("Categories : " + Array.from(categories).sort());
    
    return Array.from(categories).sort();
  }

  get rawMaterialsCommodities(): string[] {
    if (!this.links || this.links.length === 0) return [];
    const commodities = new Set<string>();
    this.links.forEach(link => {
      // Check rawMaterials array
      if (link.rawMaterials && Array.isArray(link.rawMaterials)) {
        link.rawMaterials.forEach(rm => {
          if (rm && typeof rm === 'string' && rm.trim()) {
            commodities.add(rm.trim());
          }
        });
      }
      // Also check if there's a rawMaterialsCommodities field on the link itself
      if ((link as any).rawMaterialsCommodities && Array.isArray((link as any).rawMaterialsCommodities)) {
        ((link as any).rawMaterialsCommodities).forEach((rm: any) => {
          if (rm && typeof rm === 'string' && rm.trim()) {
            commodities.add(rm.trim());
          }
        });
      }
    });
    return Array.from(commodities).sort();
  }

  // Processing Capacity section collapse/expand
  capacitySectionExpanded: boolean = false;

  toggleCapacitySection(): void {
    this.capacitySectionExpanded = !this.capacitySectionExpanded;
  }

  get totalCapacitySummary(): string {
    const products = this.getCapacityByProduct();
    if (products.length === 0) return 'No capacity data';
    if (products.length === 1) return '1 product';
    return `${products.length} products`;
  }

  private toStrArray(input: any): string[] {
    if (Array.isArray(input)) {
      const out: string[] = [];
      for (const x of input) {
        if (x == null) continue;
        if (typeof x === 'string') { const s = x.trim(); if (s) out.push(s); continue; }
        if (typeof x === 'number' || typeof x === 'boolean') { out.push(String(x)); continue; }
        const cand = (x.name ?? x.label ?? x.title ?? x.value ?? '').toString().trim();
        if (cand) out.push(cand);
      }
      return out;
    }
    if (typeof input === 'string') {
      return input.split(',').map(s => s.trim()).filter(Boolean);
    }
    return [];
  }

  loadLinks(): void {
    if (!this.agroprocessor?.uuid) { this.links = []; return; }
    this.agSvc.getProducts(this.agroprocessor.uuid).subscribe({
      next: (rows: any[]) => {
        const links = (rows || []).map((r: any) => ({
          ...r,
          rawMaterials: this.toStrArray(r.rawMaterials),
          targetMarkets: this.toStrArray(r.targetMarkets),
          rawMaterialSuppliers: this.toStrArray(r.rawMaterialSuppliers),
        })) as AgroprocessorProduct[];

        // Check if any products need enrichment (missing productCode or hsCode)
        const productsToEnrich = links.filter(link => 
          link.product?.uuid && 
          (!link.product.productCode || !link.product.hsCode)
        );

        if (productsToEnrich.length === 0) {
          // All products have complete data
          this.links = [...links]; // Create new array reference to trigger change detection
          this.cd.markForCheck(); // Mark for change detection
          this.cd.detectChanges(); // Force immediate change detection
          return;
        }

        // Fetch full product details for products missing data
        const enrichmentRequests = productsToEnrich.map(link => {
          const productUuid = link.product!.uuid;
          return this.productService.getProductById(productUuid).pipe(
            map(fullProduct => ({ link, fullProduct })),
            catchError(err => {
              console.warn(`Failed to fetch full product details for ${productUuid}:`, err);
              return of({ link, fullProduct: null });
            })
          );
        });

        forkJoin(enrichmentRequests).subscribe({
          next: (enrichments) => {
            // Update links with enriched product data
            enrichments.forEach(({ link, fullProduct }) => {
              if (fullProduct && link.product) {
                link.product = {
                  ...link.product,
                  productCode: link.product.productCode || fullProduct.productCode || '',
                  hsCode: link.product.hsCode || fullProduct.hsCode || '',
                };
              }
            });
            this.links = [...links]; // Create new array reference to trigger change detection
            this.cd.markForCheck(); // Mark for change detection
            this.cd.detectChanges(); // Force immediate change detection
          },
          error: (err) => {
            console.error('Error enriching product data:', err);
            // Still set links even if enrichment fails
            this.links = [...links]; // Create new array reference to trigger change detection
            this.cd.markForCheck(); // Mark for change detection
            this.cd.detectChanges(); // Force immediate change detection
          }
        });
      },
      error: () => (this.error = 'Failed to load products'),
    });
  }

  unlinkProduct(linkUuid: string): void {
    if (!linkUuid || !this.agroprocessor?.uuid) return;
    this.agSvc.unlink(linkUuid)
        .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
        .subscribe({
          next: (ag: Agroprocessor) => {
            this.agroprocessor = ag;
            this.loadLinks();
          },
          error: () => (this.error = 'Failed to unlink product'),
        });
  }

  // Get capacity grouped by product
  getCapacityByProduct(): Array<{productName: string, totalCapacity: number, unit: string, timeframe: string, items: any[]}> {
    if (!this.links || this.links.length === 0) return [];
    
    const grouped = new Map<string, {productName: string, totalCapacity: number, unit: string, timeframe: string, items: any[]}>();
    
    this.links.forEach((link: any) => {
      const productName = link.productName || link.product?.productName || 'Unnamed Product';
      const capacity = Number(link.productionCapacity) || 0;
      const unit = link.productionUnit || '';
      const timeframe = link.productionTimeframe || '';
      
      if (grouped.has(productName)) {
        const existing = grouped.get(productName)!;
        existing.totalCapacity += capacity;
        existing.items.push(link);
      } else {
        grouped.set(productName, {
          productName,
          totalCapacity: capacity,
          unit,
          timeframe,
          items: [link]
        });
      }
    });
    
    return Array.from(grouped.values());
  }

  getTotalProcessingCapacity(): number {
    return (this.links || []).reduce(
        (sum, l) => sum + (Number((l as any).productionCapacity) || 0),
        0
    );
  }

  // ============================================================
  // Link product form
  // ============================================================
  isFieldInvalid(ctrlName: string): boolean {
    const c = this.linkProductForm.get(ctrlName);
    return !!c && c.invalid && (c.touched || c.dirty);
  }
  isSpecificationFieldInvalid(ctrlName: string): boolean {
    const g = this.linkProductForm.get('specification') as FormGroup;
    const c = g?.get(ctrlName);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  // Mark all form groups as touched for validation
  private markProductFormGroupTouched(group: FormGroup): void {
    Object.values(group.controls).forEach(control => {
      if (control instanceof FormGroup) {
        this.markProductFormGroupTouched(control);
      } else if (control instanceof FormArray) {
        control.controls.forEach(arrayControl => {
          if (arrayControl instanceof FormGroup) {
            this.markProductFormGroupTouched(arrayControl);
          } else {
            arrayControl.markAsTouched();
            arrayControl.markAsDirty();
          }
        });
      } else {
        control.markAsTouched();
        control.markAsDirty();
      }
    });
  }

  // Collect invalid field names for user feedback
  private collectInvalidProductFields(group: FormGroup, fields: string[]): void {
    Object.keys(group.controls).forEach(key => {
      const control = group.get(key);
      if (control instanceof FormGroup) {
        this.collectInvalidProductFields(control, fields);
      } else if (control instanceof FormArray) {
        // Check if FormArray is required and empty
        if (control.hasError('required') || (control.invalid && control.length === 0)) {
          const label = this.getProductFieldLabel(key);
          if (label && !fields.includes(label)) {
            fields.push(label);
          }
        }
        // Check individual array controls
        control.controls.forEach((arrayControl, index) => {
          if (arrayControl.invalid) {
            const label = this.getProductFieldLabel(key);
            if (label && !fields.includes(`${label} (entry ${index + 1})`)) {
              fields.push(`${label} (entry ${index + 1})`);
            }
          }
        });
      } else if (control && control.invalid) {
        // Check for required errors
        if (control.hasError('required')) {
          const label = this.getProductFieldLabel(key);
          if (label && !fields.includes(label)) {
            fields.push(label);
          }
        }
        // Check for min errors (e.g., productionCapacity must be > 0)
        if (control.hasError('min')) {
          const label = this.getProductFieldLabel(key);
          if (label && !fields.includes(`${label} (must be greater than 0)`)) {
            fields.push(`${label} (must be greater than 0)`);
          }
        }
      }
    });
  }

  // Convert field names to user-friendly labels
  private getProductFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      'productUuid': 'Product',
      'productionCapacity': 'Production Capacity',
      'productionUnit': 'Production Unit',
      'productionTimeframe': 'Production Timeframe',
      'rawMaterials': 'Raw Materials',
      'targetMarkets': 'Target Markets',
      'size': 'Size',
      'unit': 'Unit',
      'packagingMaterial': 'Packaging Material',
    };
    return labels[fieldName] || fieldName;
  }


  addRawMaterial(value: string): void {
    const v = (value || '').trim();
    if (!v) return;
    this.rawMaterialsFA.push(this.fb.control(v));
  }
  removeRawMaterial(index: number): void {
    if (index >= 0 && index < this.rawMaterialsFA.length) this.rawMaterialsFA.removeAt(index);
  }
  addTargetMarket(value: string): void {
    const v = (value || '').trim();
    if (!v) return;
    this.targetMarketsFA.push(this.fb.control(v));
  }
  removeTargetMarket(index: number): void {
    if (index >= 0 && index < this.targetMarketsFA.length) this.targetMarketsFA.removeAt(index);
  }

  cancelLinkProductForm(): void {
    this.showLinkProductForm = false;
    this.editingLinkedProduct = null;
    this.productSearchTerm = '';
    this.showProductDropdown = false;
    this.filteredProducts = this.products;
    this.rawMaterialSuppliers = []; // Reset suppliers array
    this.linkProductForm.reset({
      productUuid: '',
      productionCapacity: null,
      productionUnit: '',
      productionTimeframe: '',
      pricePerUnit: null,
      currency: 'BZD',
      rawMaterials: [],
      targetMarkets: [],
      specification: {
        size: '',
        unit: '',
        packagingMaterial: '',
        shelfLife: null,
        shelfLifeUnit: 'months',
        storageConditions: '',
      },
    });
    // Clear FormArrays
    while (this.rawMaterialsFA.length) this.rawMaterialsFA.removeAt(0);
    while (this.targetMarketsFA.length) this.targetMarketsFA.removeAt(0);
  }

  onLinkProductSubmit(): void {
    if (!this.agroprocessor?.uuid) return;
    
    // Mark all fields as touched to show validation errors
    this.linkProductForm.markAllAsTouched();
    this.markProductFormGroupTouched(this.linkProductForm);
    
    // Force change detection to update UI
    this.cd.detectChanges();
    setTimeout(() => {
      this.cd.detectChanges();
    }, 100);

    // Check if form is invalid
    if (this.linkProductForm.invalid) {
      // Collect all invalid fields
      const invalidFields: string[] = [];
      this.collectInvalidProductFields(this.linkProductForm, invalidFields);
      
      // Additional validation checks
      // Check productionCapacity is positive
      const productionCapacity = this.linkProductForm.get('productionCapacity')?.value;
      if (!productionCapacity || productionCapacity <= 0) {
        if (!invalidFields.includes('Production Capacity (must be greater than 0)')) {
          invalidFields.push('Production Capacity (must be greater than 0)');
        }
      }
      
      // Check rawMaterials FormArray has at least one entry
      if (this.rawMaterialsFA.length === 0) {
        if (!invalidFields.includes('Raw Materials')) {
          invalidFields.push('Raw Materials');
        }
      }
      
      // Check targetMarkets FormArray has at least one entry
      if (this.targetMarketsFA.length === 0) {
        if (!invalidFields.includes('Target Markets')) {
          invalidFields.push('Target Markets');
        }
      }

      // Show detailed error message
      if (invalidFields.length > 0) {
        const errorMessage = `Please fill in the following required fields:\n• ${invalidFields.join('\n• ')}`;
        this.toast.warning('Validation Error', errorMessage);
      } else {
        this.toast.warning('Validation Error', 'Please fill in all required fields');
      }
      
      /*console.log('Form validation failed:', {
        invalid: this.linkProductForm.invalid,
        errors: this.linkProductForm.errors,
        invalidFields: invalidFields,
        formValue: this.linkProductForm.value
      });*/
      
      return;
    }

    const val: any = this.linkProductForm.value;
    const isEdit = !!this.editingLinkedProduct;

    // Extract arrays from FormArrays - get actual values
    // Read directly from FormArray controls to ensure to get all values
    const rawMaterials: string[] = [];
    for (let i = 0; i < this.rawMaterialsFA.length; i++) {
      const control = this.rawMaterialsFA.at(i);
      const value = control?.value;
      if (value && String(value).trim()) {
        rawMaterials.push(String(value).trim());
      }
    }
    
    const targetMarkets: string[] = [];
    for (let i = 0; i < this.targetMarketsFA.length; i++) {
      const control = this.targetMarketsFA.at(i);
      const value = control?.value;
      if (value && String(value).trim()) {
        targetMarkets.push(String(value).trim());
      }
    }
    
    const rawMaterialSuppliers = Array.isArray(this.rawMaterialSuppliers)
      ? this.rawMaterialSuppliers
          .filter((s: any) => s !== null && s !== undefined && String(s).trim())
          .map((s: any) => String(s).trim())
      : [];

   /* console.log('Submitting form with arrays:', {
      rawMaterials,
      targetMarkets,
      rawMaterialSuppliers,
      rawMaterialsFAValue: this.rawMaterialsFA.value,
      targetMarketsFAValue: this.targetMarketsFA.value,
      rawMaterialsFALength: this.rawMaterialsFA.length,
      targetMarketsFALength: this.targetMarketsFA.length,
      rawMaterialSuppliersLength: this.rawMaterialSuppliers.length
    });*/

    // Build local request object with all values
    const req: LinkProductRequest = {
      agroprocessorUuid: this.agroprocessor.uuid!,
      productUuid: String(val.productUuid),
      productName: val.productName ?? undefined, // new field
      productionCapacity: val.productionCapacity ?? undefined,
      productionUnit: val.productionUnit ?? undefined,
      productionTimeframe: val.productionTimeframe ?? undefined,
      pricePerUnit: val.pricePerUnit ?? undefined,
      currency: val.currency ?? undefined,
      qualityStandards: Array.isArray(val.qualityStandards)
          ? val.qualityStandards
          : val.qualityStandards
              ? [val.qualityStandards]
              : [],
      // use extracted arrays
      rawMaterials: rawMaterials,
      targetMarkets: targetMarkets,
      rawMaterialSuppliers: rawMaterialSuppliers,
      productSpecification: {
        size: val.specification?.size ?? undefined,
        unit: val.specification?.unit ?? undefined,
        packagingMaterial: val.specification?.packagingMaterial ?? undefined,
        shelfLife: val.specification?.shelfLife ?? undefined,
        shelfLifeUnit: val.specification?.shelfLifeUnit ?? undefined,
        storageConditions: val.specification?.storageConditions ?? undefined,
      },
    };

    // Normalize data for backend DTO
    const payload: Partial<any> = {
      agroprocessorUuid: req.agroprocessorUuid,
      productUuid: req.productUuid,
      productName: req.productName, // send to backend
      productionCapacity: req.productionCapacity,
      productionUnit: req.productionUnit,
      productionTimeframe: req.productionTimeframe,
      pricePerUnit: req.pricePerUnit,
      currency: req.currency,
      // Send arrays as arrays (always send arrays, even if empty)
      qualityStandards: Array.isArray(req.qualityStandards) && req.qualityStandards.length > 0
          ? req.qualityStandards
          : req.qualityStandards
              ? [req.qualityStandards]
              : [],
      // Always send arrays, even if empty - backend needs to receive them
      rawMaterials: rawMaterials,
      targetMarkets: targetMarkets,
      rawMaterialSuppliers: rawMaterialSuppliers,
      // Flatten specification
      productSpecification: {
        size: req.productSpecification.size ?? '',
        unit: req.productSpecification.unit ?? '',
        packagingMaterial: req.productSpecification.packagingMaterial ?? '',
        shelfLife: req.productSpecification.shelfLife ?? undefined,
        shelfLifeUnit: req.productSpecification.shelfLifeUnit ?? undefined,
        storageConditions: req.productSpecification.storageConditions ?? '',
      },
    };

    this.isSubmittingProduct = true;

    // Send to backend
    const request$ = isEdit
        ? this.agSvc.updateLinkedProduct(this.editingLinkedProduct.uuid, payload)
        : this.agSvc.linkProduct(this.agroprocessor.uuid!, payload);

    request$.subscribe({
      next: (response: any) => {
        this.isSubmittingProduct = false;
        this.toast.success(
            'Product linked',
            'Successfully linked to agroprocessor'
        );

        // Reset UI + arrays
        this.cancelLinkProductForm();
        this.rawMaterialSuppliers = [];

        // Reload linked products from backend to get the complete data structure
        // This ensures all nested objects (like product) are properly populated
        // Use a longer delay to ensure backend has fully processed the new product
        setTimeout(() => {
          this.loadLinks();
        }, 800);
      },
      error: (err) => {
        console.error('Failed to link product', err);
        this.isSubmittingProduct = false;
        this.toast.error('Linking failed', 'Unable to link product');
        this.error = 'Failed to link product';
      },
    });
  }


  // ============================================================
  // Map preview & picker
  // ============================================================
  private safeInitPreviewMap(): void {
    // retry until the element exists and has a size (max ~2s)
    if (this.previewTries++ > 40) return;
    const el = document.getElementById('previewMap');
    if (!el) {
      setTimeout(() => this.safeInitPreviewMap(), 50);
      return;
    }
    // need a real size for Google to render tiles
    if (el.clientWidth < 30 || el.clientHeight < 30) {
      setTimeout(() => this.safeInitPreviewMap(), 50);
      return;
    }
    if (!google?.maps) return; // maps script not ready
    this.initPreviewMap(el);
  }

  private initPreviewMap(el: HTMLElement): void {
    const center = this.hasCoords()
        ? { lat: this.lat as number, lng: this.lng as number }
        : { lat: 17.252, lng: -88.767 };

    this.previewMap = new google.maps.Map(el, {
      center,
      zoom: this.hasCoords() ? 13 : 7,
      mapTypeId: this.currentMapType,
      disableDefaultUI: true,
    });

    this.previewMarker = new google.maps.Marker({
      map: this.previewMap,
      position: center,
    });

    // force paint
    try { google.maps.event.trigger(this.previewMap, 'resize'); } catch {}
  }

  toggleMapType(): void {
    this.currentMapType = this.currentMapType === 'roadmap' ? 'satellite' : 'roadmap';
    try {
      if (this.previewMap) this.previewMap.setMapTypeId(this.currentMapType);
      if (this.pickerMap) this.pickerMap.setMapTypeId(this.currentMapType);
    } catch { /* ignore */ }
  }

  openLocationPicker(): void {
    this.isPickingLocation = true;
    setTimeout(() => this.initPickerMap(), 0);
  }
  cancelLocationPicker(): void {
    this.isPickingLocation = false;
    this.draftLatLng = null;
  }

  private initPickerMap(): void {
    const el = document.getElementById('mapPicker');
    if (!el || !google?.maps) return;

    const start = this.hasCoords()
        ? { lat: this.lat as number, lng: this.lng as number }
        : { lat: 17.252, lng: -88.767 };

    this.pickerMap = new google.maps.Map(el, {
      center: start,
      zoom: 12,
      mapTypeId: this.currentMapType,
    });

    this.pickerMarker = new google.maps.Marker({
      map: this.pickerMap,
      position: start,
      draggable: true,
    });

    this.draftLatLng = { ...start };

    this.pickerMap.addListener('click', (e: any) => {
      const pos = { lat: e.latLng.lat(), lng: e.latLng.lng() };
      this.setPickerMarker(pos);
    });

    this.pickerMarker.addListener('dragend', () => {
      const p = this.pickerMarker.getPosition();
      this.setPickerMarker({ lat: p.lat(), lng: p.lng() });
    });

    const input = document.getElementById('placeSearch') as HTMLInputElement | null;
    if (input && google.maps.places) {
      const ac = new google.maps.places.Autocomplete(input, { fields: ['geometry', 'formatted_address'] });
      ac.addListener('place_changed', () => {
        const place = ac.getPlace();
        const loc = place?.geometry?.location;
        if (loc) {
          const pos = { lat: loc.lat(), lng: loc.lng() };
          this.setPickerMarker(pos);
          this.pickerMap.setCenter(pos);
          this.pickerMap.setZoom(14);
          (input as any).dataset['resolvedAddress'] = place.formatted_address || '';
        }
      });
    }
  }

  private setPickerMarker(pos: { lat: number; lng: number }) {
    this.draftLatLng = pos;
    if (this.pickerMarker) this.pickerMarker.setPosition(pos);
  }

  useCurrentLocation(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((g) => {
      const pos = { lat: g.coords.latitude, lng: g.coords.longitude };
      if (this.pickerMap) {
        this.pickerMap.setCenter(pos);
        this.pickerMap.setZoom(14);
      }
      if (this.pickerMarker) this.pickerMarker.setPosition(pos);
      this.draftLatLng = pos;
    });
  }
  saveLocationFromPicker(): void {
    if (!this.agroprocessor?.uuid || !this.draftLatLng) return;

    const { lat, lng } = this.draftLatLng;
    const addr = (document.getElementById('placeSearch') as HTMLInputElement | null)
        ?.dataset?.['resolvedAddress'];

    const payload: any = {
      gpsCoordinates: {
        latitude: lat,
        longitude: lng,
      },
    };
    if (addr) payload.address = addr;

    this.agSvc.updateLocation(this.agroprocessor.uuid, payload).subscribe({
      next: () => {
        const anyAg: any = this.agroprocessor;

        if (anyAg.gpsCoordinates) {
          anyAg.gpsCoordinates.latitude = lat;
          anyAg.gpsCoordinates.longitude = lng;
        } else {
          anyAg.gps = { lat, lng };
        }

        if (addr) anyAg.address = addr;

        this.isPickingLocation = false;
        this.toast.success('Location Updated', 'Map location saved');

        this.previewTries = 0;
        setTimeout(() => this.safeInitPreviewMap(), 100);
      },
      error: () => {
        this.error = 'Failed to update location';
        this.toast.error('Location Update Failed', 'Unable to update location');
      },
    });
  }



  // ============================================================
  // Approval / actions
  // ============================================================
  canApprove(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Agroprocessor') || 
           this.authService.hasRole('unit_manager');
  }

  canEditAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_Agroprocessor');
  }

  canDeleteAgroprocessor(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_Agroprocessor') || 
           this.authService.hasPermission('ROLE_EDIT_Agroprocessor');
  }

  canResubmit(): boolean {
    // User can resubmit if they can edit and the status is rejected or revision requested
    return this.canEditAgroprocessor() && 
           (this.agroprocessor?.approvalStatus === 'rejected' || 
            this.agroprocessor?.approvalStatus === 'revision_requested');
  }

  approveAgroprocessor(): void {
    if (!this.agroprocessor?.uuid) return;
    
    // Debug: Log current permissions
  /*  console.log('Current user permissions:', {
      hasEditPermission: this.authService.hasPermission('ROLE_EDIT_Agroprocessor'),
      hasUnitManagerRole: this.authService.hasRole('unit_manager'),
      canApprove: this.canApprove(),
      currentUser: this.authService.currentUser
    });*/
    
    this.confirmationService.promptForInput(
      'Approve Agroprocessor',
      'Please provide approval comments for this agroprocessor.',
      'Approval Comments',
      'Enter your approval comments...'
    ).then((comments) => {
      if (comments) {
        this.agSvc.approveAgroprocessor(this.agroprocessor.uuid, comments)
            .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
            .subscribe({
              next: (ag) => {
                this.agroprocessor = ag;
                this.cd.markForCheck();
                this.toast.success('Approved', 'Agroprocessor has been approved successfully.');
                this.error = null;
              },
              error: (err) => {
                console.error('Failed to approve agroprocessor:', err);
                console.error('Error details:', {
                  status: err?.status,
                  statusText: err?.statusText,
                  error: err?.error,
                  url: err?.url,
                  message: err?.message
                });
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                const errorDetails = err?.error?.details || '';
                this.toast.error('Approval Failed', `Failed to approve agroprocessor: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                this.error = 'Failed to approve';
              }
            });
      }
    });
  }

  requestRevision(): void {
    if (!this.agroprocessor?.uuid) return;
    
    this.confirmationService.promptForInput(
      'Request Revision',
      'Please specify what revisions are needed for this agroprocessor.',
      'Revision Requirements',
      'Enter revision requirements...'
    ).then((comments) => {
      if (comments) {
        this.agSvc.requestRevision(this.agroprocessor.uuid, comments)
            .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
            .subscribe({
              next: (ag) => {
                this.agroprocessor = ag;
                this.cd.markForCheck();
                this.toast.info('Revision Requested', 'Revision has been requested. The owner will be notified.');
                this.error = null;
              },
              error: (err) => {
                console.error('Failed to request revision:', err);
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                const errorDetails = err?.error?.details || '';
                this.toast.error('Request Failed', `Failed to request revision: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                this.error = 'Failed to request revision';
              }
            });
      }
    });
  }

  rejectAgroprocessor(): void {
    if (!this.agroprocessor?.uuid) return;
    
    this.confirmationService.promptForInput(
      'Reject Agroprocessor',
      'Please provide a reason for rejecting this agroprocessor registration.',
      'Rejection Reason',
      'Enter the reason for rejection...'
    ).then((comments) => {
      if (comments) {
        this.agSvc.rejectAgroprocessor(this.agroprocessor.uuid, comments)
            .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
            .subscribe({
              next: (ag) => {
                this.agroprocessor = ag;
                this.cd.markForCheck();
                this.toast.warning('Rejected', 'Agroprocessor registration has been rejected.');
                this.error = null;
              },
              error: (err) => {
                console.error('Failed to reject agroprocessor:', err);
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                const errorDetails = err?.error?.details || '';
                this.toast.error('Rejection Failed', `Failed to reject agroprocessor: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                this.error = 'Failed to reject';
              }
            });
      }
    });
  }

  resubmitForApproval(): void {
    if (!this.agroprocessor?.uuid) return;
    
    this.confirmationService.confirm({
      title: 'Resubmit for Approval',
      message: 'Are you sure you want to resubmit this agroprocessor for approval?',
      confirmText: 'Resubmit',
      cancelText: 'Cancel',
      type: 'info'
    }).then(() => {
      // Use updateStatus to change approvalStatus back to 'pending'
      this.agSvc.updateStatus(this.agroprocessor.uuid, 'pending')
          .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
          .subscribe({
            next: (ag) => {
              this.agroprocessor = ag;
              this.toast.success('Resubmitted', 'Agroprocessor has been resubmitted for approval.');
              this.error = null;
            },
            error: (err) => {
              console.error('Failed to resubmit agroprocessor:', err);
              this.toast.error('Resubmission Failed', 'Failed to resubmit agroprocessor. Please try again.');
              this.error = 'Failed to resubmit';
            }
          });
    });
  }

  generateCertificate(): void {
    if (!this.agroprocessor?.uuid) return;
    this.agSvc.generateCertificate(this.agroprocessor.uuid).subscribe({
      next: () => {},
      error: () => (this.error = 'Failed to generate certificate'),
    });
  }

  updateStatus(): void {
    if (!this.agroprocessor?.uuid) return;
    const newStatus = (this.agroprocessor as any).status === 'active' ? 'inactive' : 'active';
    this.agSvc.updateStatus(this.agroprocessor.uuid, newStatus)
        .pipe(switchMap(() => this.agSvc.getByUuid(this.agroprocessor.uuid)))
        .subscribe({
          next: (ag) => (this.agroprocessor = ag),
          error: () => (this.error = 'Failed to update status'),
        });
  }

  deleteAgroprocessor(): void {
    if (!this.agroprocessor?.uuid) return;
    this.agSvc.delete(this.agroprocessor.uuid).subscribe({
      next: () => this.router.navigate(['/agroprocessors/list']),
      error: () => (this.error = 'Failed to delete agroprocessor'),
    });
  }

  public formatList(value: unknown, empty: string = '—'): string {
    const arr = this.toStrArray(value as any); // normalizes strings | arrays | mixed
    return arr.length ? arr.join(', ') : empty;
  }

  public environment = environment;

//   For attachments
  loadAttachments(): void {
    if (!this.agroprocessor?.uuid) {
      console.warn('No agroprocessor UUID found, skipping attachment load.');
      return;
    }

    // Prevent multiple simultaneous loads
    if (this.isLoadingAttachments) {
      return;
    }

    this.isLoadingAttachments = true;

    this.agSvc.getAttachments(this.agroprocessor.uuid).subscribe({
      next: (res: any[]) => {
        // Default attachments without type to SUPPORT_DOCUMENT for backward compatibility
        this.attachments = (res || []).map(att => ({
          ...att,
          attachmentType: att.attachmentType || att.type || 'SUPPORT_DOCUMENT'
        }));
        
        // Add agroprocessor image as an IMAGE attachment if it exists
        if (this.agroprocessor?.imageFileName || this.agroprocessor?.imageUrl) {
          const imageAttachment = {
            uuid: this.agroprocessor.uuid + '_image',
            fileName: this.agroprocessor.imageFileName || 'agroprocessor-image',
            fileType: this.agroprocessor.imageFileType || 'image/jpeg',
            attachmentType: 'IMAGE',
            url: this.agroprocessor.imageUrl,
            isAgroprocessorImage: true // Flag to identify the main image
          };
          // Only add if not already in attachments
          if (!this.attachments.find(a => a.isAgroprocessorImage)) {
            this.attachments.unshift(imageAttachment);
          }
        }
        
        // Update cached filtered lists
        this.updateFilteredAttachments();
        // Clear URL cache when loading new attachments to allow fresh attempts
        this.attachmentUrlCache.clear();
        // Keep failed attachments set to prevent retrying known failures
        this.isLoadingAttachments = false;
      },
      error: (err) => {
        console.error('Attachment load failed:', err);
        this.isLoadingAttachments = false;
      },
    });
  }

  private updateFilteredAttachments(): void {
    this._images = this.attachments.filter(att => {
      const attType = att.attachmentType || att.type || 'SUPPORT_DOCUMENT';
      return attType === 'IMAGE';
    });
    this._supportDocuments = this.attachments.filter(att => {
      const attType = att.attachmentType || att.type || 'SUPPORT_DOCUMENT';
      return attType === 'SUPPORT_DOCUMENT';
    });
    this._certificates = this.attachments.filter(att => {
      const attType = att.attachmentType || att.type || 'SUPPORT_DOCUMENT';
      return attType === 'CERTIFICATE';
    });
  }

  getAttachmentsByType(type: string): any[] {
    // Return cached lists to prevent re-filtering on every change detection
    if (type === 'IMAGE') {
      return this._images;
    }
    if (type === 'SUPPORT_DOCUMENT') {
      return this._supportDocuments;
    }
    if (type === 'CERTIFICATE') {
      return this._certificates;
    }
    // Fallback for any other types
    return this.attachments.filter(att => {
      const attType = att.attachmentType || att.type || 'SUPPORT_DOCUMENT';
      return attType === type;
    });
  }

  trackByAttachmentUuid(index: number, att: any): string {
    return att?.uuid || index.toString();
  }

  setActiveAttachmentTab(tab: 'images' | 'documents' | 'certificates'): void {
    this.activeAttachmentTab = tab;
  }




  onAttachmentSelected(event: any): void {
    const file: File = event.target.files?.[0];
    if (!file || !this.agroprocessor?.uuid) return;

    this.uploading = true;

    this.agSvc.uploadAttachment(this.agroprocessor.uuid, file, this.selectedAttachmentType).subscribe({
      next: () => {
        this.uploading = false;
        this.toast.success('Upload Successful', file.name);
        this.loadAttachments();
        // Switch to the appropriate tab based on uploaded type
        if (this.selectedAttachmentType === 'IMAGE') {
          this.activeAttachmentTab = 'images';
        } else if (this.selectedAttachmentType === 'CERTIFICATE') {
          this.activeAttachmentTab = 'certificates';
        } else {
          this.activeAttachmentTab = 'documents';
        }
        // Reset file input
        if (event.target) {
          event.target.value = '';
        }
      },
      error: (err) => {
        this.uploading = false;
        console.error('Upload failed', err);
        this.toast.error('Upload Failed', file.name);
        // Reset file input on error too
        if (event.target) {
          event.target.value = '';
        }
      },
    });
  }


  async deleteAttachment(att: any): Promise<void> {
    const fileName = att.fileName || att.title || 'this file';
    const confirmed = await this.confirmationService.confirmDelete(fileName);
    
    if (!confirmed) return;

    this.agSvc.deleteAttachment(att.uuid).subscribe({
      next: () => {
        this.toast.success('Attachment Deleted', att.fileName || 'File');
        this.attachments = this.attachments.filter((a) => a.uuid !== att.uuid);
        // Update cached filtered lists
        this.updateFilteredAttachments();
        // Remove from failed set and cache
        this.failedImageAttachments.delete(att.uuid);
        this.attachmentUrlCache.delete(att.uuid);
        // Also remove blob URL if exists
        if (this.attachmentBlobCache.has(att.uuid)) {
          const blobUrl = this.attachmentBlobCache.get(att.uuid);
          if (blobUrl) {
            URL.revokeObjectURL(blobUrl);
          }
          this.attachmentBlobCache.delete(att.uuid);
        }
      },
      error: (err) => {
        console.error('Delete failed', err);
        this.toast.error('Delete Failed', att.fileName || 'File');
      },
    });
  }

  downloadAttachment(att: any): void {
    // Determine if it's an image or other file type
    const isImage = att.fileType?.startsWith('image/') || 
                   (att.fileName && /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i.test(att.fileName));
    
    // Use appropriate service method to fetch blob
    const blobObservable = isImage 
      ? this.agSvc.getAttachmentImageBlob(att.uuid)
      : this.agSvc.getAttachmentFileBlob(att.uuid);
    
    blobObservable.subscribe({
      next: (blobUrl: string) => {
        // Create temporary anchor element
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = att.fileName || att.title || 'download';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Clean up blob URL after a delay
        setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
      },
      error: (err) => {
        console.error('Download failed:', err);
        this.toast.error('Download Failed', 'Unable to download file');
      }
    });
  }

  private loadProductionUnits(): void {
    this.agSvc.getLookups().subscribe({
      next: (data) => {
        const lookups: any = data as any;
        if (lookups && lookups.units) {
          this.productionUnits = lookups.units;
        }
      },
      error: (err) => {
        console.error('Failed to load production units:', err);
      }
    });
  }

  private loadProductionTimeframes(): void {
    this.agSvc.getLookups().subscribe({
      next: (data) => {
        const lookups: any = data as any;
        if (lookups && lookups.productionTimeframes) {
          this.productionTimeframes = lookups.productionTimeframes;
        }
        if (lookups && lookups.units) {
          this.productionUnits = lookups.units;
        }
        if (lookups && lookups.packagingMaterials) {
          this.packagingMaterials = lookups.packagingMaterials;
        }
      },
      error: (err) => {
        console.error('Failed to load production timeframes:', err);
      }
    });
  }


  addSupplier(value: string): void {
    if (value && !this.rawMaterialSuppliers.includes(value.trim())) {
      this.rawMaterialSuppliers.push(value.trim());
    }
  }

  removeSupplier(index: number): void {
    this.rawMaterialSuppliers.splice(index, 1);
  }

  toggleProductStatus(linkedProduct: any): void {
    const newStatus = !linkedProduct.isActive;

    const payload = { isActive: newStatus };

    this.agSvc.updateLinkedProductStatus(linkedProduct.uuid, payload).subscribe({
      next: () => {
        linkedProduct.isActive = newStatus;
        this.toast.success(
            'Status Updated',
            `Product has been ${newStatus ? 'activated' : 'deactivated'} successfully.`
        );
      },
      error: (err) => {
        console.error('Failed to update product status', err);
        this.toast.error(
            'Update Failed',
            'Unable to update product status. Please try again.'
        );
      },
    });
  }

  // Helper method to find unit UUID from value (could be UUID, name, or object)
  private findUnitUuid(value: any): string {
    if (!value || !this.productionUnits || this.productionUnits.length === 0) return '';
    
    const valueStr = String(value).trim();
    if (!valueStr) return '';
    
    // If it's already a string, check if it exists in the list (case-insensitive)
    if (typeof value === 'string') {
      const found = this.productionUnits.find(u => 
        u.uuid === value || 
        u.uuid === valueStr ||
        (u.name && u.name.toLowerCase() === valueStr.toLowerCase()) ||
        (u.name && u.name === value)
      );
      return found?.uuid || value; // Return UUID if found, otherwise return the string as-is
    }
    
    // If it's an object, extract UUID
    if (typeof value === 'object' && value !== null) {
      if (value.uuid) {
        const found = this.productionUnits.find(u => u.uuid === value.uuid);
        return found?.uuid || value.uuid;
      }
      if (value.name) {
        const found = this.productionUnits.find(u => 
          (u.name && u.name.toLowerCase() === String(value.name).toLowerCase()) ||
          u.name === value.name
        );
        return found?.uuid || '';
      }
    }
    
    return '';
  }

  // Helper method to find timeframe key from value (could be key, label, or object)
  private findTimeframeKey(value: any): string {
    if (!value || !this.productionTimeframes || this.productionTimeframes.length === 0) {
      return '';
    }
    
    const valueStr = String(value).trim().toLowerCase();
    if (!valueStr) return '';

    // If it's already a string, check if it matches a key or label (case-insensitive)
    if (typeof value === 'string') {
      // Try exact match first
      let found = this.productionTimeframes.find(t => 
        t.key === value || 
        t.key === valueStr ||
        (t.key && t.key.toLowerCase() === valueStr)
      );
      
      if (found) {
        return found.key;
      }
      
      // Try label match (case-insensitive)
      found = this.productionTimeframes.find(t => 
        (t.label && t.label.toLowerCase() === valueStr) ||
        (t.label && t.label === value)
      );
      
      if (found) {
        return found.key;
      }
      
      // Try partial match (e.g., "per_month" might match "Per Month" label)
      found = this.productionTimeframes.find(t => {
        if (!t.label) return false;
        const labelLower = t.label.toLowerCase();
        // Remove spaces and underscores for comparison
        const normalizedLabel = labelLower.replace(/[\s_]/g, '');
        const normalizedValue = valueStr.replace(/[\s_]/g, '');
        return normalizedLabel === normalizedValue || 
               labelLower.includes(valueStr) || 
               valueStr.includes(labelLower);
      });
      
      if (found) {
        return found.key;
      }
      
      return value; // Return original value as fallback
    }
    
    // If it's an object, extract key
    if (typeof value === 'object' && value !== null) {
      if (value.key) {
        const found = this.productionTimeframes.find(t => t.key === value.key);
        return found?.key || value.key;
      }
      if (value.label) {
        const found = this.productionTimeframes.find(t => 
          (t.label && t.label.toLowerCase() === String(value.label).toLowerCase()) ||
          t.label === value.label
        );
        return found?.key || '';
      }
    }
    
    return '';
  }

  // Helper method to find packaging material key from value (could be key, label, or object)
  private findPackagingMaterialKey(value: any): string {
    if (!value || !this.packagingMaterials || this.packagingMaterials.length === 0) return '';
    
    const valueStr = String(value).trim();
    if (!valueStr) return '';
    
    // If it's already a string, check if it matches a key or label (case-insensitive)
    if (typeof value === 'string') {
      const found = this.packagingMaterials.find(p => 
        p.key === value || 
        p.key === valueStr ||
        (p.label && p.label.toLowerCase() === valueStr.toLowerCase()) ||
        (p.label && p.label === value)
      );
      return found?.key || value; // Return key if found, otherwise return the string as-is
    }
    
    // If it's an object, extract key
    if (typeof value === 'object' && value !== null) {
      if (value.key) {
        const found = this.packagingMaterials.find(p => p.key === value.key);
        return found?.key || value.key;
      }
      if (value.label) {
        const found = this.packagingMaterials.find(p => 
          (p.label && p.label.toLowerCase() === String(value.label).toLowerCase()) ||
          p.label === value.label
        );
        return found?.key || '';
      }
    }
    
    return '';
  }

  startEditLinkedProduct(linkedProduct: any): void {
    this.showLinkProductForm = true;        // show form first
    this.editingLinkedProduct = linkedProduct;

    setTimeout(() => {                      // let DOM render once

      
      // existing patchValue + splice logic
      const productUuid = linkedProduct.product?.uuid || '';
      const productName = linkedProduct.productName || linkedProduct.product?.productName || '';
      
      // Extract values using helper methods
      const productionUnitValue = this.findUnitUuid(linkedProduct.productionUnit);
      const unitValue = this.findUnitUuid(linkedProduct.productSpecification?.unit);
      const timeframeValue = this.findTimeframeKey(linkedProduct.productionTimeframe);
      const packagingMaterialValue = this.findPackagingMaterialKey(linkedProduct.productSpecification?.packagingMaterial);
      
  /*    console.log('Extracted values:', {
        productionUnitValue,
        unitValue,
        timeframeValue,
        packagingMaterialValue
      });*/
      
      this.linkProductForm.patchValue({
        productUuid: productUuid,
        productName: productName,
        productionCapacity: linkedProduct.productionCapacity || null,
        productionUnit: productionUnitValue,
        productionTimeframe: timeframeValue,
        pricePerUnit: linkedProduct.pricePerUnit || null,
        currency: linkedProduct.currency || 'BZD',
        specification: {
          size: linkedProduct.productSpecification?.size || '',
          unit: unitValue,
          packagingMaterial: packagingMaterialValue,
          shelfLife: linkedProduct.productSpecification?.shelfLife || null,
          shelfLifeUnit: linkedProduct.productSpecification?.shelfLifeUnit || 'months',
          storageConditions: linkedProduct.productSpecification?.storageConditions || ''
        }
      });

      // Set product search term for the searchable select
      // Find the actual product in the products list to ensure it's selected
      const selectedProduct = this.products.find(p => p.uuid === productUuid);
      if (selectedProduct) {
        // Product exists in list, use its name
        this.productSearchTerm = selectedProduct.productName || productName;
        // Ensure the product is in filtered list
        this.filteredProducts = this.products;
      } else {
        // Product not found in list, just show the name
        this.productSearchTerm = productName;
        this.filteredProducts = this.products;
        console.warn(`Product with UUID ${productUuid} not found in products list`);
      }
      this.showProductDropdown = false;

      // Clear existing FormArray items
      while (this.rawMaterialsFA.length) {
        this.rawMaterialsFA.removeAt(0);
      }
      while (this.targetMarketsFA.length) {
        this.targetMarketsFA.removeAt(0);
      }

      // Populate FormArrays with existing data
      const rawMaterialsArray = this.formatListToArray(linkedProduct.rawMaterials);
      rawMaterialsArray.forEach(rm => {
        this.rawMaterialsFA.push(this.fb.control(rm));
      });

      const targetMarketsArray = this.formatListToArray(linkedProduct.targetMarkets);
      targetMarketsArray.forEach(tm => {
        this.targetMarketsFA.push(this.fb.control(tm));
      });

      // Populate rawMaterialSuppliers array (plain array, not FormArray)
      this.rawMaterialSuppliers = this.formatListToArray(linkedProduct.rawMaterialSuppliers);

      // trigger UI update after the patch
      this.cd.detectChanges();
    });
  }

  duplicateLinkedProduct(linkedProduct: any): void {
    this.showLinkProductForm = true;        // show form first
    this.editingLinkedProduct = null;       // Key: null means create new, not edit

    setTimeout(() => {                      // let DOM render once
      // Extract values using helper methods
      const productUuid = linkedProduct.product?.uuid || '';
      const originalProductName = linkedProduct.productName || linkedProduct.product?.productName || '';
      const productName = originalProductName + ' (Copy)'; // Append (Copy) to indicate it's a duplicate
      
      const productionUnitValue = this.findUnitUuid(linkedProduct.productionUnit);
      const unitValue = this.findUnitUuid(linkedProduct.productSpecification?.unit);
      const timeframeValue = this.findTimeframeKey(linkedProduct.productionTimeframe);
      const packagingMaterialValue = this.findPackagingMaterialKey(linkedProduct.productSpecification?.packagingMaterial);
      
      this.linkProductForm.patchValue({
        productUuid: productUuid,
        productName: productName,
        productionCapacity: linkedProduct.productionCapacity || null,
        productionUnit: productionUnitValue,
        productionTimeframe: timeframeValue,
        pricePerUnit: linkedProduct.pricePerUnit || null,
        currency: linkedProduct.currency || 'BZD',
        specification: {
          size: linkedProduct.productSpecification?.size || '',
          unit: unitValue,
          packagingMaterial: packagingMaterialValue,
          shelfLife: linkedProduct.productSpecification?.shelfLife || null,
          shelfLifeUnit: linkedProduct.productSpecification?.shelfLifeUnit || 'months',
          storageConditions: linkedProduct.productSpecification?.storageConditions || ''
        }
      });

      // Set product search term for the searchable select
      this.productSearchTerm = originalProductName;
      this.filteredProducts = this.products;
      this.showProductDropdown = false;

      // Clear existing FormArray items
      while (this.rawMaterialsFA.length) {
        this.rawMaterialsFA.removeAt(0);
      }
      while (this.targetMarketsFA.length) {
        this.targetMarketsFA.removeAt(0);
      }

      // Populate FormArrays with existing data
      const rawMaterialsArray = this.formatListToArray(linkedProduct.rawMaterials);
      rawMaterialsArray.forEach(rm => {
        this.rawMaterialsFA.push(this.fb.control(rm));
      });

      const targetMarketsArray = this.formatListToArray(linkedProduct.targetMarkets);
      targetMarketsArray.forEach(tm => {
        this.targetMarketsFA.push(this.fb.control(tm));
      });

      // Populate rawMaterialSuppliers array (plain array, not FormArray)
      this.rawMaterialSuppliers = this.formatListToArray(linkedProduct.rawMaterialSuppliers);

      // trigger UI update after the patch
      this.cd.detectChanges();
    });
  }

  private formatListToArray(value: string | string[] | null): string[] {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    return value.split(',').map(v => v.trim()).filter(v => !!v);
  }



  /** Opens the image preview modal */
  openPreview(att: any): void {
    this.selectedAttachment = att;
    this.showPreviewModal = true;
  }

  /** Closes the preview modal */
  closePreview(): void {
    this.showPreviewModal = false;
    this.selectedAttachment = null;
  }

  /** Fallback for broken thumbnails */
  onPreviewError(event: Event): void {
    const img = event.target as HTMLImageElement;

    // Prevent infinite error loops
    if (!img || img.dataset['fallback'] === 'true') {
      event.stopPropagation();
      event.preventDefault();
      return;
    }

    // Mark as failed
    img.dataset['fallback'] = 'true';
    
    // Extract attachment UUID from src if possible, or use a unique identifier
    const src = img.src || '';
    const uuidMatch = src.match(/agroprocessor-attachments\/([^\/]+)/);
    if (uuidMatch && uuidMatch[1]) {
      this.failedImageAttachments.add(uuidMatch[1]);
    }
    
    // Hide the image immediately
    img.style.display = 'none';
    img.style.visibility = 'hidden';
    
    // Remove src to prevent further load attempts
    img.removeAttribute('src');
    
    event.stopPropagation();
    event.preventDefault();
  }

  // ----------------- Image Upload Methods -----------------
  onImageSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        this.toast.error('Invalid File', 'Please select a valid image file');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        this.toast.error('File Too Large', 'Please select an image smaller than 5MB');
        return;
      }

      this.selectedImageFile = file;
      
      // Create preview URL
      const reader = new FileReader();
      reader.onload = (e) => {
        this.imagePreviewUrl = e.target?.result as string;
        this.cd.markForCheck();
      };
      reader.readAsDataURL(file);
    }
  }

  uploadImage(): void {
    // If uploading as IMAGE type through attachment system, use that instead
    if (this.selectedAttachmentType === 'IMAGE' && this.selectedImageFile) {
      this.onAttachmentSelected({ target: { files: [this.selectedImageFile] } });
      return;
    }
    if (!this.selectedImageFile) {
      this.toast.error('No File Selected', 'Please select an image file to upload');
      return;
    }

    if (!this.agroprocessor || !this.agroprocessor.uuid) {
      this.toast.error('Error', 'Agroprocessor data is not loaded. Please refresh the page.');
      console.error('Cannot upload image: agroprocessor or uuid is missing', this.agroprocessor);
      return;
    }

    this.isUploadingImage = true;
    this.cd.markForCheck();
    

    this.sub?.add(
      this.agSvc.uploadAgroprocessorImage(this.agroprocessor.uuid, this.selectedImageFile).subscribe({
        next: (updatedAgroprocessor: Agroprocessor) => {
          this.isUploadingImage = false;
          this.toast.success('Image Uploaded', 'Agroprocessor image has been updated successfully');
          this.cancelImageUpload();
          // Update the agroprocessor with the response data
          this.agroprocessor = updatedAgroprocessor;
          // Load the new image
          if (this.agroprocessor.imageFileName) {
            this.loadAgroprocessorImage(this.agroprocessor);
          }
          // Reload attachments to update the Images tab
          this.loadAttachments();
          this.cd.markForCheck();
        },
        error: (error: any) => {
          this.isUploadingImage = false;
          this.cd.markForCheck();
          console.error('Error uploading image:', error);
          console.error('Error details:', {
            status: error?.status,
            statusText: error?.statusText,
            error: error?.error,
            message: error?.message,
            url: error?.url
          });
          
          // Extract error message from various possible locations
          let errorMessage = 'An error occurred while uploading the image';
          if (error?.error) {
            if (typeof error.error === 'string') {
              errorMessage = error.error;
            } else if (error.error?.message) {
              errorMessage = error.error.message;
            } else if (error.error?.error) {
              errorMessage = error.error.error;
            }
          } else if (error?.message) {
            errorMessage = error.message;
          }
          
          this.toast.error('Upload Error', errorMessage);
        }
      })
    );
  }

  cancelImageUpload(): void {
    this.showImageUpload = false;
    this.selectedImageFile = null;
    this.imagePreviewUrl = null;
    this.imageUploadForm.reset();
    this.cd.markForCheck();
  }

  getDisplayImageUrl(): string {
    if (this.agroprocessorImageBlobUrl) {
      return this.agroprocessorImageBlobUrl;
    }
    if (this.agroprocessor?.imageUrl) {
      return this.agroprocessor.imageUrl;
    }
    return 'assets/no_image.svg';
  }

  loadAgroprocessorImage(agroprocessor: Agroprocessor): void {
    // Clean up previous blob URL to prevent memory leaks
    if (this.agroprocessorImageBlobUrl) {
      URL.revokeObjectURL(this.agroprocessorImageBlobUrl);
      this.agroprocessorImageBlobUrl = null;
    }
    
    // Only load image if agroprocessor has an image file and haven't already loaded it
    if (agroprocessor.uuid && agroprocessor.imageFileName && !this.agroprocessorImageBlobUrl) {
      this.agSvc.getAgroprocessorImageBlob(agroprocessor.uuid).subscribe({
        next: (blobUrl) => {
          this.agroprocessorImageBlobUrl = blobUrl;
          this.cd.markForCheck();
        },
        error: (error) => {
          console.error('AgroprocessorsViewComponent: error loading image:', error);
          console.error('AgroprocessorsViewComponent: error details:', error.status, error.statusText);
          this.agroprocessorImageBlobUrl = null;
        }
      });
    }
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.src !== 'assets/no_image.svg') {
      img.src = 'assets/no_image.svg';
    }
  }

  hasImage(): boolean {
    return !!(this.agroprocessor?.imageFileName || this.agroprocessor?.imageUrl);
  }

  hasImageUrl(): boolean {
    return !!this.agroprocessor?.imageUrl;
  }

  getImageFileName(): string {
    return this.agroprocessor?.imageFileName || 'Unknown filename';
  }

  getImageFileType(): string | undefined {
    return this.agroprocessor?.imageFileType;
  }

  getImageFileSize(): number | undefined {
    return this.agroprocessor?.imageFileSize;
  }
  getAttachmentPreviewUrl(att: any): string {
    return this.agSvc.getAttachmentPreviewUrl(att);
  }

  getSafeAttachmentUrl(att: any): SafeResourceUrl | SafeUrl | null {
    if (!att || !att.uuid) {
      return null;
    }
    
    // Check blob cache first (for authenticated requests)
    const cacheKey = att.uuid;
    if (this.attachmentBlobCache.has(cacheKey)) {
      const blobUrl = this.attachmentBlobCache.get(cacheKey)!;
      return this.sanitizer.bypassSecurityTrustUrl(blobUrl);
    }
    
    // Check URL cache
    if (this.attachmentUrlCache.has(cacheKey)) {
      return this.attachmentUrlCache.get(cacheKey) || null;
    }
    
    // Skip if this image has already failed
    if (this.failedImageAttachments.has(cacheKey)) {
      return null;
    }
    
    // Check if it's an image (by fileType or extension)
    const isImage = att.fileType?.startsWith('image/') || 
                    (att.fileName && /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i.test(att.fileName));
    
    // Allow images and PDFs for preview
    if (!isImage && att.fileType !== 'application/pdf') {
      // For non-image, non-PDF files, return null (no preview)
      this.attachmentUrlCache.set(cacheKey, null);
      return null;
    }
    
    try {
      // Handle agroprocessor main image
      if (att.isAgroprocessorImage) {
        const imageUrl = this.getDisplayImageUrl();
        if (imageUrl && imageUrl !== 'assets/no_image.svg') {
          // Use bypassSecurityTrustUrl for images (not ResourceUrl)
          const safeUrl = this.sanitizer.bypassSecurityTrustUrl(imageUrl);
          this.attachmentUrlCache.set(cacheKey, safeUrl);
          return safeUrl;
        }
        return null;
      }
      
      // Handle regular attachments - fetch as blob with authentication
      // For PDFs, fetch as blob
      if (att.fileType === 'application/pdf') {
        // Fetch PDF as blob
        this.agSvc.getAttachmentFileBlob(att.uuid).subscribe({
          next: (blobUrl) => {
            this.attachmentBlobCache.set(cacheKey, blobUrl);
            this.cd.markForCheck();
          },
          error: (error) => {
            console.error('Error fetching PDF blob:', error);
            this.failedImageAttachments.add(cacheKey);
            this.attachmentUrlCache.set(cacheKey, null);
          }
        });
        // Return null initially, will update when blob is loaded
        return null;
      }
      
      // For images, fetch as blob
      if (isImage) {
        // Fetch image as blob
        this.agSvc.getAttachmentImageBlob(att.uuid).subscribe({
          next: (blobUrl) => {
            this.attachmentBlobCache.set(cacheKey, blobUrl);
            this.cd.markForCheck();
          },
          error: (error) => {
            console.error('Error fetching image blob:', error);
            this.failedImageAttachments.add(cacheKey);
            this.attachmentUrlCache.set(cacheKey, null);
          }
        });
        // Return null initially, will update when blob is loaded
        return null;
      }
      
      // For other types, return null (no preview)
      this.attachmentUrlCache.set(cacheKey, null);
      return null;
    } catch (error) {
      console.error('Error creating safe attachment URL:', error);
      this.attachmentUrlCache.set(cacheKey, null);
      return null;
    }
  }

  isImageAttachment(att: any): boolean {
    if (!att || !att.uuid) {
      return false;
    }
    // Don't show image if it has already failed
    if (this.failedImageAttachments.has(att.uuid)) {
      return false;
    }
    // Check fileType first
    if (att?.fileType && att.fileType.startsWith('image/')) {
      return true;
    }
    // Fallback: check file extension for common image formats
    const fileName = att?.fileName || att?.title || '';
    const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp', '.svg'];
    const lowerFileName = fileName.toLowerCase();
    return imageExtensions.some(ext => lowerFileName.endsWith(ext));
  }

  getAttachmentImageUrl(att: any): SafeResourceUrl | SafeUrl | string | null {
    if (!this.isImageAttachment(att)) {
      return null;
    }
    return this.getSafeAttachmentUrl(att);
  }

  getPreviewImageUrl(att: any): SafeResourceUrl | SafeUrl | string {
    if (!att) return '';
    
    // Try to get safe URL first (includes blob URLs)
    const safeUrl = this.getSafeAttachmentUrl(att);
    if (safeUrl) {
      // If it's a SafeResourceUrl or SafeUrl,  need to extract the value
      // Angular's SafeResourceUrl/SafeUrl has a changingThisBreaksApplicationSecurity property
      if (typeof safeUrl === 'object' && 'changingThisBreaksApplicationSecurity' in safeUrl) {
        return (safeUrl as any).changingThisBreaksApplicationSecurity;
      }
      return safeUrl as string;
    }
    
    // Fallback to image URL
    const imageUrl = this.getAttachmentImageUrl(att);
    if (imageUrl) {
      if (typeof imageUrl === 'object' && 'changingThisBreaksApplicationSecurity' in imageUrl) {
        return (imageUrl as any).changingThisBreaksApplicationSecurity;
      }
      return imageUrl as string;
    }
    
    // Final fallback to preview URL (shouldn't be needed with blob fetching)
    return this.getAttachmentPreviewUrl(att);
  }

  getApprovalStatusTitle(): string {
    if (!this.agroprocessor?.approvalStatus) return '';
    const status = this.agroprocessor.approvalStatus.toLowerCase();
    switch (status) {
      case 'approved':
        return 'Approved';
      case 'pending':
        return 'Pending Approval';
      case 'rejected':
        return 'Rejected';
      case 'revision_requested':
        return 'Revision Requested';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  }

  getApprovalStatusDescription(): string {
    if (!this.agroprocessor?.approvalStatus) return '';
    const status = this.agroprocessor.approvalStatus.toLowerCase();
    switch (status) {
      case 'approved':
        return 'This agroprocessor has been approved and is active in the system.';
      case 'pending':
        return 'This agroprocessor is awaiting review and approval.';
      case 'rejected':
        return 'This agroprocessor registration has been rejected.';
      case 'revision_requested':
        return 'This agroprocessor requires revisions before approval can be granted.';
      default:
        return '';
    }
  }

}
