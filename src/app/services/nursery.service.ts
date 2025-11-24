import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiClient } from './api-client.service';
import { Nursery } from '../models/nursery.model';
import { map, catchError } from 'rxjs/operators';
import {Agroprocessor} from "../models/agroprocessor.model";
import jsPDF from 'jspdf';

@Injectable({ providedIn: 'root' })
export class NurseryService {
  private base = 'nurseries';

  // === Live stream of nursery list ===
  private _nurseries = new BehaviorSubject<any[]>([]);
  nurseries$ = this._nurseries.asObservable();

  constructor(private api: ApiClient) {}

  // ---------------------------------------------------------------------------
  // Core CRUD
  // ---------------------------------------------------------------------------

  getAll(params?: any) {
    // If params are provided (pagination/filters), return full response structure
    // Otherwise, return just the array for backward compatibility
    if (params && (params.max || params.offset || params.name || params.district || params.scale || params.type || params.businessModel || params.ownershipType || params.status)) {
      return this.api.get(this.base, { params });
    }
    return this.api.get(this.base, params).pipe(
        map((res: any) => res?.data || res?.items || res || [])
    );
  }

  getByUuid(uuid: string): Observable<Nursery> {
    return this.api.get(`${this.base}/${uuid}`);
  }

  create(data: any): Observable<Nursery> {
    return this.api.post(`${this.base}`, data);
  }

  update(uuid: string, data: any): Observable<Nursery> {
    return this.api.put(`${this.base}/${uuid}`, data);
  }

  delete(uuid: string): Observable<void> {
    return this.api.delete(`${this.base}/${uuid}`);
  }

  // ---------------------------------------------------------------------------
  // Stream / Dashboard Helpers
  // ---------------------------------------------------------------------------

  getAllAndStream(params?: any): Observable<Nursery[]> {
    return this.getAll(params).pipe(
        tap((list: any[]) => this._nurseries.next(list))
    );
  }

  getStats(): Observable<any> {
    return this.api.get(`${this.base}/stats`);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Search + Filters
  // ---------------------------------------------------------------------------

  searchNurseries(params: any): Observable<Nursery[]> {
    return this.api.get(`${this.base}/search`, params);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Status / Approval Workflow
  // ---------------------------------------------------------------------------

  updateStatus(uuid: string, status: string): Observable<any> {
    return this.api.put(`${this.base}/${uuid}/status`, { status });
  }

  approveNursery(uuid: string, comments: string): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/approve`, { comments });
  }

  rejectNursery(uuid: string, comments: string): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/reject`, { comments });
  }

