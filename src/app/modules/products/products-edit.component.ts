import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    ReactiveFormsModule,
    FormBuilder,
    FormGroup,
    Validators
} from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';

import { ProductService } from '../../services/product.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
    selector: 'app-products-edit',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterModule],
    templateUrl: './products-edit.component.html',
    styleUrls: ['./products-edit.component.css']
})
export class ProductsEditComponent implements OnInit, OnDestroy {
    productForm: FormGroup;
    isEditMode = false;
    isSubmitting = false;
    productUuid: string | null = null;

    // Lookup options
    categoryOptions: { key: string; label: string }[] = [];
    typeOptions: { key: string; label: string }[] = [];
    statusOptions: { key: string; label: string }[] = [];

    private sub = new Subscription();

    constructor(
        private fb: FormBuilder,
        private router: Router,
        private route: ActivatedRoute,
        private productService: ProductService,
        private toast: ToastService,
        private auth: AuthService,
        private cd: ChangeDetectorRef
    ) {
        this.productForm = this.createForm();
    }

    private createForm(): FormGroup {
        return this.fb.group({
            name: ['', [Validators.required, Validators.minLength(2)]],
            productCode: [''],
            hsCode: [''],
            category: [null, Validators.required],
            productType: [null, Validators.required],
            status: ['active', Validators.required],
            description: ['']
        });
    }

    async ngOnInit(): Promise<void> {
        this.sub.add(
            this.route.paramMap.subscribe(async params => {
                this.productUuid = params.get('uuid');
                this.isEditMode = !!this.productUuid;

                // Permissions
                if (this.isEditMode && !this.canEditProduct()) {
                    this.toast.error('Access Denied', 'You do not have permission to edit products.');
                    this.router.navigate(['/products/list']);
                    return;
                }
                if (!this.isEditMode && !this.canCreateProduct()) {
                    this.toast.error('Access Denied', 'You do not have permission to create products.');
                    this.router.navigate(['/products/list']);
                    return;
                }

                try {
                    await this.loadLookups();

                    if (this.isEditMode && this.productUuid) {
                        this.loadProduct(this.productUuid);
                    }
                } catch (e) {
                    console.error('Error initializing form:', e);
                    this.toast.error('Error', 'Unable to load product form.');
                }
            })
        );
    }

    private async loadLookups(): Promise<void> {
        try {
            const lookups = await firstValueFrom(this.productService.getLookups());
            this.categoryOptions = lookups.categories;
            this.typeOptions = lookups.types;
            this.statusOptions = lookups.statuses;
        } catch (e) {
            console.error('Failed to load lookups', e);
            this.toast.error('Error', 'Unable to load product lookup data.');
        }
    }

    private loadProduct(uuid: string): void {
        this.sub.add(
            this.productService.getProductById(uuid).subscribe({
                next: product => {
                    if (product) {
                        // Find matching category from lookup options
                        let categoryValue: string | null = null;
                        if (product.category) {
                            const categoryStr = String(product.category).trim();
                            const matchingCategory = this.categoryOptions.find(
                                opt => 
                                    opt.key?.toUpperCase() === categoryStr.toUpperCase() ||
                                    opt.label?.toUpperCase() === categoryStr.toUpperCase()
                            );
                            if (matchingCategory) {
                                categoryValue = matchingCategory.key;
                            } else {
                                // If no match found, try using the raw value
                                categoryValue = categoryStr;
                            }
                        }

                        // Find matching productType from lookup options
                        let productTypeValue: string | null = null;
                        if (product.productType) {
                            const productTypeStr = String(product.productType).trim();
                            const matchingType = this.typeOptions.find(
                                opt => 
                                    opt.key?.toUpperCase() === productTypeStr.toUpperCase() ||
                                    opt.label?.toUpperCase() === productTypeStr.toUpperCase()
                            );
                            if (matchingType) {
                                productTypeValue = matchingType.key;
                            } else {
                                // If no match found, try using the raw value
                                productTypeValue = productTypeStr;
                            }
                        }

                        // Find matching status from lookup options
                        let statusValue: string = 'active';
                        if (product.status) {
                            const statusStr = String(product.status).trim().toLowerCase();
                            const matchingStatus = this.statusOptions.find(
                                opt => 
                                    opt.key?.toLowerCase() === statusStr ||
                                    opt.label?.toLowerCase() === statusStr
                            );
                            if (matchingStatus) {
                                statusValue = matchingStatus.key;
                            } else {
                                statusValue = statusStr;
                            }
                        }

                        this.productForm.patchValue({
                            name: product.productName ?? '',
                            productCode: product.productCode ?? '',
                            hsCode: product.hsCode ?? '',
                            category: categoryValue,
                            productType: productTypeValue,
                            status: statusValue,
                            description: product.description ?? ''
                        });
                    }
                },
                error: err => {
                    console.error('Failed to load product', err);
                    this.toast.error('Error', 'Unable to load product details.');
                }
            })
        );
    }

