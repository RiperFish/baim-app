import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiClient } from './api-client.service';
import { toCopPayload, toDetailPayload } from './cop.payload';
import jsPDF from 'jspdf';

@Injectable({ providedIn: 'root' })
export class CostOfProductionService {
  private readonly BASE = '/cop';

  constructor(private api: ApiClient) {}

  // ---------------------------------------------------------------------
  // Normalization
  // ---------------------------------------------------------------------
  private normalizeIncoming(rec: any): any {
    if (!rec) return rec;
    const fix = (v: string) => (typeof v === 'string' ? v.toUpperCase() : v);

    rec.copType = fix(rec.copType);
    rec.productionSystem = fix(rec.productionSystem);
    rec.season = fix(rec.season);
    rec.status = fix(rec.status);

    if (Array.isArray(rec.inputDetails)) {
      rec.inputDetails = rec.inputDetails.map((d: any) => ({
        ...d,
        costType: fix(d.costType || 'VARIABLE'),
        frequencyUnit: fix(d.frequencyUnit || 'PER_SEASON'),
      }));
    }
    return rec;
  }

  // ---------------------------------------------------------------------
  // CRUD: Main COP Records
  // ---------------------------------------------------------------------
  /** Universal list — supports both paginated and plain array responses */
  list(params?: any): Observable<any> {
    return this.api.get(`${this.BASE}`, params).pipe(
        map((res: any) => {
          // if backend returned { content: [...] }, keep that shape
          if (res && Array.isArray(res.content)) {
            return {
              ...res,
              content: res.content.map((r: any) => this.normalizeIncoming(r))
            };
          }

          // if backend returned plain array
          if (Array.isArray(res)) {
            return { content: res.map((r: any) => this.normalizeIncoming(r)) };
          }

          // fallback for null/unknown responses
          return { content: [] };
        })
    );
  }

  /** For dashboard, maps, etc. — returns array for convenience */
  getAllCopRecords(params?: any): Observable<any[]> {
    return this.list(params).pipe(map((r: any) => r.content || []));
  }


  getCopRecordById(uuid: string): Observable<any> {
    return this.api.get(`${this.BASE}/${uuid}`).pipe(
        map((r: any) => this.normalizeIncoming(r))
    );
  }

  /** modern create method */
  createCopRecord(form: any): Observable<any> {
    return this.api.post(`${this.BASE}`, toCopPayload(form)).pipe(
        map((r: any) => this.normalizeIncoming(r))
    );
  }

  /** alias for backward compatibility */
  create(form: any): Observable<any> {
    return this.createCopRecord(form);
  }

  updateCopRecord(uuid: string, form: any): Observable<any> {
    return this.api.put(`${this.BASE}/${uuid}`, toCopPayload(form)).pipe(
        map((r: any) => this.normalizeIncoming(r))
    );
  }

  deleteCopRecord(uuid: string): Observable<void> {
    return this.api.delete(`${this.BASE}/${uuid}`);
  }

  // ---------------------------------------------------------------------
  // APPROVAL & WORKFLOW
  // ---------------------------------------------------------------------
  approveCop(uuid: string, comments: string): Observable<any> {
    return this.api.post<any>(`${this.BASE}/${uuid}/approve`, { comments });
  }

  rejectCop(uuid: string, comments: string): Observable<any> {
    return this.api.post<any>(`${this.BASE}/${uuid}/reject`, { comments });
  }

  requestRevision(uuid: string, comments: string): Observable<any> {
    return this.api.post<any>(`${this.BASE}/${uuid}/revision`, { comments });
  }

  // ---------------------------------------------------------------------
  // Agricultural Input Details
  // ---------------------------------------------------------------------
  addDetail(copUuid: string, detailForm: any): Observable<any> {
    return this.api
        .post(`${this.BASE}/${copUuid}/details`, toDetailPayload(detailForm))
        .pipe(map((r: any) => this.normalizeIncoming(r)));
  }

  updateDetail(copUuid: string, detailUuid: string, detailForm: any): Observable<any> {
    return this.api
        .put(`${this.BASE}/${copUuid}/details/${detailUuid}`, toDetailPayload(detailForm))
        .pipe(map((r: any) => this.normalizeIncoming(r)));
  }

  /** alias for legacy component names */
  updateCopDetail(copUuid: string, detailUuid: string, detailForm: any): Observable<any> {
    return this.updateDetail(copUuid, detailUuid, detailForm);
  }

  deleteDetail(copUuid: string, detailUuid: string): Observable<void> {
    return this.api.delete(`${this.BASE}/${copUuid}/details/${detailUuid}`);
  }

  /** alias for legacy component names */
  deleteCopDetail(copUuid: string, detailUuid: string): Observable<void> {
    return this.deleteDetail(copUuid, detailUuid);
  }

