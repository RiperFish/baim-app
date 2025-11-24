import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface CsvColumn {
  key: string;
  label: string;
  transform?: (value: any) => string;
}

export interface PdfOptions {
  title: string;
  subtitle?: string;
  orientation?: 'portrait' | 'landscape';
  includeCharts?: boolean;
  includeTimestamp?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ExportService {

  // CSV Export Methods
  exportToCsv<T>(data: T[], columns: CsvColumn[], filename: string): void {
    if (!data || data.length === 0) {
      console.warn('No data to export');
      return;
    }

    // Create CSV header
    const headers = columns.map(col => col.label);
    const csvContent = [headers];

    // Add data rows
    data.forEach(item => {
      const row = columns.map(col => {
        const value = this.getNestedProperty(item, col.key);
        return col.transform ? col.transform(value) : this.formatCsvValue(value);
      });
      csvContent.push(row);
    });

    // Convert to CSV string
    const csvString = csvContent.map(row => 
      row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');

    // Download file
    this.downloadFile(csvString, filename, 'text/csv');
  }

  // PDF Export Methods
  async exportToPdf(elementId: string, options: PdfOptions): Promise<void> {
    try {
      const element = document.getElementById(elementId);
      if (!element) {
        throw new Error(`Element with ID '${elementId}' not found`);
      }

      // Create canvas from HTML element
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff'
      });

      // Create PDF
      const pdf = new jsPDF({
        orientation: options.orientation || 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      // Add title
      pdf.setFontSize(20);
      pdf.setFont('helvetica', 'bold');
      pdf.text(options.title, 20, 20);

      if (options.subtitle) {
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'normal');
        pdf.text(options.subtitle, 20, 30);
      }

      // Add timestamp if requested
      if (options.includeTimestamp) {
        pdf.setFontSize(10);
        pdf.text(`Generated: ${new Date().toLocaleString()}`, 20, options.subtitle ? 40 : 30);
      }

      // Add canvas image
      const imgData = canvas.toDataURL('image/png');
      const imgWidth = 170; // A4 width minus margins
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      const startY = options.subtitle ? 50 : (options.includeTimestamp ? 40 : 30);
      pdf.addImage(imgData, 'PNG', 20, startY, imgWidth, imgHeight);

      // Save PDF
      const timestamp = new Date().toISOString().split('T')[0];
      pdf.save(`${options.title.toLowerCase().replace(/\s+/g, '-')}-${timestamp}.pdf`);

    } catch (error) {
      console.error('Error generating PDF:', error);
      throw error;
    }
  }

  // Generate structured PDF report
  generateStructuredPdf(data: any, options: PdfOptions): void {
    const pdf = new jsPDF({
      orientation: options.orientation || 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    let yPosition = 20;

    // Title
    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.text(options.title, 20, yPosition);
    yPosition += 15;

    // Subtitle
    if (options.subtitle) {
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.text(options.subtitle, 20, yPosition);
      yPosition += 10;
    }

    // Timestamp
    if (options.includeTimestamp) {
      pdf.setFontSize(10);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 20, yPosition);
      yPosition += 15;
    }

    // Add data sections
    if (data.summary) {
      yPosition = this.addSummarySection(pdf, data.summary, yPosition);
    }

    if (data.details) {
      yPosition = this.addDetailsSection(pdf, data.details, yPosition);
    }

    // Save PDF
    const timestamp = new Date().toISOString().split('T')[0];
    pdf.save(`${options.title.toLowerCase().replace(/\s+/g, '-')}-${timestamp}.pdf`);
  }

  // Helper Methods
  private getNestedProperty(obj: any, path: string): any {
    return path.split('.').reduce((current, prop) => current?.[prop], obj);
  }

  private formatCsvValue(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (value instanceof Date) {
      return value.toLocaleDateString();
    }
    if (Array.isArray(value)) {
      return value.join('; ');
    }
    return String(value);
  }

  private downloadFile(content: string, filename: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    
    URL.revokeObjectURL(url);
  }

  private addSummarySection(pdf: jsPDF, summary: any, startY: number): number {
    let yPosition = startY;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Summary Statistics', 20, yPosition);
    yPosition += 10;

    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');

    Object.entries(summary).forEach(([key, value]) => {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
      pdf.text(`${label}: ${value}`, 25, yPosition);
      yPosition += 6;
    });

    return yPosition + 10;
  }

  private addDetailsSection(pdf: jsPDF, details: any[], startY: number): number {
    let yPosition = startY;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Detailed Records', 20, yPosition);
    yPosition += 10;

    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');

    // Add table headers (simplified)
    const headers = Object.keys(details[0] || {}).slice(0, 5); // Limit columns for PDF
    headers.forEach((header, index) => {
      pdf.text(header, 20 + (index * 35), yPosition);
    });
    yPosition += 8;

    // Add data rows
    details.slice(0, 30).forEach(item => { // Limit rows for PDF
      headers.forEach((header, index) => {
        const value = String(item[header] || '').substring(0, 15); // Truncate long values
        pdf.text(value, 20 + (index * 35), yPosition);
      });
      yPosition += 6;

      // Add new page if needed
      if (yPosition > 270) {
        pdf.addPage();
        yPosition = 20;
      }
    });

    return yPosition;
  }
}