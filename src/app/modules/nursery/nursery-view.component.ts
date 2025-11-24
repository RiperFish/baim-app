import {
    Component, OnDestroy, OnInit, AfterViewInit,
    ElementRef, ViewChild, NgZone,
    ChangeDetectorRef, ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { Loader } from '@googlemaps/js-api-loader';

import { NurseryService } from '../../services/nursery.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { PlantApiService } from '../../services/plant.service';
import { PlantVariety } from '../../models/plant.model';

export type NurseryStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';

interface GPSVM { lat?: number; lng?: number; latitude?: number; longitude?: number; accuracy?: number; }
interface ProducedPlantVM {
    uuid?: string;
    plantName?: string;
    plantType?: string;
    plantVariety?: string;
    quantity?: number;
    unit?: string;
    technologyUsed?: string;
    availability?: string;
    seasonalDetails?: string;
    pricePerUnit?: number;
    propagationMethod?: string;
    sourceOfPlantingMaterial?: string[];
    packagingForSale?: string[];
    isActive?: boolean;
    isPriority?: boolean;
    varietyUuid?: string;
}
interface NurseryVM {
    uuid: string;
    nameOfNursery?: string;
    ownerOperatorName?: string;
    contactPerson?: string;
    phoneNumber?: string;
    emailAddress?: string;
    website?: string;
    startDate?: string | Date;
    scale?: string;
    type?: string;
    businessModel?: string;
    operationDuration?: string;
    ownershipType?: string;
    operationType?: string;
    status?: string;
    approvalStatus?: string;
    reviewComments?: string;
    reviewedBy?: string;
    reviewedAt?: string | Date;
    address?: string;
    district?: string;
    sizeAcreage?: number;
    sizeSqFt?: number;
    createdDate?: string | Date;
    updatedAt?: string | Date;
    createdBy?: string;

    gpsCoordinates?: GPSVM;
    producedPlants: ProducedPlantVM[];
    plantMaterialProduction: string[];

    // Image properties
    imageUrl?: string;
    imageFileName?: string;
    imageFileType?: string;
    imageFileSize?: number;
}

declare global {
    interface Window { GMAPS_API_KEY?: string }
}

declare const google: any;

@Component({
    selector: 'app-nursery-view',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
    templateUrl: './nursery-view.component.html',
    styleUrls: ['./nursery-view.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NurseryViewComponent implements OnInit, AfterViewInit, OnDestroy {
    private sub = new Subscription();

    // Map refs
    @ViewChild('mapElement', { static: false }) mapElement?: ElementRef<HTMLDivElement>;
    private gmap: google.maps.Map | null = null;
    private gmarker: google.maps.Marker | null = null;
    private viewReady = false;
    private mapsLoader: Loader | null = null;

    // Single source of truth for the resource identifier
    uuid!: string;

    // UI state referenced in template
    isLoading = true;
    // Data
    nursery: NurseryVM | null = null;
    isMapLoaded = false;
    mapError = '';

    // Add-produced-plant form bits referenced in template
    showAddPlantForm = false;
    producedPlantForm!: FormGroup;
    isSubmittingPlant = false;
    editingPlant: ProducedPlantVM | null = null;
    isEditMode = false;

    // Image upload properties
    showImageUpload = false;
    imageUploadForm!: FormGroup;
    isUploadingImage = false;
    selectedImageFile: File | null = null;
    imagePreviewUrl: string | null = null;
    nurseryImageBlobUrl: string | null = null;

    // Attachment properties
    attachments: any[] = [];
    isUploading = false;
    isLoadingAttachments = false;
    selectedAttachment: any = null;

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

    // Option lists referenced by template - loaded from backend
    plantTypes: string[] = ['Fruit', 'Vegetable', 'Ornamental', 'Timber', 'Herb', 'Palm']; // TODO: Load from backend if available
    propagationMethods: string[] = [];
    technologyOptions: string[] = [];
    availabilityOptions: string[] = [];
    unitOptions: string[] = [];

    // Dynamic chips
    sourceOfPlantingMaterialOptions: string[] = ['Imported', 'Local Farm', 'Research Station', 'Own Stock'];
    sourceOfPlantingMaterial: string[] = [];
    packagingForSaleOptions: string[] = ['Bagged', 'Bare-root', 'Potted', 'Tray'];
    packagingForSale: string[] = [];
    error: string | null | undefined = null;

    // Plant Variety lookup properties
    varieties: PlantVariety[] = [];
    filteredVarieties: PlantVariety[] = [];
    varietySearchTerm: string = '';
    showVarietyDropdown: boolean = false;
    selectedVariety: PlantVariety | null = null;


    // ========= Map state =========
    showPreviewModal = false;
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


    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private fb: FormBuilder,
        private nurseryService: NurseryService,
        private toast: ToastService,
        private auth: AuthService,
        private confirmationService: ConfirmationService,
        private cdr: ChangeDetectorRef,
        private zone: NgZone,
        private sanitizer: DomSanitizer,
        private plantService: PlantApiService
    ) { }

    // ----------------- Lifecycle -----------------
    ngOnInit(): void {
        const u = this.resolveUuidFromRoute();
        if (!u) {
            this.toast.error('Nursery', 'Invalid or missing nursery id.');
            return;
        }
        this.uuid = u;

        this.producedPlantForm = this.fb.group({
            plantName: ['', [Validators.required, Validators.maxLength(120)]],
            plantType: ['', [Validators.required]],
            plantVariety: ['', [Validators.required]],
            propagationMethod: ['', [Validators.required]],
            technologyUsed: ['', [Validators.required]],
            availability: ['', [Validators.required]],
            quantity: [0, [Validators.min(0)]],
            unit: ['plants', [Validators.required]],
            seasonalDetails: [''],
            pricePerUnit: [null, [Validators.min(0)]],
            isPriority: [false],
            varietyUuid: [''], // Validation handled by custom validator
        }, {
            validators: [this.varietySelectionValidator.bind(this)]
        });

        this.imageUploadForm = this.fb.group({
            imageFile: [null]
        });


        // Load lookups first, then load nursery data
        this.loadLookups();
        this.loadVarieties();
        this.loadNursery(this.uuid);
        this.loadAttachments();
    }

    ngAfterViewInit(): void {
        this.viewReady = true;
    }

    ngOnDestroy(): void {
        this.sub.unsubscribe();
        // Clean up blob URL to prevent memory leaks
        if (this.nurseryImageBlobUrl) {
            URL.revokeObjectURL(this.nurseryImageBlobUrl);
        }
        // Clean up all attachment blob URLs
        this.attachmentBlobCache.forEach(blobUrl => {
            URL.revokeObjectURL(blobUrl);
        });
        this.attachmentBlobCache.clear();
    }

    // ----------------- Data loading & normalization -----------------
    private resolveUuidFromRoute(): string | null {
        let s: any = this.route.snapshot;
        while (s) {
            const p = s.paramMap, q = s.queryParamMap;
            const candidate =
                p?.get('uuid') || p?.get('id') || p?.get('nurseryId') ||
                q?.get('uuid') || q?.get('id') || null;
            if (candidate) return candidate;
            s = s.parent;
        }
        const url = this.router.url || '';
        const mSeg = url.match(/\/nurseries\/([^\/;?]+)/i);
        if (mSeg?.[1]) return decodeURIComponent(mSeg[1]);
        const mMatrix = url.match(/\/nurseries;[^\/?]*\buuid=([^\/;?]+)/i);
        if (mMatrix?.[1]) return decodeURIComponent(mMatrix[1]);
        const mQuery = url.match(/[?&](?:uuid|id)=([^&]+)/i);
        if (mQuery?.[1]) return decodeURIComponent(mQuery[1]);
        return null;
    }

    private normalizeCoords(gps: any): GPSVM | undefined {
        if (!gps) return undefined;
        const lat = (typeof gps.lat === 'number') ? gps.lat : (typeof gps.latitude === 'number' ? gps.latitude : undefined);
        const lng = (typeof gps.lng === 'number') ? gps.lng : (typeof gps.longitude === 'number' ? gps.longitude : undefined);
        if (typeof lat !== 'number' || typeof lng !== 'number') return undefined;
        return { lat, lng, latitude: lat, longitude: lng, accuracy: gps.accuracy };
    }

    isArray(value: any): boolean {
        return Array.isArray(value);
    }
    /*private normalizeNursery(raw: any): NurseryVM {
        const producedPlants: ProducedPlantVM[] = Array.isArray(raw?.producedPlants) ? raw.producedPlants : [];
        const plantMaterialProduction: string[] = Array.isArray(raw?.plantMaterialProduction) ? raw.plantMaterialProduction : [];


        const gps: GPSVM | undefined = this.normalizeCoords(raw?.gpsCoordinates);

        return {
            uuid: raw?.uuid,
            nameOfNursery: raw?.nameOfNursery ?? raw?.name,
            ownerOperatorName: raw?.ownerOperatorName ?? raw?.owner,
            contactPerson: raw?.contactPerson,
            phoneNumber: raw?.phoneNumber,
            emailAddress: raw?.emailAddress,
            website: raw?.website,
            startDate: raw?.startDate,
            scale: raw?.scale,
            type: raw?.type,
            businessModel: raw?.businessModel,
            operationDuration: raw?.operationDuration,
            ownershipType: raw?.ownershipType,
            status: (raw?.status || '') as string,
            approvalStatus: raw?.approvalStatus,
            reviewComments: raw?.reviewComments,
            reviewedBy: raw?.reviewedBy,
            reviewedAt: raw?.reviewedAt,
            address: raw?.address,
            district: raw?.district,
            sizeAcreage: raw?.sizeAcreage,
            sizeSqFt: raw?.sizeSqFt,
            createdBy: raw?.createdBy,
            createdDate: raw?.createdDate ?? raw?.createdDate,
            updatedAt: raw?.updatedAt ?? raw?.editedDate,

            gpsCoordinates: gps,
            producedPlants,
            plantMaterialProduction,
        };
    }*/

    private normalizeNursery(raw: any): any {
        // Normalize status to uppercase for template compatibility
        const normalizedStatus = raw?.status ? raw.status.toUpperCase() : raw?.status;
        // Normalize approvalStatus to lowercase to match agroprocessor view
        // Handle both string and enum values, and ensure it's always lowercase
        // Default to 'pending' if not set (for nurseries created before approval workflow was added)
        let normalizedApprovalStatus = 'pending'; // Default to pending
        if (raw?.approvalStatus) {
            const statusStr = String(raw.approvalStatus).toLowerCase();
            // Map common variations
            if (statusStr === 'approved' || statusStr === 'approve') {
                normalizedApprovalStatus = 'approved';
            } else if (statusStr === 'pending' || statusStr === 'pend') {
                normalizedApprovalStatus = 'pending';
            } else if (statusStr === 'rejected' || statusStr === 'reject') {
                normalizedApprovalStatus = 'rejected';
            } else if (statusStr === 'revision_requested' || statusStr === 'revision' || statusStr === 'revision-requested') {
                normalizedApprovalStatus = 'revision_requested';
            } else {
                normalizedApprovalStatus = statusStr;
            }
        }

        return {
            ...raw,
            status: normalizedStatus,
            approvalStatus: normalizedApprovalStatus,
            // Normalize date field names (API uses createdAt, template expects createdDate)
            createdDate: raw?.createdDate || raw?.createdAt,
            gpsCoordinates: raw?.gpsCoordinates ?? {},
            producedPlants: Array.isArray(raw?.producedPlants)
                ? this.sortProducedPlants(
                    raw.producedPlants.map((p: any) => {
                        // Normalize plant UUID - check multiple possible property names
                        const normalizedPlant = { ...p };
                        const plantUuid = p.uuid || p.id || p.plantUuid || p.plantId || p._uuid || p._id;
                        if (plantUuid && !normalizedPlant.uuid) {
                            normalizedPlant.uuid = plantUuid;
                        }
                        // Explicitly normalize isPriority to boolean
                        // Check for various possible property names (isPriority, is_priority, priority, etc.)
                        // IMPORTANT: Check the original object 'p' first, as it may have snake_case
                        const priorityValue = p.is_priority ?? p.isPriority ?? p.priority;
                        if (priorityValue !== undefined && priorityValue !== null) {
                            normalizedPlant.isPriority = priorityValue === true || priorityValue === 'true' || priorityValue === 1 || priorityValue === '1';
                        } else {
                            normalizedPlant.isPriority = false;
                        }
                        // Normalize varietyUuid
                        normalizedPlant.varietyUuid = p.varietyUuid || p.variety_uuid || (p as any).varietyUuid || '';
                        // Debug log for priority normalization
                        if (p.plantName) {
                            console.log(`Normalizing isPriority for ${p.plantName}:`, {
                                original_isPriority: p.isPriority,
                                original_is_priority: p.is_priority,
                                original_priority: p.priority,
                                selectedValue: priorityValue,
                                normalized: normalizedPlant.isPriority,
                                allPriorityKeys: Object.keys(p).filter(k => k.toLowerCase().includes('priority'))
                            });
                        }
                        return normalizedPlant;
                    })
                )
                : [],
            plantMaterialProduction: Object.freeze(
                Array.isArray(raw?.plantMaterialProduction)
                    ? raw.plantMaterialProduction
                    : []
            ),
        };
    }

    private loadVarieties(): void {
        // Load both active and inactive varieties to support editing plants with inactive varieties
        this.sub.add(
            this.plantService.listVarieties({ max: 1000 }).subscribe({
                next: (page) => {
                    this.varieties = page.data || [];
                    this.filteredVarieties = this.varieties;

                    // If we're in edit mode and have a plant being edited, re-initialize variety
                    if (this.isEditMode && this.editingPlant) {
                        const varietyUuid = this.producedPlantForm.get('varietyUuid')?.value ||
                            this.editingPlant.varietyUuid;
                        if (varietyUuid) {
                            this.initializeVarietyForEdit(varietyUuid);
                        }
                    }

                    this.cdr.markForCheck();
                },
                error: (err) => {
                    console.error('Failed to load plant varieties:', err);
                    this.varieties = [];
                    this.filteredVarieties = [];
                    this.cdr.markForCheck();
                }
            })
        );
    }

    formatStringToCapitalized(value: string): string {
        if (!value) return '';

        return value
            .toLowerCase()
            .replace(/_/g, ' ')
            .replace(/^\S/, (c) => c.toUpperCase());
    }

    onVarietySearchChange(searchTerm: string): void {
        this.varietySearchTerm = searchTerm || '';

        // If user clears the search, clear selection
        if (!this.varietySearchTerm.trim()) {
            this.selectedVariety = null;
            this.producedPlantForm.patchValue({ varietyUuid: '' });
            this.filteredVarieties = this.varieties;
        } else {
            const term = this.varietySearchTerm.toLowerCase().trim();
            this.filteredVarieties = this.varieties.filter(v =>
                (v.commonName || '').toLowerCase().includes(term) ||
                (v.varietyName || '').toLowerCase().includes(term) ||
                (v.scientificName || '').toLowerCase().includes(term)
            ).sort((a, b) => {
                const nameA = (a.commonName || '').toLowerCase();
                const nameB = (b.commonName || '').toLowerCase();
                return nameA.localeCompare(nameB);
            });

            // If current selection doesn't match search term, clear it
            if (this.selectedVariety) {
                const matches = this.filteredVarieties.find(v => v.uuid === this.selectedVariety?.uuid);
                if (!matches) {
                    this.selectedVariety = null;
                    this.producedPlantForm.patchValue({ varietyUuid: '' });
                }
            }
        }
        this.showVarietyDropdown = true;
        this.cdr.markForCheck();
    }

    selectVariety(variety: PlantVariety): void {
        this.selectedVariety = variety;
        this.varietySearchTerm = variety.varietyName
            ? `${variety.commonName} - ${variety.varietyName}`
            : variety.commonName;

        // Auto-populate form fields
        // Handle category - convert enum to string matching plantTypes array
        let categoryValue = '';
        if (variety.category) {
            const catStr = typeof variety.category === 'string'
                ? variety.category
                : (variety.category as any)?.toString() || '';
            // Normalize to match plantTypes format (title case)
            categoryValue = catStr.charAt(0).toUpperCase() + catStr.slice(1).toLowerCase();
            // If not in plantTypes, try to find a match
            if (!this.plantTypes.includes(categoryValue)) {
                const match = this.plantTypes.find(t => t.toLowerCase() === catStr.toLowerCase());
                if (match) categoryValue = match;
            }
        }

        // Handle propagationMethod - normalize to match dropdown options
        let propagationValue = '';
        if (variety.propagationMethod) {
            if (typeof variety.propagationMethod === 'string') {
                propagationValue = variety.propagationMethod.toUpperCase().replace(/[\s\-]+/g, '_');
            } else {
                // It's an enum object, get the name
                const propName = (variety.propagationMethod as any)?.name?.() ||
                    (variety.propagationMethod as any)?.toString() || '';
                propagationValue = propName.toUpperCase().replace(/[\s\-]+/g, '_');
            }
            // Match against available propagation methods
            if (this.propagationMethods.length > 0) {
                const match = this.propagationMethods.find(m =>
                    m.toUpperCase().replace(/[\s\-]+/g, '_') === propagationValue
                );
                if (match) propagationValue = match;
            }
        }

        this.producedPlantForm.patchValue({
            varietyUuid: variety.uuid || '',
            plantName: variety.commonName || '',
            plantVariety: variety.varietyName || variety.commonName || '',
            plantType: categoryValue,
            propagationMethod: propagationValue
        });

        this.showVarietyDropdown = false;
        this.cdr.markForCheck();
    }

    onVarietyInputFocus(): void {
        if (this.varieties.length > 0) {
            this.showVarietyDropdown = true;
            if (!this.varietySearchTerm) {
                this.filteredVarieties = this.varieties;
            }
            this.cdr.markForCheck();
        }
    }

    onVarietyInputBlur(): void {
        // Delay hiding dropdown to allow click events to fire
        setTimeout(() => {
            this.showVarietyDropdown = false;
            this.cdr.markForCheck();
        }, 200);
    }

    private loadLookups(): void {
        this.nurseryService.getLookups().subscribe({
            next: (data) => {
                if (data.propagationMethods) {
                    this.propagationMethods = data.propagationMethods;
                }
                if (data.technologyOptions) {
                    this.technologyOptions = data.technologyOptions;
                }
                if (data.availabilityOptions) {
                    this.availabilityOptions = data.availabilityOptions;
                }
                if (data.unitOptions) {
                    this.unitOptions = data.unitOptions;
                }
                this.cdr.markForCheck();

                // If  in edit mode and have a plant being edited, re-patch the form
                // to ensure the unit dropdown is populated with the correct value
                if (this.isEditMode && this.editingPlant) {
                    this.patchPlantForm(this.editingPlant);
                }
            },
            error: (err) => {
                console.error('Failed to load nursery lookups:', err);
                // Use empty arrays if lookup fails
            }
        });
    }

    private loadNursery(uuid: string): void {
        this.isLoading = true;
        this.cdr.markForCheck();
        this.sub.add(
            this.nurseryService.getByUuid(uuid).subscribe({
                next: (n: any) => {
                    // Debug: Log raw data from backend
                    console.log('Raw nursery data from backend:', n);
                    if (n?.producedPlants) {
                        console.log('Raw producedPlants:', n.producedPlants);
                        n.producedPlants.forEach((p: any, idx: number) => {
                            console.log(`Plant ${idx} (${p.plantName || 'unnamed'}):`, {
                                uuid: p.uuid,
                                isPriority: p.isPriority,
                                is_priority: p.is_priority,
                                priority: p.priority,
                                isPriorityType: typeof p.isPriority,
                                is_priorityType: typeof p.is_priority,
                                allKeys: Object.keys(p),
                                priorityKeys: Object.keys(p).filter(k => k.toLowerCase().includes('priority'))
                            });
                        });
                    }
                    this.nursery = this.normalizeNursery(n || {});
                    // Debug: Log normalized data
                    console.log('Normalized nursery:', this.nursery);
                    if (this.nursery?.producedPlants) {
                        console.log('Normalized producedPlants:', this.nursery.producedPlants);
                        this.nursery.producedPlants.forEach((p: any, idx: number) => {
                            console.log(`Normalized Plant ${idx} (${p.plantName || 'unnamed'}):`, {
                                uuid: p.uuid,
                                isPriority: p.isPriority,
                                isPriorityType: typeof p.isPriority
                            });
                        });
                    }
                    this.isLoading = false;
                    this.cdr.markForCheck();
                    // Load image if nursery has an image
                    if (this.nursery && this.nursery.imageFileName) {
                        this.loadNurseryImage(this.nursery);
                    }
                    // Reload attachments after nursery is loaded
                    this.loadAttachments();
                    this.zone.runOutsideAngular(() => setTimeout(() => this.safeInitPreviewMap(), 0));
                },
                error: (err) => {
                    this.isLoading = false;
                    this.cdr.markForCheck();
                    console.error('Failed to load nursery', err);
                    this.toast.error('Nursery', 'Failed to load nursery.');
                }
            })
        );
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
                this.cdr.markForCheck();
            };
            reader.readAsDataURL(file);
        }
    }

    uploadImage(): void {
        if (this.selectedImageFile && this.nursery) {
            this.isUploadingImage = true;
            this.cdr.markForCheck();

            this.sub.add(
                this.nurseryService.uploadNurseryImage(this.nursery.uuid, this.selectedImageFile).subscribe({
                    next: (updatedNursery: any) => {
                        this.isUploadingImage = false;
                        this.toast.success('Image Uploaded', 'Nursery image has been updated successfully');
                        this.cancelImageUpload();
                        // Update the nursery with the response data
                        this.nursery = this.normalizeNursery(updatedNursery);
                        // Load the new image
                        if (this.nursery && this.nursery.imageFileName) {
                            this.loadNurseryImage(this.nursery);
                        }
                        // Reload attachments after image upload
                        this.loadAttachments();
                        this.cdr.markForCheck();
                    },
                    error: (error: any) => {
                        this.isUploadingImage = false;
                        this.cdr.markForCheck();
                        console.error('Error uploading image:', error);
                        this.toast.error('Upload Error', 'An error occurred while uploading the image');
                    }
                })
            );
        }
    }

    cancelImageUpload(): void {
        this.showImageUpload = false;
        this.selectedImageFile = null;
        this.imagePreviewUrl = null;
        this.imageUploadForm.reset();
        this.cdr.markForCheck();
    }

    getDisplayImageUrl(): string {
        if (this.nurseryImageBlobUrl) {
            return this.nurseryImageBlobUrl;
        }
        if (this.nursery?.imageUrl) {
            return this.nursery.imageUrl;
        }
        return 'assets/no_image.svg';
    }

    loadNurseryImage(nursery: NurseryVM): void {
        // Clean up previous blob URL to prevent memory leaks
        if (this.nurseryImageBlobUrl) {
            URL.revokeObjectURL(this.nurseryImageBlobUrl);
            this.nurseryImageBlobUrl = null;
        }

        // Only load image if nursery has an image file and  haven't already loaded it
        if (nursery.uuid && nursery.imageFileName && !this.nurseryImageBlobUrl) {
            this.nurseryService.getNurseryImageBlob(nursery.uuid).subscribe({
                next: (blobUrl) => {
                    this.nurseryImageBlobUrl = blobUrl;
                    this.cdr.markForCheck();
                },
                error: (error) => {
                    console.error('NurseryViewComponent: error loading image:', error);
                    console.error('NurseryViewComponent: error details:', error.status, error.statusText);
                    this.nurseryImageBlobUrl = null;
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

    // Helper methods for image properties
    hasImage(): boolean {
        return !!(this.nursery?.imageFileName || this.nursery?.imageUrl);
    }

    getImageFileName(): string {
        return this.nursery?.imageFileName || 'Unknown filename';
    }

    getImageFileType(): string | undefined {
        return this.nursery?.imageFileType;
    }

    getImageFileSize(): number | undefined {
        return this.nursery?.imageFileSize;
    }

    hasImageUrl(): boolean {
        return !!this.nursery?.imageUrl;
    }



    // ----------------- Permissions & actions -----------------
    canEdit(): boolean { return this.hasPermission('ROLE_EDIT_Nursery'); }
    canDelete(): boolean { return this.hasPermission('ROLE_DELETE_Nursery'); }
    canApprove(): boolean {
        return this.hasPermission('ROLE_EDIT_Nursery') ||
            this.hasRole('unit_manager');
    }

    canResubmit(): boolean {
        const status = this.nursery?.approvalStatus?.toLowerCase();
        return this.hasPermission('ROLE_EDIT_Nursery') &&
            (status === 'rejected' || status === 'revision_requested');
    }

    approveNursery(): void {
        if (!this.uuid) return;

        this.confirmationService.promptForInput(
            'Approve Nursery',
            'Please provide approval comments for this nursery.',
            'Approval Comments',
            'Enter your approval comments...'
        ).then((comments) => {
            if (comments) {
                this.sub.add(
                    this.nurseryService.approveNursery(this.uuid, comments)
                        .pipe(switchMap(() => this.nurseryService.getByUuid(this.uuid)))
                        .subscribe({
                            next: (n: any) => {
                                this.nursery = this.normalizeNursery(n || {});
                                this.cdr.markForCheck();
                                this.toast.success('Approved', 'Nursery has been approved successfully.');
                                this.safeInitPreviewMap();
                            },
                            error: (err) => {
                                console.error('Failed to approve nursery:', err);
                                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                                const errorDetails = err?.error?.details || '';
                                this.toast.error('Approval Failed', `Failed to approve nursery: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                            }
                        })
                );
            }
        });
    }

    rejectNursery(): void {
        if (!this.uuid) return;

        this.confirmationService.promptForInput(
            'Reject Nursery',
            'Please provide a reason for rejecting this nursery registration.',
            'Rejection Reason',
            'Enter the reason for rejection...'
        ).then((comments) => {
            if (comments) {
                this.sub.add(
                    this.nurseryService.rejectNursery(this.uuid, comments)
                        .pipe(switchMap(() => this.nurseryService.getByUuid(this.uuid)))
                        .subscribe({
                            next: (n: any) => {
                                this.nursery = this.normalizeNursery(n || {});
                                this.cdr.markForCheck();
                                this.toast.warning('Rejected', 'Nursery registration has been rejected.');
                                this.safeInitPreviewMap();
                            },
                            error: (err) => {
                                console.error('Failed to reject nursery:', err);
                                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                                const errorDetails = err?.error?.details || '';
                                this.toast.error('Rejection Failed', `Failed to reject nursery: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                            }
                        })
                );
            }
        });
    }

    requestRevision(): void {
        if (!this.uuid) return;

        this.confirmationService.promptForInput(
            'Request Revision',
            'Please specify what revisions are needed for this nursery.',
            'Revision Requirements',
            'Enter revision requirements...'
        ).then((comments) => {
            if (comments) {
                this.sub.add(
                    this.nurseryService.requestRevision(this.uuid, comments)
                        .pipe(switchMap(() => this.nurseryService.getByUuid(this.uuid)))
                        .subscribe({
                            next: (n: any) => {
                                this.nursery = this.normalizeNursery(n || {});
                                this.cdr.markForCheck();
                                this.toast.info('Revision Requested', 'Revision has been requested. The owner will be notified.');
                                this.safeInitPreviewMap();
                            },
                            error: (err) => {
                                console.error('Failed to request revision:', err);
                                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                                const errorDetails = err?.error?.details || '';
                                this.toast.error('Request Failed', `Failed to request revision: ${errorMessage}${errorDetails ? ' - ' + errorDetails : ''}`);
                            }
                        })
                );
            }
        });
    }

    resubmitForApproval(): void {
        if (!this.uuid) return;

        this.confirmationService.confirm({
            title: 'Resubmit for Approval',
            message: 'Are you sure you want to resubmit this nursery for approval?',
            confirmText: 'Resubmit',
            cancelText: 'Cancel',
            type: 'info'
        }).then(() => {
            this.sub.add(
                this.nurseryService.updateStatus(this.uuid, 'pending').subscribe({
                    next: (n: any) => {
                        this.toast.success('Resubmitted', 'Nursery has been resubmitted for approval.');
                        this.nursery = this.normalizeNursery(n);
                        this.cdr.markForCheck();
                        this.safeInitPreviewMap();
                    },
                    error: (err) => {
                        console.error('Failed to resubmit nursery:', err);
                        this.toast.error('Resubmission Failed', 'Failed to resubmit nursery. Please try again.');
                    }
                })
            );
        });
    }

    updateStatus(nextStatus?: NurseryStatus): void {
        if (!this.uuid) return;
        const target: NurseryStatus = nextStatus ?? 'APPROVED';
        if (!this.canEdit()) {
            this.toast.error('Access denied', 'You do not have permission to update status.');
            return;
        }
        this.isLoading = true;
        this.cdr.markForCheck();
        try {
            const ok = typeof window.confirm === 'function' ? window.confirm(`Change status to "${target}"?`) : true;
            if (!ok) {
                this.isLoading = false;
                this.cdr.markForCheck();
                return;
            }
        } catch { }
        this.nurseryService.updateStatus(this.uuid, target).subscribe({
            next: (updated: any) => {
                this.nursery = this.normalizeNursery(updated ?? { ...this.nursery, status: target });
                this.isLoading = false;
                this.cdr.markForCheck();
                this.toast.success('Status updated', `Nursery set to ${target}.`);
                this.safeInitPreviewMap();
            },
            error: (err: any) => {
                console.error('Failed to update status', err);
                this.isLoading = false;
                this.cdr.markForCheck();
                this.toast.error('Update failed', 'Could not change nursery status.');
            }
        });
    }

    generateCertificate(): void {
        if (!this.uuid) return;
        this.sub.add(
            this.nurseryService.generateCertificate(this.uuid).subscribe({
                next: (blob: Blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `nursery-certificate-${this.uuid}.pdf`;
                    a.click();
                    URL.revokeObjectURL(url);
                    this.toast.success('Certificate', 'Certificate has been generated.');
                },
                error: () => this.toast.error('Certificate', 'Could not generate certificate.')
            })
        );
    }

    deleteNursery(): void {
        if (!this.uuid) return;
        this.sub.add(
            this.nurseryService.delete(this.uuid).subscribe({
                next: () => { this.toast.success('Deleted', 'Nursery deleted.'); history.back(); },
                error: () => this.toast.error('Delete failed', 'Could not delete nursery.')
            })
        );
    }

    canAddProducedPlant(): boolean {
        try {
            if (!this.nursery) return false;
            return this.canEdit();
        } catch {
            return false;
        }
    }

    get loading(): boolean { return !!this.isLoading; }

    // ----------------- Add-produced-plant helpers -----------------
    cancelAddPlantForm(): void {
        this.showAddPlantForm = false;
        this.editingPlant = null;
        this.isEditMode = false;
        this.selectedVariety = null;
        this.varietySearchTerm = '';
        this.showVarietyDropdown = false;
        this.producedPlantForm.reset({
            plantName: '', plantType: '', plantVariety: '',
            propagationMethod: 'seed', technologyUsed: '',
            availability: 'seasonal', quantity: 0, unit: 'plants',
            seasonalDetails: '', pricePerUnit: null, isPriority: false, varietyUuid: ''
        });
        this.sourceOfPlantingMaterial = [];
        this.packagingForSale = [];
        this.cdr.markForCheck();
    }

    startEditPlant(plant: ProducedPlantVM): void {
        if (!plant) {
            this.toast.error('Edit Error', 'Plant data is missing or invalid');
            return;
        }

        // Always open the modal first
        this.editingPlant = plant;
        this.isEditMode = true;
        this.showAddPlantForm = true;

        // Check for UUID in all possible property names and normalize it
        const plantAny = plant as any;
        const plantUuid = plantAny.uuid || plantAny.id || plantAny.plantUuid || plantAny.plantId || plantAny._uuid || plantAny._id;

        if (plantUuid && !plant.uuid) {
            // Ensure the plant has a uuid property for the rest of the code
            (plant as any).uuid = plantUuid;
        }

        // Log for debugging if UUID is missing (but don't show error toast yet)
        /*    if (!plantUuid) {
                console.warn('Plant object missing UUID:', plant);
                console.log('Available plant properties:', Object.keys(plantAny));
                console.log('Full plant object:', JSON.stringify(plant, null, 2));
            } else {
                console.log('Found plant UUID:', plantUuid);
            }*/

        this.cdr.markForCheck();

        // Populate form with plant data
        this.patchPlantForm(plant);

        // Populate arrays
        this.sourceOfPlantingMaterial = Array.isArray(plant.sourceOfPlantingMaterial)
            ? [...plant.sourceOfPlantingMaterial]
            : [];
        this.packagingForSale = Array.isArray(plant.packagingForSale)
            ? [...plant.packagingForSale]
            : [];

        // Ensure varietyUuid is set and trigger validator to clear errors in edit mode
        if (plant.varietyUuid) {
            this.producedPlantForm.patchValue({ varietyUuid: plant.varietyUuid }, { emitEvent: false });
            // Trigger the form-level validator to run and clear errors
            this.producedPlantForm.updateValueAndValidity({ emitEvent: false });
        }

        this.cdr.markForCheck();
    }

    clonePlant(plant: ProducedPlantVM): void {
        if (!plant) {
            this.toast.error('Clone Error', 'Plant data is missing');
            return;
        }

        // Set to add mode (not edit mode) so it creates a new record
        this.isEditMode = false;
        this.editingPlant = null;
        this.showAddPlantForm = true;

        this.cdr.markForCheck();

        // Populate form with plant data (excluding UUID)
        this.patchPlantForm(plant);

        // Populate arrays
        this.sourceOfPlantingMaterial = Array.isArray(plant.sourceOfPlantingMaterial)
            ? [...plant.sourceOfPlantingMaterial]
            : [];
        this.packagingForSale = Array.isArray(plant.packagingForSale)
            ? [...plant.packagingForSale]
            : [];

        this.cdr.markForCheck();
    }

    isPlantFieldInvalid(ctrl: string): boolean {
        const c = this.producedPlantForm.get(ctrl);
        return !!(c && c.invalid && (c.dirty || c.touched));
    }

    isVarietySelectionInvalid(): boolean {
        const varietyUuidCtrl = this.producedPlantForm.get('varietyUuid');
        const hasError = !!(varietyUuidCtrl?.hasError('varietyRequired') ||
            varietyUuidCtrl?.hasError('varietyNotSelected') ||
            varietyUuidCtrl?.hasError('required'));
        const isTouched = !!(varietyUuidCtrl?.touched || varietyUuidCtrl?.dirty);
        const noSelectionAndTouched = !this.selectedVariety && !!(varietyUuidCtrl?.touched || varietyUuidCtrl?.dirty);
        return !!(hasError && isTouched) || noSelectionAndTouched;
    }

    private markPlantFormGroupTouched(group: FormGroup): void {
        Object.keys(group.controls).forEach(key => {
            const control = group.get(key);
            if (control) {
                control.markAsTouched();
                control.markAsDirty();
                if (control instanceof FormGroup) {
                    this.markPlantFormGroupTouched(control);
                }
            }
        });
    }

    private collectInvalidPlantFields(): string[] {
        const invalidFields: string[] = [];
        Object.keys(this.producedPlantForm.controls).forEach(key => {
            const control = this.producedPlantForm.get(key);
            if (control && control.invalid && (control.dirty || control.touched)) {
                // Special handling for varietyUuid
                if (key === 'varietyUuid') {
                    invalidFields.push('Plant Registry Selection');
                } else {
                    invalidFields.push(this.getPlantFieldLabel(key));
                }
            }
        });
        // Check form-level errors
        if (this.producedPlantForm.errors) {
            if (this.producedPlantForm.errors['varietyRequired'] || this.producedPlantForm.errors['varietyNotSelected']) {
                if (!invalidFields.includes('Plant Registry Selection')) {
                    invalidFields.push('Plant Registry Selection');
                }
            }
        }
        return invalidFields;
    }

    private getPlantFieldLabel(fieldName: string): string {
        const labels: { [key: string]: string } = {
            'plantName': 'Plant Name',
            'plantType': 'Plant Type',
            'plantVariety': 'Plant Variety',
            'propagationMethod': 'Propagation Method',
            'technologyUsed': 'Technology Used',
            'availability': 'Availability',
            'quantity': 'Quantity',
            'unit': 'Unit',
            'seasonalDetails': 'Seasonal Details',
            'pricePerUnit': 'Price per Unit'
        };
        return labels[fieldName] || fieldName;
    }

    canEditPlant(plant: ProducedPlantVM): boolean {
        if (!plant) return false;
        // Check for UUID in various possible property names
        return !!(plant.uuid || (plant as any).id || (plant as any).plantUuid);
    }

    // Helper methods to format enum values for display
    formatEnumDisplay(value: string | undefined): string {
        if (!value) return '';
        return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
    }

    // Helper method to patch the form with plant data
    private patchPlantForm(plant: ProducedPlantVM): void {
        // Normalize enum values to match dropdown options (backend sends uppercase with underscores)
        const normalizedPropagation = plant.propagationMethod ?
            plant.propagationMethod.toUpperCase().replace(/[\s\-]+/g, '_') : '';
        const normalizedTechnology = plant.technologyUsed ?
            plant.technologyUsed.toUpperCase().replace(/[\s\-]+/g, '_') : '';
        const normalizedAvailability = plant.availability ?
            plant.availability.toUpperCase().replace(/[\s\-]+/g, '_') : '';

        // Get unit value - handle both string and object formats
        let unitValue = '';
        if (plant.unit) {
            if (typeof plant.unit === 'string') {
                unitValue = plant.unit;
            } else if (typeof plant.unit === 'object' && (plant.unit as any).unit) {
                unitValue = (plant.unit as any).unit;
            } else if (typeof plant.unit === 'object' && (plant.unit as any).name) {
                unitValue = (plant.unit as any).name;
            }
        }

        // If unitOptions are loaded, verify the unit value exists in the options
        // If not, use the first available option or default to 'plants'
        if (this.unitOptions.length > 0 && unitValue && !this.unitOptions.includes(unitValue)) {
            console.warn(`Unit value "${unitValue}" not found in unitOptions. Available options:`, this.unitOptions);
            // Try to find a case-insensitive match
            const matchedUnit = this.unitOptions.find(opt => opt.toLowerCase() === unitValue.toLowerCase());
            if (matchedUnit) {
                unitValue = matchedUnit;
            } else {
                unitValue = this.unitOptions[0] || 'plants';
            }
        } else if (!unitValue) {
            unitValue = this.unitOptions[0] || 'plants';
        }

        this.producedPlantForm.patchValue({
            plantName: plant.plantName || '',
            plantType: plant.plantType || '',
            plantVariety: plant.plantVariety || '',
            propagationMethod: normalizedPropagation || '',
            technologyUsed: normalizedTechnology || '',
            availability: normalizedAvailability || '',
            quantity: plant.quantity || 0,
            unit: unitValue,
            seasonalDetails: plant.seasonalDetails || '',
            pricePerUnit: plant.pricePerUnit || null,
            isPriority: plant.isPriority || false,
            varietyUuid: plant.varietyUuid || ''
        });

        // Initialize variety selection for edit mode
        this.initializeVarietyForEdit(plant.varietyUuid);
    }

    private initializeVarietyForEdit(varietyUuid?: string): void {
        // Ensure varietyUuid is set in the form - use the value from the plant if provided
        const uuidToSet = varietyUuid || this.editingPlant?.varietyUuid || this.producedPlantForm.get('varietyUuid')?.value;
        if (uuidToSet) {
            this.producedPlantForm.patchValue({ varietyUuid: uuidToSet }, { emitEvent: false });
            console.log('Initializing varietyUuid for edit:', uuidToSet);
        }

        if (!varietyUuid) {
            // If no varietyUuid, show plant name/variety in search field for legacy plants
            const plantName = this.producedPlantForm.get('plantName')?.value || '';
            const plantVariety = this.producedPlantForm.get('plantVariety')?.value || '';
            this.selectedVariety = null;
            this.varietySearchTerm = plantVariety ? `${plantName} - ${plantVariety}` : plantName;
            this.cdr.markForCheck();
            return;
        }

        // If varieties are already loaded, find and set the variety
        if (this.varieties.length > 0) {
            const variety = this.varieties.find(v => v.uuid === varietyUuid);
            if (variety) {
                this.selectedVariety = variety;
                this.varietySearchTerm = variety.varietyName
                    ? `${variety.commonName} - ${variety.varietyName}`
                    : variety.commonName;
                // Ensure varietyUuid is set in form
                this.producedPlantForm.patchValue({ varietyUuid: varietyUuid }, { emitEvent: false });
            } else {
                // Variety not found in loaded list - might be deleted
                // Still show the plant name/variety in the search field
                // But keep varietyUuid in form for saving
                this.selectedVariety = null;
                const plantName = this.producedPlantForm.get('plantName')?.value || '';
                const plantVariety = this.producedPlantForm.get('plantVariety')?.value || '';
                this.varietySearchTerm = plantVariety ? `${plantName} - ${plantVariety}` : plantName;
                // Keep the varietyUuid even if variety not found (might be inactive)
                this.producedPlantForm.patchValue({ varietyUuid: varietyUuid }, { emitEvent: false });
            }
            this.cdr.markForCheck();
        } else {
            // Varieties not loaded yet - use setTimeout to check after a short delay
            // This handles the case where patchPlantForm is called before varieties finish loading
            setTimeout(() => {
                if (this.varieties.length > 0) {
                    this.initializeVarietyForEdit(varietyUuid);
                } else {
                    // If still not loaded, show plant name/variety as fallback
                    // But keep varietyUuid in form
                    const plantName = this.producedPlantForm.get('plantName')?.value || '';
                    const plantVariety = this.producedPlantForm.get('plantVariety')?.value || '';
                    this.varietySearchTerm = plantVariety ? `${plantName} - ${plantVariety}` : plantName;
                    if (varietyUuid) {
                        this.producedPlantForm.patchValue({ varietyUuid: varietyUuid }, { emitEvent: false });
                    }
                    this.cdr.markForCheck();
                }
            }, 200);
        }
    }

    // Custom validator to ensure variety is selected from registry
    private varietySelectionValidator(group: FormGroup): { [key: string]: any } | null {
        const varietyUuid = group.get('varietyUuid')?.value;
        const varietySearchTerm = this.varietySearchTerm;
        const selectedVariety = this.selectedVariety;
        const varietyUuidStr = varietyUuid ? String(varietyUuid).trim() : '';

        // In edit mode, allow saving even without varietyUuid (for legacy plants)
        // Users can update other fields on existing plants
        if (this.isEditMode) {
            // Clear errors on the control - allow legacy plants without varietyUuid
            group.get('varietyUuid')?.setErrors(null);
            return null;
        }

        // For new plants, require variety selection
        // If varietyUuid is empty or no variety is selected, but user typed something
        if ((!varietyUuidStr || !selectedVariety) && varietySearchTerm && varietySearchTerm.trim()) {
            group.get('varietyUuid')?.setErrors({ varietyNotSelected: true });
            return { varietyNotSelected: true };
        }

        // If varietyUuid is required but missing (for new plants)
        if (!varietyUuidStr) {
            group.get('varietyUuid')?.setErrors({ varietyRequired: true });
            return { varietyRequired: true };
        }

        // Clear errors if we have a valid varietyUuid
        group.get('varietyUuid')?.setErrors(null);
        return null;
    }

    onAddPlantSubmit(): void {
        if (!this.uuid) {
            this.toast.error('Error', 'Nursery UUID is missing.');
            return;
        }

        // Validate variety selection - check varietyUuid in form (for edit mode, selectedVariety might be null if variety is inactive)
        let varietyUuid = this.producedPlantForm.get('varietyUuid')?.value;
        let varietyUuidStr = varietyUuid ? String(varietyUuid).trim() : '';

        console.log('=== VALIDATION CHECK ===');
        console.log('isEditMode:', this.isEditMode);
        console.log('Initial varietyUuid from form:', varietyUuidStr);
        console.log('editingPlant:', this.editingPlant);
        console.log('editingPlant.varietyUuid:', this.editingPlant?.varietyUuid);

        // In edit mode, check multiple sources for varietyUuid
        if (this.isEditMode && !varietyUuidStr) {
            varietyUuid = this.editingPlant?.varietyUuid;
            varietyUuidStr = varietyUuid ? String(varietyUuid).trim() : '';
            console.log('After checking editingPlant, varietyUuidStr:', varietyUuidStr);

            // If still not found, check original plant from nursery
            if (!varietyUuidStr && this.editingPlant) {
                const originalPlant = this.nursery?.producedPlants?.find(p =>
                    (p as any).uuid === (this.editingPlant as any).uuid ||
                    (p as any).id === (this.editingPlant as any).id
                );
                varietyUuid = originalPlant?.varietyUuid;
                varietyUuidStr = varietyUuid ? String(varietyUuid).trim() : '';
                console.log('After checking original plant, varietyUuidStr:', varietyUuidStr);
            }

            // If we found it, set it in the form
            if (varietyUuidStr) {
                this.producedPlantForm.patchValue({ varietyUuid: varietyUuidStr }, { emitEvent: false });
                console.log('Set varietyUuid in form to:', varietyUuidStr);
            }
        }

        // In edit mode, if varietyUuid is missing, allow saving anyway (legacy plants)
        // The user can still update other fields even if varietyUuid wasn't set originally
        if (this.isEditMode) {
            if (varietyUuidStr) {
                // Clear any validation errors on varietyUuid and form
                this.producedPlantForm.get('varietyUuid')?.setErrors(null);
                // Clear form-level errors
                const formErrors = this.producedPlantForm.errors;
                if (formErrors) {
                    delete formErrors['varietyRequired'];
                    delete formErrors['varietyNotSelected'];
                    if (Object.keys(formErrors).length === 0) {
                        this.producedPlantForm.setErrors(null);
                    } else {
                        this.producedPlantForm.setErrors(formErrors);
                    }
                }
                // Update validity after clearing errors
                this.producedPlantForm.updateValueAndValidity({ emitEvent: false });
            } else {
                // Legacy plant without varietyUuid - clear validation errors and allow saving
                console.log('Legacy plant detected (no varietyUuid) - allowing save');
                this.producedPlantForm.get('varietyUuid')?.setErrors(null);
                const formErrors = this.producedPlantForm.errors;
                if (formErrors) {
                    delete formErrors['varietyRequired'];
                    delete formErrors['varietyNotSelected'];
                    if (Object.keys(formErrors).length === 0) {
                        this.producedPlantForm.setErrors(null);
                    } else {
                        this.producedPlantForm.setErrors(formErrors);
                    }
                }
                this.producedPlantForm.updateValueAndValidity({ emitEvent: false });
            }
        } else if (!varietyUuidStr) {
            // For new plants, require variety selection
            this.toast.error('Validation Error', 'Please select a plant from the Plant Registry. Type in the search field and select from the dropdown.');
            this.producedPlantForm.get('varietyUuid')?.setErrors({ varietyRequired: true });
            this.cdr.markForCheck();
            return;
        }

        // Mark all fields as touched and dirty to trigger validation display
        this.markPlantFormGroupTouched(this.producedPlantForm);
        this.cdr.detectChanges();

        // Re-check validity after clearing errors (especially important for edit mode)
        if (this.isEditMode) {
            this.producedPlantForm.updateValueAndValidity({ emitEvent: false });
        }

        // Check form validity after marking fields
        if (this.producedPlantForm.invalid) {
            const invalidFields = this.collectInvalidPlantFields();
            const errorMessage = invalidFields.length > 0
                ? `Please fill in the following required fields: ${invalidFields.join(', ')}`
                : 'Please fill in all required fields.';
            this.toast.error('Validation Error', errorMessage);
            return;
        }

        // Build payload - exclude nurseryId as it's in the URL
        const formValue = this.producedPlantForm.value;
        const payload: any = {
            plantName: formValue.plantName,
            plantType: formValue.plantType,
            plantVariety: formValue.plantVariety,
            propagationMethod: formValue.propagationMethod,
            technologyUsed: formValue.technologyUsed,
            availability: formValue.availability,
            unit: formValue.unit,
            sourceOfPlantingMaterial: this.sourceOfPlantingMaterial.slice(),
            packagingForSale: this.packagingForSale.slice(),
            isPriority: formValue.isPriority || false
        };

        // Add varietyUuid if it exists (for both create and update)
        // Check form value first, then editingPlant, then the original plant data
        let varietyUuidValue = formValue.varietyUuid;
        if (!varietyUuidValue || !varietyUuidValue.trim()) {
            varietyUuidValue = this.editingPlant?.varietyUuid;
        }
        // If still not found, check the original plant from the nursery data
        if ((!varietyUuidValue || !varietyUuidValue.trim()) && this.editingPlant) {
            const originalPlant = this.nursery?.producedPlants?.find(p =>
                (p as any).uuid === (this.editingPlant as any).uuid ||
                (p as any).id === (this.editingPlant as any).id
            );
            varietyUuidValue = originalPlant?.varietyUuid;
        }

        if (varietyUuidValue && varietyUuidValue.trim()) {
            payload.varietyUuid = varietyUuidValue.trim();
        }

        // Debug logging
        console.log('=== PLANT FORM SUBMISSION DEBUG ===');
        console.log('Edit mode:', this.isEditMode);
        console.log('Form value varietyUuid:', formValue.varietyUuid);
        console.log('Editing plant varietyUuid:', this.editingPlant?.varietyUuid);
        console.log('Final varietyUuid value:', varietyUuidValue);
        console.log('Payload varietyUuid:', payload.varietyUuid);
        console.log('Full payload:', JSON.stringify(payload, null, 2));
        console.log('===================================');

        // Add optional fields only if they have values
        if (formValue.seasonalDetails) {
            payload.seasonalDetails = formValue.seasonalDetails;
        }
        if (formValue.quantity != null && formValue.quantity !== '') {
            payload.quantity = formValue.quantity;
        }
        if (formValue.pricePerUnit != null && formValue.pricePerUnit !== '') {
            payload.pricePerUnit = formValue.pricePerUnit;
        }

        this.isSubmittingPlant = true;
        this.cdr.markForCheck();

        if (this.isEditMode && this.editingPlant) {
            // Check for UUID in all possible property names
            const plant = this.editingPlant as any;
            const uuidToUse = plant.uuid || plant.id || plant.plantUuid || plant.plantId || plant._uuid || plant._id;

            if (!uuidToUse) {
                console.error('Plant object missing UUID:', this.editingPlant);
                this.toast.error(
                    'Cannot Update Plant',
                    'This plant does not have a UUID. Plants without UUIDs cannot be updated. Please contact support or delete and recreate the plant.'
                );
                this.isSubmittingPlant = false;
                this.cdr.markForCheck();
                return;
            }

            // Update existing plant
            this.sub.add(
                this.nurseryService.updateProducedPlant(this.uuid, uuidToUse, payload).subscribe({
                    next: (response: any) => {
                        this.isSubmittingPlant = false;
                        this.cdr.markForCheck();
                        // Debug logging
                        console.log('Plant update response:', response);
                        console.log('Payload sent:', payload);
                        this.toast.success('Plant updated', 'Produced plant updated successfully.');
                        this.cancelAddPlantForm();
                        this.loadNursery(this.uuid);
                    },
                    error: (err) => {
                        console.error('Error updating plant:', err);
                        console.error('Error response:', err.error);
                        this.isSubmittingPlant = false;
                        this.cdr.markForCheck();
                        const errorMsg = err.error?.error || err.error?.message || 'Could not update plant. Check console for details.';
                        this.toast.error('Update failed', errorMsg);
                    }
                })
            );
        } else {
            // Add new plant
            this.sub.add(
                this.nurseryService.addProducedPlant(this.uuid, payload).subscribe({
                    next: () => {
                        this.isSubmittingPlant = false;
                        this.cdr.markForCheck();
                        this.toast.success('Plant added', 'Produced plant added.');
                        this.cancelAddPlantForm();
                        this.loadNursery(this.uuid);
                    },
                    error: () => {
                        this.isSubmittingPlant = false;
                        this.cdr.markForCheck();
                        this.toast.error('Add failed', 'Could not add plant.');
                    }
                })
            );
        }
    }

    addSourceOfPlantingMaterial(v: string): void {
        const val = (v || '').trim();
        if (!val) return;
        if (!this.sourceOfPlantingMaterial.includes(val)) this.sourceOfPlantingMaterial.push(val);
    }
    removeSourceOfPlantingMaterial(i: number): void { this.sourceOfPlantingMaterial.splice(i, 1); }

    addPackagingForSale(v: string): void {
        const val = (v || '').trim();
        if (!val) return;
        if (!this.packagingForSale.includes(val)) this.packagingForSale.push(val);
    }
    removePackagingForSale(i: number): void { this.packagingForSale.splice(i, 1); }

    togglePlantActive(plant: ProducedPlantVM): void {
        if (!plant || !plant.uuid || !this.uuid) {
            this.toast.error('Toggle Error', 'Plant data is missing or invalid');
            return;
        }

        const newActiveState = !plant.isActive;
        const payload = { isActive: newActiveState };

        this.sub.add(
            this.nurseryService.updateProducedPlant(this.uuid, plant.uuid, payload).subscribe({
                next: () => {
                    this.toast.success(
                        'Status updated',
                        `Plant ${newActiveState ? 'activated' : 'deactivated'} successfully.`
                    );
                    this.loadNursery(this.uuid);
                },
                error: () => {
                    this.toast.error('Update failed', 'Could not update plant status.');
                }
            })
        );
    }

    deletePlant(plant: ProducedPlantVM): void {
        if (!plant || !plant.uuid || !this.uuid) {
            this.toast.error('Delete Error', 'Plant data is missing or invalid');
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${plant.plantName || 'this plant'}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        this.sub.add(
            this.nurseryService.removeProducedPlant(this.uuid, plant.uuid).subscribe({
                next: () => {
                    this.toast.success('Plant deleted', 'Produced plant removed successfully.');
                    this.loadNursery(this.uuid);
                },
                error: () => {
                    this.toast.error('Delete failed', 'Could not delete plant.');
                }
            })
        );
    }

    // ----------------- Misc helpers used in template -----------------
    getTotalPlantsCount(): number {
        const plants: ProducedPlantVM[] = this.nursery?.producedPlants ?? [];
        return plants
            .map((p: ProducedPlantVM) => p.quantity ?? 0)
            .reduce((a: number, b: number) => a + b, 0);
    }

    isValidCoordinates(gps: any): boolean {
        if (!gps) return false;
        const lat = gps.lat ?? gps.latitude;
        const lng = gps.lng ?? gps.longitude;
        return typeof lat === 'number' && typeof lng === 'number' &&
            !isNaN(lat) && !isNaN(lng) &&
            lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    // ----------------- private permission helpers -----------------
    private hasPermission(code: string): boolean {
        const anyAuth = this.auth as any;
        return typeof anyAuth?.hasPermission === 'function' ? !!anyAuth.hasPermission(code) : true;
        // default true so local dev doesn’t block UI if auth service is stubbed
    }
    private hasRole(role: string): boolean {
        const anyAuth = this.auth as any;
        return typeof anyAuth?.hasRole === 'function' ? !!anyAuth.hasRole(role) : false;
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
        try { google.maps.event.trigger(this.previewMap, 'resize'); } catch { }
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
        this.cdr.markForCheck();
        // Wait a bit for the modal to render, then initialize map
        setTimeout(() => {
            // Check if Google Maps is loaded, if not wait a bit more
            if (typeof google !== 'undefined' && google.maps) {
                this.initPickerMap();
            } else {
                // Retry after a short delay
                setTimeout(() => this.initPickerMap(), 200);
            }
        }, 100);
    }
    cancelLocationPicker(): void {
        this.isPickingLocation = false;
        this.draftLatLng = null;
        this.cdr.markForCheck();
    }

    private initPickerMap(): void {
        const el = document.getElementById('mapPicker');
        if (!el) {
            console.warn('Map picker element not found');
            return;
        }
        if (typeof google === 'undefined' || !google.maps) {
            console.warn('Google Maps not loaded yet');
            // Retry after a short delay
            setTimeout(() => this.initPickerMap(), 200);
            return;
        }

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

        // Trigger resize to ensure map renders properly
        setTimeout(() => {
            try {
                google.maps.event.trigger(this.pickerMap, 'resize');
            } catch (e) {
                console.warn('Failed to trigger map resize', e);
            }
        }, 100);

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
        if (!this.nursery?.uuid || !this.draftLatLng) return;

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

        this.nurseryService.updateLocation(this.nursery.uuid, payload).subscribe({
            next: () => {
                const anyAg: any = this.nursery;

                if (anyAg.gpsCoordinates) {
                    anyAg.gpsCoordinates.latitude = lat;
                    anyAg.gpsCoordinates.longitude = lng;
                } else {
                    anyAg.gps = { lat, lng };
                }

                if (addr) anyAg.address = addr;

                this.isPickingLocation = false;
                this.cdr.markForCheck();
                this.toast.success('Location Updated', 'Map location saved');

                this.previewTries = 0;
                setTimeout(() => this.safeInitPreviewMap(), 100);
            },
            error: () => {
                this.error = 'Failed to update location';
                this.cdr.markForCheck();
                this.toast.error('Location Update Failed', 'Unable to update location');
            },
        });
    }

    // ============================================================
    // Coordinate helpers (support gpsCoordinates or legacy gps)
    // ============================================================
    get lat(): number | null {
        const a: any = this.nursery;
        const v = a?.gpsCoordinates?.latitude ?? a?.gps?.lat;
        return typeof v === 'number' ? v : null;
    }
    get lng(): number | null {
        const a: any = this.nursery;
        const v = a?.gpsCoordinates?.longitude ?? a?.gps?.lng;
        return typeof v === 'number' ? v : null;
    }
    hasCoords(): boolean {
        return this.lat !== null && this.lng !== null;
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

    getApprovalStatusTitle(): string {
        if (!this.nursery?.approvalStatus) return '';
        const status = this.nursery.approvalStatus.toLowerCase();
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
        if (!this.nursery?.approvalStatus) return '';
        const status = this.nursery.approvalStatus.toLowerCase();
        switch (status) {
            case 'approved':
                return 'This nursery has been approved and is active in the system.';
            case 'pending':
                return 'This nursery is awaiting review and approval.';
            case 'rejected':
                return 'This nursery registration has been rejected.';
            case 'revision_requested':
                return 'This nursery requires revisions before approval can be granted.';
            default:
                return '';
        }
    }

    // ----------------- Attachment Methods -----------------
    loadAttachments(): void {
        if (!this.uuid) {
            console.warn('No nursery UUID found, skipping attachment load.');
            return;
        }

        // Prevent multiple simultaneous loads
        if (this.isLoadingAttachments) {
            return;
        }

        this.isLoadingAttachments = true;

        this.sub.add(
            this.nurseryService.getAttachments(this.uuid).subscribe({
                next: (res: any[]) => {
                    // Default attachments without type to SUPPORT_DOCUMENT for backward compatibility
                    this.attachments = (res || []).map(att => ({
                        ...att,
                        attachmentType: att.attachmentType || att.type || 'SUPPORT_DOCUMENT'
                    }));

                    // Add nursery image as an IMAGE attachment if it exists
                    if (this.nursery?.imageFileName || this.nursery?.imageUrl) {
                        const imageAttachment = {
                            uuid: this.uuid + '_image',
                            fileName: this.nursery.imageFileName || 'nursery-image',
                            fileType: this.nursery.imageFileType || 'image/jpeg',
                            attachmentType: 'IMAGE',
                            url: this.nursery.imageUrl,
                            isNurseryImage: true // Flag to identify the main image
                        };
                        // Only add if not already in attachments
                        if (!this.attachments.find(a => a.isNurseryImage)) {
                            this.attachments.unshift(imageAttachment);
                        }
                    }

                    // Update cached filtered lists
                    this.updateFilteredAttachments();
                    // Clear URL cache when loading new attachments to allow fresh attempts
                    this.attachmentUrlCache.clear();
                    // Keep failed attachments set to prevent retrying known failures
                    this.isLoadingAttachments = false;
                    this.cdr.markForCheck();
                },
                error: (err) => {
                    console.error('Nursery attachment load failed:', err);
                    this.isLoadingAttachments = false;
                    this.cdr.markForCheck();
                },
            })
        );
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
        this.cdr.markForCheck();
    }

    onAttachmentSelected(event: any): void {
        const file: File = event.target.files?.[0];
        if (!file || !this.uuid) return;

        this.isUploading = true;
        this.cdr.markForCheck();

        this.sub.add(
            this.nurseryService.uploadAttachment(this.uuid, file, this.selectedAttachmentType).subscribe({
                next: () => {
                    this.isUploading = false;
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
                    this.cdr.markForCheck();
                },
                error: (err) => {
                    this.isUploading = false;
                    console.error('Upload failed', err);
                    this.toast.error('Upload Failed', file.name);
                    // Reset file input on error too
                    if (event.target) {
                        event.target.value = '';
                    }
                    this.cdr.markForCheck();
                },
            })
        );
    }

    async deleteAttachment(att: any): Promise<void> {
        const fileName = att.fileName || att.title || 'this file';
        const confirmed = await this.confirmationService.confirmDelete(fileName);

        if (!confirmed) return;

        this.sub.add(
            this.nurseryService.deleteAttachment(att.uuid).subscribe({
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
                    this.cdr.markForCheck();
                },
                error: (err) => {
                    console.error('Delete failed', err);
                    this.toast.error('Delete Failed', att.fileName || 'File');
                    this.cdr.markForCheck();
                },
            })
        );
    }

    downloadAttachment(att: any): void {
        // Determine if it's an image or other file type
        const isImage = att.fileType?.startsWith('image/') ||
            (att.fileName && /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i.test(att.fileName));

        // Use appropriate service method to fetch blob
        const blobObservable = isImage
            ? this.nurseryService.getAttachmentImageBlob(att.uuid)
            : this.nurseryService.getAttachmentFileBlob(att.uuid);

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

    getAttachmentPreviewUrl(att: any): string {
        return this.nurseryService.getAttachmentPreviewUrl(att);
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
            // Handle nursery main image
            if (att.isNurseryImage) {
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
                this.nurseryService.getAttachmentFileBlob(att.uuid).subscribe({
                    next: (blobUrl) => {
                        this.attachmentBlobCache.set(cacheKey, blobUrl);
                        this.cdr.markForCheck();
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
                this.nurseryService.getAttachmentImageBlob(att.uuid).subscribe({
                    next: (blobUrl) => {
                        this.attachmentBlobCache.set(cacheKey, blobUrl);
                        this.cdr.markForCheck();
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

    openPreview(att: any): void {
        this.selectedAttachment = att;
        this.showPreviewModal = true;
        this.cdr.markForCheck();
    }

    closePreview(): void {
        this.showPreviewModal = false;
        this.selectedAttachment = null;
        this.cdr.markForCheck();
    }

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

        // Extract attachment UUID from src if possible
        const src = img.src || '';
        const uuidMatch = src.match(/nursery-attachments\/([^\/]+)/);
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

    /**
     * Helper to check if a plant is priority (handles boolean, string, or number)
     */
    public isPriorityPlant(plant: ProducedPlantVM): boolean {
        const priority = plant.isPriority as any;
        return priority === true || priority === 'true' || priority === 1;
    }

    /**
     * Sort plants: priority first, then by plant name for consistent organization
     */
    private sortProducedPlants(plants: ProducedPlantVM[]): ProducedPlantVM[] {
        if (!plants || !Array.isArray(plants)) {
            return [];
        }
        return [...plants].sort((a, b) => {
            // First sort by priority (priority plants first)
            const aPriority = this.isPriorityPlant(a) ? 1 : 0;
            const bPriority = this.isPriorityPlant(b) ? 1 : 0;
            if (bPriority !== aPriority) {
                return bPriority - aPriority;
            }
            // If same priority, sort alphabetically by plant name for consistency
            const aName = (a.plantName || '').toLowerCase();
            const bName = (b.plantName || '').toLowerCase();
            return aName.localeCompare(bName);
        });
    }

    public getSortedProducedPlants(): ProducedPlantVM[] {
        if (!this.nursery?.producedPlants || !Array.isArray(this.nursery.producedPlants)) {
            return [];
        }
        return this.sortProducedPlants(this.nursery.producedPlants);
    }

}