  requestRevision(uuid: string, comments: string): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/revision`, { comments });
  }

  // ---------------------------------------------------------------------------
  // 🔹 Produced Plants Management
  // ---------------------------------------------------------------------------

  addProducedPlant(uuid: string, data: any): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/producedPlants`, data);
  }

  updateProducedPlant(nurseryId: string, plantId: string, data: any): Observable<any> {
    return this.api.put(`${this.base}/${nurseryId}/producedPlants/${plantId}`, data);
  }

  removeProducedPlant(nurseryId: string, plantId: string): Observable<any> {
    return this.api.delete(`${this.base}/${nurseryId}/producedPlants/${plantId}`);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Documents + Certifications
  // ---------------------------------------------------------------------------

  uploadDocument(uuid: string, data: FormData): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/documents`, data);
  }

  uploadNurseryImage(uuid: string, file: File): Observable<Nursery> {
    const form = new FormData();
    form.append('image', file);
    return this.api.post<Nursery>(`${this.base}/${uuid}/image`, form);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Attachments (Frontend structure - backend pending)
  // ---------------------------------------------------------------------------

  getAttachments(nurseryUuid: string): Observable<any[]> {
    // TODO: Update endpoint once backend attachment domain is implemented
    // For now, return empty array as placeholder
    return this.api.get<any[]>(`${this.base}/${nurseryUuid}/attachments`).pipe(
      catchError(() => {
        // Return empty array if endpoint doesn't exist yet
        return of([]);
      })
    );
  }

  uploadAttachment(nurseryUuid: string, file: File, attachmentType?: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fileName', file.name);
    formData.append('contentType', file.type);
    if (attachmentType) {
      formData.append('attachmentType', attachmentType);
    }
    // TODO: Update endpoint once backend attachment domain is implemented
    return this.api.post(`${this.base}/${nurseryUuid}/attachments`, formData);
  }

  deleteAttachment(uuid: string): Observable<void> {
    // TODO: Update endpoint once backend attachment domain is implemented
    return this.api.delete<void>(`nursery-attachments/${uuid}`);
  }

    getAttachmentPreviewUrl(att: any): string {
        if (!att?.uuid) return '';
        const apiRoot = (environment.apiUrl || '').replace(/\/+$/, '');
        // For PDFs, use the show endpoint which streams the file
        if (att?.fileType === 'application/pdf') {
            return `${apiRoot}/nursery-attachments/${att.uuid}`;
        }
        // For images (check both fileType and extension), use the image endpoint
        const isImage = att?.fileType?.startsWith('image/') || 
                       (att?.fileName && /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i.test(att.fileName));
        if (isImage) {
            return `${apiRoot}/nursery-attachments/${att.uuid}/image`;
        }
        // For other types, use the show endpoint
        return `${apiRoot}/nursery-attachments/${att.uuid}`;
    }

    /** Fetch attachment image as blob (with authentication) */
    getAttachmentImageBlob(uuid: string): Observable<string> {
        return this.api.get<Blob>(`nursery-attachments/${uuid}/image`, {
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
        return this.api.get<Blob>(`nursery-attachments/${uuid}`, {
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
  // IMAGE FETCH (BLOB)
  // -----------------------------------------------------

  getNurseryImageBlob(uuid: string): Observable<string> {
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

  addCertification(uuid: string, data: any): Observable<any> {
    return this.api.post(`${this.base}/${uuid}/certifications`, data);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Certificate Generation
  // ---------------------------------------------------------------------------

  generateCertificate(uuid: string): Observable<Blob> {
    return this.api.get(`${this.base}/${uuid}/certificate`, { responseType: 'blob' });
  }

  // ---------------------------------------------------------------------------
  // 🔹 Dynamic Lookups (Backend-driven dropdowns)
  // ---------------------------------------------------------------------------

  getLookups(): Observable<{
    districts: string[];
    scales: string[];
    types: string[];
    businessModels: string[];
    ownershipTypes: string[];
    operationDurations: string[];
    operationTypes?: string[];
    propagationMethods?: string[];
    technologyOptions?: string[];
    availabilityOptions?: string[];
    unitOptions?: string[];
  }> {
    return this.api.get(`${this.base}/lookups`);
  }

  // ---------------------------------------------------------------------------
  // 🔹 Aliases for backward compatibility
  // ---------------------------------------------------------------------------

  getAllNurseries(params?: any): Observable<Nursery[]> {
    return this.getAll(params);
  }

  updateLocation(uuid: string, payload: any): Observable<Nursery> {
    return this.api.post<Nursery>(`${this.base}/${uuid}/location`, payload);
  }

  // -----------------------------------------------------
  // PDF REGISTRATION FORM
  // -----------------------------------------------------

  /**
   * Generate and download a printable PDF registration form for nurseries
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
    const addSectionHeader = (title: string): void => {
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
    pdf.text('Nursery Registration Form', pageWidth / 2, currentY, { align: 'center' });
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
    
    // Nursery Name - full width with more space
    addFormField('Nursery Name', true, 2);
    // Owner/Operator Name - full width with more space
    addFormField('Owner/Operator Name', true, 2);
    addTwoFields('Contact Person', true, 'Phone Number', true);
    addTwoFields('Email Address', true, 'Website', false);
    addTwoFields('Start Date', true, 'District', true);
    currentY += 3;

    // --- BUSINESS & LOCATION DETAILS SECTION ---
    addSectionHeader('Business & Location Details');
    
    addTwoFields('Scale', true, 'Type', true);
    addTwoFields('Business Model', true, 'Ownership Type', true);
    addTwoFields('Operation Type', true, 'Address', true);
    currentY += 3;

    // --- ADDITIONAL INFORMATION SECTION ---
    addSectionHeader('Additional Information');
    
    addTwoFields('Operation Duration', true, 'Status', true);
    addTwoFields('Size (Acreage)', false, 'Size (Sq Ft)', false);
    currentY += 3;

    // --- PRODUCED PLANTS SECTION ---
    addSectionHeader('Produced Plants');
    
    // Helper to add a plant entry
    const addPlantEntry = (plantNum: number): void => {
      checkPageBreak(60);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(32, 96, 61);
      pdf.text(`Plant ${plantNum}:`, margin, currentY);
      currentY += 6;
      
      // Plant Name/Variety
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Plant Name / Variety *', margin, currentY);
      currentY += 4;
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Plant Type and Propagation Method
      const midPoint = (pageWidth - (2 * margin)) / 2 + margin;
      pdf.text('Plant Type *', margin, currentY);
      pdf.text('Propagation Method', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Quantity and Unit
      pdf.text('Quantity', margin, currentY);
      pdf.text('Unit', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Technology Used and Availability
      pdf.text('Technology Used', margin, currentY);
      pdf.text('Availability', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Price per Unit
      pdf.text('Price per Unit (BZD)', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Source of Planting Material
      pdf.text('Source of Planting Material', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Packaging for Sale
      pdf.text('Packaging for Sale', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Seasonal Details (if applicable)
      pdf.text('Seasonal Details (if seasonal)', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 10;
    };
    
    // Add space for 5 plants
    for (let i = 1; i <= 5; i++) {
      addPlantEntry(i);
    }
    
    // Note about additional plants
    checkPageBreak(10);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text('Note: If you produce more than 5 plant varieties, please use additional pages or attach a separate list.', margin, currentY);
    currentY += 8;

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
    pdf.save(`Nursery_Registration_Form_${timestamp}.pdf`);
  }
}
