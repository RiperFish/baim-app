import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe, TitleCasePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, ParamMap, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
    selector: 'app-product-view',
    standalone: true,
    imports: [CommonModule, RouterModule, TitleCasePipe, DatePipe, DecimalPipe, ReactiveFormsModule],
    templateUrl: './product-view.component.html',
    styleUrls: ['./product-view.component.css']
})
export class ProductViewComponent implements OnInit, OnDestroy {
    product?: Product;
    loading = false;
    error?: string;

    // Image upload properties
    showImageUpload = false;
    imageUploadForm!: FormGroup;
    isUploadingImage = false;
    selectedImageFile: File | null = null;
    imagePreviewUrl: string | null = null;
    productImageBlobUrl: string | null = null;

    private sub?: Subscription;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private productSvc: ProductService,
        private fb: FormBuilder,
        private toast: ToastService,
        private auth: AuthService
    ) {}

    ngOnInit(): void {
        this.imageUploadForm = this.fb.group({
            imageFile: [null]
        });

        this.sub = this.route.paramMap.subscribe((pm: ParamMap) => {
            const uuid = pm.get('uuid');
            if (!uuid) { this.error = 'Missing product id'; return; }
            this.fetch(uuid);
        });
    }

    ngOnDestroy(): void {
        this.sub?.unsubscribe();
        // Clean up blob URL to prevent memory leaks
        if (this.productImageBlobUrl) {
            URL.revokeObjectURL(this.productImageBlobUrl);
        }
    }

    private fetch(uuid: string): void {
        this.loading = true;
        this.error = undefined;
        this.product = undefined;

        this.productSvc.getProductById(uuid).subscribe({
            next: (p: Product | undefined) => {
                if (p) {
                    this.product = p;
                    // Load image if product has an image
                    if (p.imageFileName) {
                        this.loadProductImage(p);
                    }
                } else {
                    this.error = 'Product not found';
                }
            },
            error: () => this.error = 'Could not load product',
            complete: () => (this.loading = false)
        });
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
            };
            reader.readAsDataURL(file);
        }
    }

    uploadImage(): void {
        if (this.selectedImageFile && this.product) {
            this.isUploadingImage = true;
            
            this.sub?.add(
                this.productSvc.uploadProductImage(this.product.uuid, this.selectedImageFile).subscribe({
                    next: (updatedProduct: Product) => {
                        this.isUploadingImage = false;
                        this.toast.success('Image Uploaded', 'Product image has been updated successfully');
                        this.cancelImageUpload();
                        // Update the product with the response data
                        this.product = updatedProduct;
                        // Load the new image
                        if (this.product.imageFileName) {
                            this.loadProductImage(this.product);
                        }
                    },
                    error: (error: any) => {
                        this.isUploadingImage = false;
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
    }

    getDisplayImageUrl(): string {
        if (this.productImageBlobUrl) {
            return this.productImageBlobUrl;
        }
        if (this.product?.imageUrl) {
            return this.product.imageUrl;
        }
        return 'assets/no_image.svg';
    }

    loadProductImage(product: Product): void {
        // Clean up previous blob URL to prevent memory leaks
        if (this.productImageBlobUrl) {
            URL.revokeObjectURL(this.productImageBlobUrl);
            this.productImageBlobUrl = null;
        }
        
        // Only load image if product has an image file and  haven't already loaded it
        if (product.uuid && product.imageFileName && !this.productImageBlobUrl) {
            this.productSvc.getProductImageBlob(product.uuid).subscribe({
                next: (blobUrl) => {
                    this.productImageBlobUrl = blobUrl;
                },
                error: (error) => {
                    console.error('ProductViewComponent: error loading image:', error);
                    console.error('ProductViewComponent: error details:', error.status, error.statusText);
                    this.productImageBlobUrl = null;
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
        return !!(this.product?.imageFileName || this.product?.imageUrl);
    }

    hasImageUrl(): boolean {
        return !!this.product?.imageUrl;
    }

    getImageFileName(): string {
        return this.product?.imageFileName || 'Unknown filename';
    }

    getImageFileType(): string | undefined {
        return this.product?.imageFileType;
    }

    getImageFileSize(): number | undefined {
        return this.product?.imageFileSize;
    }

    canEdit(): boolean {
        return this.auth.hasPermission('ROLE_EDIT_Product');
    }

    backToList(): void {
        this.router.navigate(['/products/list']);
    }

    editProduct(uuid: string): void {
        this.router.navigate(['/products/edit', uuid]);
    }
}