  // ---------------------------------------------------------------------
  // Lookups
  // ---------------------------------------------------------------------
  lookups(): Observable<any> {
    return this.api.get(`${this.BASE}/lookups`).pipe(
        map((lu: any) => {
          const upper = (arr: string[]) =>
              (arr || []).map(v => (typeof v === 'string' ? v.toUpperCase() : v));

          return {
            commodities: lu.commodities || [],
            copTypes: upper(lu.copTypes || ['CROP', 'LIVESTOCK', 'AQUACULTURE', 'FORESTRY']),
            productionSystems: upper(lu.productionSystems || ['CONVENTIONAL', 'ORGANIC']),
            seasons: upper(lu.seasons || ['DRY', 'WET']),
            farmSizeCategories: upper(lu.farmSizeCategories || []),
            farmSizeUnits: upper(lu.farmSizeUnits || []),
            frequencyUnits: upper(lu.frequencyUnits || ['PER_SEASON', 'PER_MONTH', 'PER_YEAR', 'ONE_TIME']),
            costTypes: upper(lu.costTypes || ['VARIABLE', 'FIXED']),
            units: lu.units || [],
            districts: lu.districts || [],

          };
        })
    );
  }

  getAllCostOfProduction(): Observable<any[]> {
    const url = `${this.BASE}/list`;
    return this.api.get<any[]>(url);
  }

  // -----------------------------------------------------
  // PDF REGISTRATION FORM
  // -----------------------------------------------------

  /**
   * Generate and download a printable PDF registration form for Cost of Production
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

    // Helper to add an input entry
    const addInputEntry = (inputNum: number): void => {
      checkPageBreak(50);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(32, 96, 61);
      pdf.text(`Agricultural Input ${inputNum}:`, margin, currentY);
      currentY += 6;
      
      // Input Name
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Input Name (ASA Input) *', margin, currentY);
      currentY += 4;
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Quantity and Unit
      const midPoint = (pageWidth - (2 * margin)) / 2 + margin;
      pdf.text('Quantity *', margin, currentY);
      pdf.text('Unit *', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Unit Cost and Cost Type
      pdf.text('Unit Cost (BZD) *', margin, currentY);
      pdf.text('Cost Type (Variable/Fixed) *', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Frequency and Frequency Unit
      pdf.text('Frequency *', margin, currentY);
      pdf.text('Frequency Unit *', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Dosage and Dosage Unit
      pdf.text('Dosage', margin, currentY);
      pdf.text('Dosage Unit', midPoint, currentY);
      currentY += 4;
      pdf.line(margin, currentY, midPoint - 5, currentY);
      pdf.line(midPoint, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Application Date
      pdf.text('Application Date', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 8;
      
      // Notes
      pdf.text('Notes', margin, currentY);
      currentY += 4;
      pdf.line(margin, currentY, pageWidth - margin, currentY);
      currentY += 10;
    };

    // --- HEADER ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(32, 96, 61);
    pdf.text('Cost of Production Registration Form', pageWidth / 2, currentY, { align: 'center' });
    currentY += 8;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 100, 100);
    pdf.text('Belize Agriculture Information Management System (BAIMS)', pageWidth / 2, currentY, { align: 'center' });
    currentY += 5;
    pdf.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, currentY, { align: 'center' });
    currentY += 10;

    // --- PRODUCTION DETAILS SECTION ---
    addSectionHeader('Production Details');
    
    addTwoFields('Commodity', true, 'District', true);
    addTwoFields('COP Type', true, 'Season', true);
    addTwoFields('Production System', true, 'Farm Size Category', true);
    addTwoFields('Farm Size Unit', true, 'Test Date', true);
    currentY += 3;

    // --- PRODUCTION METRICS SECTION ---
    addSectionHeader('Production Metrics');
    
    addTwoFields('Farm Size', true, 'Total Production', false);
    addFormField('Production Unit', false, 1);
    currentY += 3;

    // --- FARMER INFORMATION SECTION ---
    addSectionHeader('Farmer Information');
    
    // Farmer Name - full width with more space
    addFormField('Farmer Name', false, 2);
    addTwoFields('Data Collector', false, 'GPS Coordinates', false);
    // Farm Address - full width with more space
    addFormField('Farm Address', false, 2);
    currentY += 3;

    // --- AGRICULTURAL INPUTS SECTION ---
    addSectionHeader('Agricultural Inputs');
    
    // Add space for 5 inputs
    for (let i = 1; i <= 5; i++) {
      addInputEntry(i);
    }
    
    // Note about additional inputs
    checkPageBreak(10);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text('Note: If you have more than 5 inputs, please use additional pages or attach a separate list.', margin, currentY);
    currentY += 8;

    // --- NOTES SECTION ---
    addSectionHeader('Notes');
    addFormField('General Notes', false, 4);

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
    pdf.save(`Cost_of_Production_Registration_Form_${timestamp}.pdf`);
  }
}
