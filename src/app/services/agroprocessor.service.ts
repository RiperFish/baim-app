import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from './api-client.service';
import { Agroprocessor } from '../models/agroprocessor.model';
import { AgroprocessorProductDto } from '../models/agroprocessor-product.model';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import jsPDF from 'jspdf';


// Keep backward compatibility with all dashboard, list, and report views
export interface AgroprocessorMinimal {
    uuid: string;
    nameOfAgroprocessor: string;
    registrationNumber?: string;
    businessSize?: string;
    contactPerson?: string;
    district?: string;
    approvalStatus?: string;
    status?: string;
    createdDate?: string | Date;
    processingCapacityPerProduct?: { capacity?: number; productName?: string; unit?: string }[];
}

// Match the shape used by components (keep `name` instead of `keyword`)
export interface AgroprocessorSearchFilters {
    name?: string;
    district?: string;
    businessSize?: string;
    status?: string;
    approvalStatus?: string;
    startDate?: string;
    endDate?: string;
}

@Injectable({ providedIn: 'root' })
export class AgroprocessorService {
    private readonly base = 'agroprocessors';

    constructor(private api: ApiClient) {}

    // -----------------------------------------------------
    // CRUD
    // -----------------------------------------------------

    getAllAgroprocessors(): Observable<Agroprocessor[]> {
        return this.api.get<any>(this.base).pipe(
            map(res => {
                if (Array.isArray(res)) {
                    return res;
                }
                if (res?.content && Array.isArray(res.content)) {
                    return res.content;
                }
                return [];
            })
        );
    }

    getAll(): Observable<Agroprocessor[]> {
        return this.api.get<Agroprocessor[]>(this.base);
    }

    getAllDetailed(): Observable<Agroprocessor[]> {
        return this.api.get<any>(`${this.base}?detailed=true`).pipe(
            map(res => {
                if (Array.isArray(res)) {
                    return res;
                }
                if (res?.content && Array.isArray(res.content)) {
                    return res.content;
                }
                if (res?.data && Array.isArray(res.data)) {
                    return res.data;
                }
                if (res?.items && Array.isArray(res.items)) {
                    return res.items;
                }
                if (res?.agroprocessors && Array.isArray(res.agroprocessors)) {
                    return res.agroprocessors;
                }
                return [];
            })
        );
    }

    getByUuid(uuid: string): Observable<Agroprocessor> {
        return this.api.get<Agroprocessor>(`${this.base}/${uuid}`);
    }

