import { Component, Input, OnChanges, SimpleChanges, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { AgroprocessorService } from '../../services/agroprocessor.service';
import { Product, AgroprocessorProduct, LinkProductRequest } from '../../models/product.model';

@Component({
    selector: 'app-agroprocessor-products',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './agroprocessor-products.component.html',
    styleUrls: ['./agroprocessor-products.component.css']
})
export class AgroprocessorProductsComponent implements OnInit, OnChanges {
    /** UUID of the agroprocessor (required by API) */
    @Input() agroprocessorUuid!: string;
    /** When true, hide create/delete actions */
    @Input() readonly = false;

    /** Linked variants for this agroprocessor */
    linkedProducts: AgroprocessorProduct[] = [];
    /** Generic products to choose from when linking */
    availableProducts: Product[] = [];

    /** UI state */
    showLinkForm = false;
    submitting = false;

    /** Select options (align with backend enums/names) */
    timeframes: string[] = ['PER_DAY', 'PER_WEEK', 'PER_MONTH', 'PER_YEAR'];
    shelfLifeUnits: string[] = ['days', 'weeks', 'months', 'years'];
    units: string[] = ['ml', 'L', 'g', 'kg', 'oz', 'lb', 'unit'];
    packagingMaterials: { key: string; label: string }[] = [];

    /** FormBuilder via inject() so it's available for property initializers */
    private fb = inject(FormBuilder);
    showHelp = false;

    /** Link form (variant-level details) */
    linkForm: FormGroup = this.fb.group({
        productUuid: [null, Validators.required],

        productionCapacity: [null, [Validators.required, Validators.min(0)]],
        productionUnit: [null, Validators.required],
        productionTimeframe: [null, Validators.required],
        pricePerUnit: [null], // optional

        // These are strings in the UI; convert to string[] in payload
        rawMaterials: [null],
        targetMarkets: [null],

        // Specification (optional)
        size: [null],
        unit: [null],
        packagingMaterial: [null],
        shelfLife: [null],
        shelfLifeUnit: [null],
        storageConditions: [null],

        // Nutrition (optional)
        servingSize: [null],
        calories: [null],
        protein: [null],
        fat: [null],
        carbohydrates: [null],
        sodium: [null]
    });

    constructor(
        private products: ProductService,
        private toast: ToastService,
        private confirm: ConfirmationService,
        private agroSvc: AgroprocessorService
    ) {}

    ngOnInit(): void {
        this.loadPackagingMaterials();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['agroprocessorUuid']?.currentValue) {
            this.reload();
        }
    }

    private loadPackagingMaterials(): void {
        this.agroSvc.getLookups().subscribe({
            next: (lookups: any) => {
                if (lookups && lookups.packagingMaterials) {
                    this.packagingMaterials = lookups.packagingMaterials;
                }
            },
            error: (err) => {
                console.error('Failed to load packaging materials:', err);
                // Keep empty array if backend fails - no hardcoded fallback
                this.packagingMaterials = [];
            }
        });
    }

    canCreateProduct(): boolean {
        return !this.readonly;
    }

    private reload() {
        if (!this.agroprocessorUuid) return;

        this.products.getProductsByAgroprocessor(this.agroprocessorUuid)
            .subscribe((list) => (this.linkedProducts = list || []));

        this.products.getAllProducts()
            .subscribe((list) => (this.availableProducts = list || []));
    }

    isFieldInvalid(ctrl: string): boolean {
        const c = this.linkForm.get(ctrl);
        return !!(c && c.invalid && (c.dirty || c.touched));
    }

    openLinkForm() { this.showLinkForm = true; }
    cancelLinkForm() { this.showLinkForm = false; this.linkForm.reset(); }

    /** Convert comma/semicolon separated text (or array) to string[] */
    private toList(value: unknown): string[] {
        if (!value) return [];
        if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        if (typeof value === 'string') {
            return value.split(/[;,]+/).map(s => s.trim()).filter(Boolean);
        }
        return [];
    }

    submitLinkForm() {
        if (!this.agroprocessorUuid) return;
        if (this.linkForm.invalid) { this.linkForm.markAllAsTouched(); return; }

        const v = this.linkForm.value;

        const payload: LinkProductRequest = {
            agroprocessorUuid: this.agroprocessorUuid,
            productUuid: v.productUuid,

            // String[] in the model — convert here
            rawMaterials: this.toList(v.rawMaterials),
            targetMarkets: this.toList(v.targetMarkets),

            productSpecification: {
                size: v.size ?? undefined,
                unit: v.unit ?? undefined,
                packagingMaterial: v.packagingMaterial ?? undefined,
                shelfLife: v.shelfLife ?? undefined,
                shelfLifeUnit: v.shelfLifeUnit ?? undefined,
                storageConditions: v.storageConditions ?? undefined,
                nutritionalInfo: {
                    servingSize: v.servingSize ?? undefined,
                    calories: v.calories ?? undefined,
                    protein: v.protein ?? undefined,
                    fat: v.fat ?? undefined,
                    carbohydrates: v.carbohydrates ?? undefined,
                    sodium: v.sodium ?? undefined
                }
            },

            productionCapacity: v.productionCapacity!,
            productionUnit: v.productionUnit!,
            productionTimeframe: v.productionTimeframe!,
            pricePerUnit: v.pricePerUnit ?? undefined
        };

        this.submitting = true;
        this.products.linkProductToAgroprocessor(payload).subscribe({
            next: (ap) => {
                this.toast.success('Linked', 'Product linked to agroprocessor');
                this.linkedProducts = [ap, ...this.linkedProducts];
                this.cancelLinkForm();
            },
            error: (e) => { console.error(e); this.toast.error('Failed', 'Could not link product'); },
            complete: () => (this.submitting = false)
        });
    }

    async unlinkProduct(linkUuid: string, label?: string) {
        const ok = await this.confirm.confirmDelete(label ?? 'product link');
        if (!ok) return;

        this.products.unlinkProduct(linkUuid).subscribe({
            next: () => {
                this.toast.success('Deleted', 'Link removed');
                this.linkedProducts = this.linkedProducts.filter((p) => p.uuid !== linkUuid);
            },
            error: (e) => { console.error(e); this.toast.error('Failed', 'Could not delete link'); }
        });
    }

    toggleHelp(): void {
        this.showHelp = !this.showHelp;
    }
}