    onSubmit(): void {

        // Always mark all fields as touched first
        this.productForm.markAllAsTouched();
        this.markFormGroupTouched(this.productForm);
        
        if (this.productForm.invalid) {
            // Force change detection to ensure validation highlighting appears
            this.cd.detectChanges();
            
            // Log each control's state
            Object.keys(this.productForm.controls).forEach(key => {
                const control = this.productForm.get(key);
                if (control) {
                    const isInvalid = control.invalid;
                    const isTouched = control.touched;
                    const isDirty = control.dirty;
                }
            });
            
            // Count and list missing required fields
            const missingFields: string[] = [];
            this.collectInvalidFields(this.productForm, missingFields);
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

        this.isSubmitting = true;
        const data = this.productForm.value;

        const payload = {
            productName: data.name,
            productCode: data.productCode,
            hsCode: data.hsCode,
            category: data.category,
            productType: data.productType,
            description: data.description,
            status: data.status
        };

        const request$ = this.isEditMode && this.productUuid
            ? this.productService.updateProduct(this.productUuid, payload)
            : this.productService.createProduct(payload);

        this.sub.add(
            request$.subscribe({
                next: product => {
                    this.toast.success(
                        'Success',
                        this.isEditMode ? 'Product updated successfully.' : 'Product created successfully.'
                    );
                    this.router.navigate(['/products/view', product.uuid || this.productUuid]);
                },
                error: err => {
                    console.error('Error saving product', err);
                    this.toast.error('Error', 'Unable to save product.');
                },
                complete: () => (this.isSubmitting = false)
            })
        );
    }

    goBack(): void {
        this.router.navigate(['/products/list']);
    }

    goBackToView(): void {
        if (this.productUuid) {
            this.router.navigate(['/products/view', this.productUuid]);
        } else {
            this.goBack();
        }
    }

    canCreateProduct(): boolean {
        return this.auth.hasRole('ROLE_CREATE_Product');
    }

    canEditProduct(): boolean {
        return this.auth.hasRole('ROLE_EDIT_Product');
    }

    canSaveProduct(): boolean {
        return this.canCreateProduct() || this.canEditProduct();
    }

    // Helper method to check if a field is invalid and should show error
    isFieldInvalid(fieldPath: string): boolean {
        if (!this.productForm) return false;
        const control = this.productForm.get(fieldPath);
        if (!control) {
            console.warn(`Control not found: ${fieldPath}`);
            return false;
        }
        const result = control.invalid && (control.touched || control.dirty);
        /*if (result) {
            console.log(`Field ${fieldPath} is invalid: touched=${control.touched}, dirty=${control.dirty}, invalid=${control.invalid}`);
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
            'name': 'Product Name',
            'category': 'Category',
            'productType': 'Type',
            'status': 'Status'
        };
        return labels[fieldName] || fieldName;
    }

    ngOnDestroy(): void {
        this.sub.unsubscribe();
    }
}