    create(data: Partial<Agroprocessor>): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(this.base, data);
    }

    update(uuid: string, data: Partial<Agroprocessor>): Observable<Agroprocessor> {
        return this.api.put<Agroprocessor>(`${this.base}/${uuid}`, data);
    }

    delete(uuid: string): Observable<void> {
        return this.api.delete<void>(`${this.base}/${uuid}`);
    }

    // -----------------------------------------------------
    // DASHBOARD & SEARCH HELPERS
    // -----------------------------------------------------
    getRecent(limit = 5): Observable<Agroprocessor[]> {
        return this.api.get<any>(`${this.base}?limit=${limit}`).pipe(
            map((res: any) => {
                const rows = Array.isArray(res)
                    ? res
                    : res.content ?? res.rows ?? res.data ?? [];

                // sort and limit
                const sorted = [...rows].sort((a, b) => {
                    const da = new Date(a.createdDate || a.createdDate || 0).getTime();
                    const db = new Date(b.createdDate || b.createdDate || 0).getTime();
                    return db - da;
                });

                const sliced = sorted.slice(0, limit);
                return sliced;
            })
        );
    }



    searchAgroprocessors(filters: AgroprocessorSearchFilters): Observable<Agroprocessor[]> {
        return this.api.get<Agroprocessor[]>(`${this.base}/search`, { params: filters });
    }

    getStats(): Observable<any> {
        return this.api.get<any>(`${this.base}/stats`);
    }

    // -----------------------------------------------------
    // APPROVAL & WORKFLOW
    // -----------------------------------------------------
    approveAgroprocessor(uuid: string, comments: string): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/approve`, { comments });
    }

    rejectAgroprocessor(uuid: string, comments: string): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/reject`, { comments });
    }

    requestRevision(uuid: string, comments: string): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/revision`, { comments });
    }

    generateCertificate(uuid: string): Observable<Blob> {
        return this.api.get(`${this.base}/${uuid}/certificate`, { responseType: 'blob' });
    }

    updateStatus(uuid: string, status: string): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/status`, { status });
    }

    updateLocation(uuid: string, payload: any): Observable<Agroprocessor> {
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/location`, payload);
    }

    // -----------------------------------------------------
    // LOOKUPS (domains + enums)
    // -----------------------------------------------------
    getLookups(): Observable<{
        districts: { key: string; label: string }[];
        educationLevels: { key: string; label: string }[];
        membershipBodies: { key: string; label: string }[];
        businessSizes: { key: string; label: string }[];
        productCategories: { key: string; label: string }[];
        productTypes: { key: string; label: string }[];
        packagingMaterials: { key: string; label: string }[];
        rawMaterials: any[];
        sourceOfFunds: any[];
        statuses?: { key: string; label: string }[];
        approvalStatuses?: { key: string; label: string }[];
    }> {
        return this.api.get(`${this.base}/lookups`);
    }

    // -----------------------------------------------------
    // LINKED PRODUCTS
    // -----------------------------------------------------
    getProducts(uuid: string): Observable<AgroprocessorProductDto[]> {
        return this.api.get<AgroprocessorProductDto[]>(`${this.base}/${uuid}/products`);
    }

    linkProduct(uuid: string, data: Partial<AgroprocessorProductDto>): Observable<AgroprocessorProductDto> {
        return this.api.post<AgroprocessorProductDto>(`${this.base}/${uuid}/products`, data);
    }

    unlink(linkUuid: string): Observable<void> {
        return this.api.delete<void>(`agroprocessor-products/${linkUuid}`);
    }

    // -----------------------------------------------------
    // ATTACHMENTS
    // -----------------------------------------------------
    listAttachments(uuid: string): Observable<any[]> {
        return this.api.get<any[]>(`${this.base}/${uuid}/attachments`);
    }


    updateAgroprocessor(uuid: string, payload: any) {
        return this.api.put(`${this.base}/${uuid}`, payload);
    }

    createAgroprocessor(payload: any) {
        return this.api.post(this.base, payload);
    }

    updateLinkedProductStatus(productUuid: string, payload: { isActive: boolean }) {
        return this.api.put(`/agroprocessor-products/${productUuid}/status`, payload);
    }

    updateLinkedProduct(productLinkUuid: string, payload: any) {
        return this.api.put(`/agroprocessor-products/${productLinkUuid}`, payload);
    }

    // ============================
// Agroprocessor Attachments
// ============================

    getAttachments(agroUuid: string) {
        return this.api.get<any[]>(`/agroprocessors/${agroUuid}/attachments`);
    }

    uploadAttachment(agroUuid: string, file: File, attachmentType?: string) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('fileName', file.name);
        formData.append('contentType', file.type);
        if (attachmentType) {
            formData.append('attachmentType', attachmentType);
        }
        return this.api.post(`/agroprocessors/${agroUuid}/attachments`, formData);
    }

    deleteAttachment(uuid: string) {
        return this.api.delete(`/agroprocessor-attachments/${uuid}`);
    }

// Normalize api root once (no trailing slash)
    private readonly apiRoot = (environment.apiUrl || '').replace(/\/+$/, '');

// Safe path join (avoids // and trims)
    private joinUrl(...parts: Array<string | number | undefined | null>): string {
        return parts
            .filter((p): p is string | number => p !== undefined && p !== null)
            .map(p => String(p).replace(/^\/+|\/+$/g, ''))
            .join('/');
    }

    /** Build the full preview URL for an attachment image */
    getAttachmentPreviewUrl(att: any): string {
        if (!att?.uuid) return '';
        // For PDFs, use the show endpoint which streams the file
        if (att?.fileType === 'application/pdf') {
            return `${this.apiRoot}/${this.joinUrl('agroprocessor-attachments', att.uuid)}`;
        }
        // For images (check both fileType and extension), use the image endpoint
        const isImage = att?.fileType?.startsWith('image/') || 
                       (att?.fileName && /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i.test(att.fileName));
        if (isImage) {
            return `${this.apiRoot}/${this.joinUrl('agroprocessor-attachments', att.uuid, 'image')}`;
        }
        // For other types, use the show endpoint
        return `${this.apiRoot}/${this.joinUrl('agroprocessor-attachments', att.uuid)}`;
    }

    /** Fetch attachment image as blob (with authentication) */
    getAttachmentImageBlob(uuid: string): Observable<string> {
        return this.api.get<Blob>(`agroprocessor-attachments/${uuid}/image`, {
            responseType: 'blob',
            headers: {
                'Accept': 'image/*'
            }
        }).pipe(
            map(blob => {
                const blobUrl = URL.createObjectURL(blob);
                return blobUrl;
            }),
            catchError(error => {
                console.error('Error fetching attachment image blob:', error);
                throw error;
            })
        );
    }

    /** Fetch attachment file as blob (with authentication) - for PDFs and other files */
    getAttachmentFileBlob(uuid: string): Observable<string> {
        return this.api.get<Blob>(`agroprocessor-attachments/${uuid}`, {
            responseType: 'blob'
        }).pipe(
            map(blob => {
                const blobUrl = URL.createObjectURL(blob);
                return blobUrl;
            }),
            catchError(error => {
                console.error('Error fetching attachment file blob:', error);
                throw error;
            })
        );
    }

    // -----------------------------------------------------
    // IMAGE UPLOAD
    // -----------------------------------------------------

    uploadAgroprocessorImage(uuid: string, file: File): Observable<Agroprocessor> {
        const form = new FormData();
        form.append('image', file, file.name);
       /* console.log('Uploading image:', {
            uuid,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type
        });*/
        return this.api.post<Agroprocessor>(`${this.base}/${uuid}/image`, form);
    }

    // -----------------------------------------------------
    // IMAGE FETCH (BLOB)
    // -----------------------------------------------------

    getAgroprocessorImageBlob(uuid: string): Observable<string> {
        return this.api.get<Blob>(`${this.base}/${uuid}/image`, {
            responseType: 'blob',
            headers: {
                'Accept': 'image/*'
            }
        }).pipe(
            map(blob => {
                const blobUrl = URL.createObjectURL(blob);
                return blobUrl;
            }),
            catchError(error => {
                throw error;
            })
        );
    }

    // -----------------------------------------------------
    // PDF REGISTRATION FORM
    // -----------------------------------------------------

    /**
     * Generate and download a printable PDF registration form for agroprocessors
     * This form can be filled offline and used for later data entry
     */
    downloadRegistrationFormPdf(): void {
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 14;
        let currentY = margin;

        // Helper to add a new page if needed
        const checkPageBreak = (requiredSpace: number): void => {
            if (currentY + requiredSpace > pageHeight - margin) {
                pdf.addPage();
                currentY = margin;
            }
        };

        // Helper to add a section header
        const addSectionHeader = (title: string, icon?: string): void => {
            checkPageBreak(15);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(12);
            pdf.setTextColor(32, 96, 61); // BAIMS green
            pdf.text(title, margin, currentY);
            currentY += 8;
            pdf.setDrawColor(32, 96, 61);
            pdf.line(margin, currentY - 2, pageWidth - margin, currentY - 2);
            currentY += 5;
        };

        // Helper to add a form field
        const addFormField = (label: string, required: boolean = false, lines: number = 1): void => {
            checkPageBreak(8 * lines);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor(0, 0, 0);
            const labelText = required ? `${label} *` : label;
            pdf.text(labelText, margin, currentY);
            currentY += 4;
            
            // Draw line for writing
            const lineY = currentY;
            pdf.setDrawColor(200, 200, 200);
            pdf.line(margin, lineY, pageWidth - margin, lineY);
            if (lines > 1) {
                for (let i = 1; i < lines; i++) {
                    pdf.line(margin, lineY + (i * 5), pageWidth - margin, lineY + (i * 5));
                }
            }
            currentY += (lines * 5) + 3;
        };

        // Helper to add two fields side by side
        const addTwoFields = (label1: string, required1: boolean, label2: string, required2: boolean): void => {
            checkPageBreak(10);
            const midPoint = (pageWidth - (2 * margin)) / 2 + margin;
            
            // Left field
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor(0, 0, 0);
            const labelText1 = required1 ? `${label1} *` : label1;
            pdf.text(labelText1, margin, currentY);
            currentY += 4;
            pdf.setDrawColor(200, 200, 200);
            pdf.line(margin, currentY, midPoint - 5, currentY);
            
            // Right field
            pdf.text(required2 ? `${label2} *` : label2, midPoint, currentY - 4);
            pdf.line(midPoint, currentY, pageWidth - margin, currentY);
            currentY += 8;
        };

        // --- HEADER ---
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(16);
        pdf.setTextColor(32, 96, 61);
        pdf.text('Agroprocessor Registration Form', pageWidth / 2, currentY, { align: 'center' });
        currentY += 8;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(100, 100, 100);
        pdf.text('Belize Agriculture Information Management System (BAIMS)', pageWidth / 2, currentY, { align: 'center' });
        currentY += 5;
        pdf.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, currentY, { align: 'center' });
        currentY += 10;

        // --- BASIC INFORMATION SECTION ---
        addSectionHeader('Basic Information');
        
        // Name of Agroprocessor - full width with more space
        addFormField('Name of Agroprocessor', true, 2);
        addTwoFields('Registration Number', false, 'Phone Number', false);
        // Contact Person - full width with more space
        addFormField('Contact Person', false, 2);
        addTwoFields('Email Address', false, 'Website', false);
        addTwoFields('Start Date', false, 'Status', false);
        currentY += 3;

        // --- CLASSIFICATION & LOCATION SECTION ---
        addSectionHeader('Classification & Location');
        
        addTwoFields('Business Size', true, 'District', true);
        addFormField('Address', false, 1);
        currentY += 3;

        // --- GROUP / INDIVIDUAL DETAILS SECTION ---
        addSectionHeader('Group / Individual Details');
        
        addTwoFields('Membership Body Type', true, 'Highest Education Level', true);
        addTwoFields('Group / Individual Name', true, 'Leader', true);
        addTwoFields('Leader Gender', true, 'Leader Phone Number', false);
        addTwoFields('Leader Email', false, 'Number of Persons in Group', true);
        addFormField('Training Received', false, 2);
        currentY += 3;

        // --- PRODUCTS SECTION ---
        addSectionHeader('Products Produced');
        
        // Helper to add a product entry table
        const addProductEntry = (productNum: number): void => {
            checkPageBreak(35);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(32, 96, 61);
            pdf.text(`Product ${productNum}:`, margin, currentY);
            currentY += 6;
            
            // Product Name
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor(0, 0, 0);
            pdf.text('Product Name *', margin, currentY);
            currentY += 4;
            pdf.setDrawColor(200, 200, 200);
            pdf.line(margin, currentY, pageWidth - margin, currentY);
            currentY += 8;
            
            // Capacity fields side by side
            const midPoint = (pageWidth - (2 * margin)) / 2 + margin;
            pdf.text('Production Capacity *', margin, currentY);
            pdf.text('Unit *', midPoint, currentY);
            currentY += 4;
            pdf.line(margin, currentY, midPoint - 5, currentY);
            pdf.line(midPoint, currentY, pageWidth - margin, currentY);
            currentY += 8;
            
            // Timeframe and Price
            pdf.text('Timeframe (per day/week/month/year) *', margin, currentY);
            pdf.text('Price per Unit (BZD)', midPoint, currentY);
            currentY += 4;
            pdf.line(margin, currentY, midPoint - 5, currentY);
            pdf.line(midPoint, currentY, pageWidth - margin, currentY);
            currentY += 8;
            
            // Target Markets
            pdf.text('Target Markets', margin, currentY);
            currentY += 4;
            pdf.line(margin, currentY, pageWidth - margin, currentY);
            currentY += 8;
            
            // Raw Materials
            pdf.text('Raw Materials', margin, currentY);
            currentY += 4;
            pdf.line(margin, currentY, pageWidth - margin, currentY);
            currentY += 10;
        };
        
        // Add space for 3 products (users can add more pages if needed)
        addProductEntry(1);
        addProductEntry(2);
        addProductEntry(3);
        
        // Note about additional products
        checkPageBreak(10);
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(120);
        pdf.text('Note: If you produce more than 3 products, please use additional pages or attach a separate list.', margin, currentY);
        currentY += 8;

        // --- NOTES SECTION ---
        addSectionHeader('Notes');
        addFormField('Description / Remarks', false, 4);

        // --- FOOTER ---
        const footerY = pageHeight - 10;
        pdf.setFontSize(8);
        pdf.setTextColor(120);
        pdf.text('Fill this form and submit the information to be entered into the BAIMS system.', pageWidth / 2, footerY - 5, {
            align: 'center',
            maxWidth: pageWidth - (2 * margin),
        });
        pdf.text('Generated by BAIMS — Belize Agriculture Information Management System', pageWidth / 2, footerY, {
            align: 'center',
        });

        // --- SAVE PDF ---
        const timestamp = new Date().toISOString().split('T')[0];
        pdf.save(`Agroprocessor_Registration_Form_${timestamp}.pdf`);
    }
}
