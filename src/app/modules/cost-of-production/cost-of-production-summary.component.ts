import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-cost-of-production-summary',
  standalone: true,
  imports: [CommonModule, RouterModule],
  providers: [DatePipe],
  templateUrl: './cost-of-production-summary.component.html',
  styleUrls: ['./cost-of-production-summary.component.css'],
})
export class CostOfProductionSummaryComponent implements OnInit {
  copRecord: any = null;
  isLoading = false;

  constructor(
      private route: ActivatedRoute,
      private router: Router,
      private copService: CostOfProductionService,
      private datePipe: DatePipe
  ) {}

  getVariableInputs(): any[] {
    if (!this.copRecord?.inputDetails) return [];
    return this.copRecord.inputDetails.filter((i: any) => (i.costType || '').toUpperCase() === 'VARIABLE');
  }

  getFixedInputs(): any[] {
    if (!this.copRecord?.inputDetails) return [];
    return this.copRecord.inputDetails.filter((i: any) => (i.costType || '').toUpperCase() === 'FIXED');
  }

  ngOnInit(): void {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    if (uuid) {
      this.loadRecord(uuid);
    }
  }

  private loadRecord(uuid: string): void {
    this.isLoading = true;
    this.copService.getCopRecordById(uuid).subscribe({
      next: (r) => {
        this.copRecord = r;
        // Recalculate yield per acre to ensure it's always per 1 acre
        this.recalculateYieldPerAcre();
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  private recalculateYieldPerAcre(): void {
    if (!this.copRecord) return;
    const area = Number(this.copRecord.farmSize ?? 0);
    const prod = Number(this.copRecord.totalProduction ?? 0);
    // Yield per acre = total production / farm size (always per 1 acre)
    const ypa = area > 0 ? prod / area : 0;
    (this.copRecord as any).yieldPerAcre = ypa;
  }

  // PDF GENERATION

  downloadPdf(): void {
    if (!this.copRecord) return;

    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    let currentY = 15;

    // Helper to format currency
    const formatCurrency = (value: number): string => {
      return value.toFixed(2);
    };

    // Helper to format number with commas and currency
    const formatNumber = (value: number): string => {
      return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Get year from testDate or current year
    const testDate = this.copRecord.testDate ? new Date(this.copRecord.testDate) : new Date();
    const year = testDate.getFullYear();

    // Get project name (farmer name or commodity name)
    const projectName = this.copRecord.farmerName || this.copRecord.commodity?.name || 'COP Record';

    // Recalculate yield per acre to ensure accuracy
    this.recalculateYieldPerAcre();

    // Calculate values
    const farmSize = Number(this.copRecord.farmSize || 0);
    const totalProduction = Number(this.copRecord.totalProduction || 0);
    const yieldPerAcre = Number(this.copRecord.yieldPerAcre || 0);
    const totalVariableCosts = Number(this.copRecord.totalVariableCosts || 0);
    const totalFixedCosts = Number(this.copRecord.totalFixedCosts || 0);
    const totalCosts = Number(this.copRecord.totalCosts || 0);
    
    // Get production unit - use actual unit from record, fallback to empty string if not available
    const productionUnit = this.copRecord.productionUnit?.name || 
                          this.copRecord.productionUnit || 
                          (this.copRecord.unit?.name || '');
    const farmSizeUnit = this.copRecord.farmSizeUnit || 'acres';

    // Calculate cost per unit and per acre
    // Cost per unit = total costs / total production (e.g., BZD per pound, BZD per ton)
    const costPerUnit = totalProduction > 0 ? totalCosts / totalProduction : 0;
    // Cost per acre = total costs / farm size (always per 1 acre)
    const costPerAcre = farmSize > 0 ? totalCosts / farmSize : 0;

    // Separate inputs by cost type
    const inputs = this.copRecord.inputDetails || [];
    const variableInputs = inputs.filter((i: any) => (i.costType || '').toUpperCase() === 'VARIABLE');
    const fixedInputs = inputs.filter((i: any) => (i.costType || '').toUpperCase() === 'FIXED');

    // Get additional COP metadata
    const district = this.copRecord.district?.name || this.copRecord.districtName || 
                     (typeof this.copRecord.district === 'string' ? this.copRecord.district : '—');
    const season = this.formatLabel(this.copRecord.season || '');
    const productionSystem = this.formatLabel(this.copRecord.productionSystem || '');
    const farmerName = this.copRecord.farmerName || '—';
    const dataCollector = this.copRecord.dataCollector || '—';
    const farmAddress = this.copRecord.farmAddress || '—';
    const gpsCoords = this.copRecord.farmGpsCoordinates;
    const gpsString = gpsCoords ? 
      `${Number(gpsCoords.latitude || 0).toFixed(6)}, ${Number(gpsCoords.longitude || 0).toFixed(6)}` : '—';
    const notes = this.copRecord.notes || '';

    // --- Page 1: Header, Cost Summary, Cash Enterprise Budget ---
    const page1EndY = this.addHeaderAndSummaryPage(pdf, pageWidth, year, projectName, district, season, productionSystem, testDate,
      farmSize, farmSizeUnit, totalProduction, productionUnit, yieldPerAcre, totalVariableCosts, totalFixedCosts, totalCosts, costPerUnit, costPerAcre, formatNumber);
    
    // Continue on same page with Cash Enterprise Budget
    const page1BudgetEndY = this.addCashEnterpriseBudgetPage(pdf, pageWidth, year, projectName, farmSize, farmSizeUnit, yieldPerAcre, productionUnit, 
      totalVariableCosts, totalFixedCosts, totalCosts, costPerUnit, costPerAcre, variableInputs, fixedInputs, formatCurrency, formatNumber, page1EndY + 5);

    // --- Notes Section (if notes exist) ---
    if (notes && notes.trim()) {
      // Check if  need a new page or can fit on current page
      const currentY = (pdf as any).lastAutoTable?.finalY || pageHeight - 50;
      if (currentY > pageHeight - 40) {
        pdf.addPage();
        this.addNotesSection(pdf, pageWidth, notes, 15);
      } else {
        this.addNotesSection(pdf, pageWidth, notes, currentY + 10);
      }
    }

    // --- Footer on last page ---
    const footerY = pageHeight - 10;
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text('Machine costs shown in this report do not include taxes, housing, insurance or licensing costs.', pageWidth / 2, footerY - 5, {
      align: 'center',
      maxWidth: pageWidth - 28,
    });
    pdf.text('Generated by BAIMS — Belize Agriculture Information Management System', pageWidth / 2, footerY, {
      align: 'center',
    });

    // --- Save PDF ---
    const name = this.copRecord.commodity?.name?.replace(/\s+/g, '_') || 'report';
    pdf.save(`COP_Enterprise_Budget_${year}_${name}.pdf`);
  }

  private addHeaderAndSummaryPage(
    pdf: jsPDF,
    pageWidth: number,
    year: number,
    projectName: string,
    district: string,
    season: string,
    productionSystem: string,
    testDate: Date,
    farmSize: number,
    farmSizeUnit: string,
    totalProduction: number,
    productionUnit: string,
    yieldPerAcre: number,
    totalVariableCosts: number,
    totalFixedCosts: number,
    totalCosts: number,
    costPerUnit: number,
    costPerAcre: number,
    formatNumber: (v: number) => string
  ): number {
    let currentY = 15;

    // --- Header ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('Cost of Production Summary Report', pageWidth / 2, currentY, { align: 'center' });
    currentY += 7;

    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`${year} ${projectName}`, pageWidth / 2, currentY, { align: 'center' });
    currentY += 6;

    // --- Compact Metadata Table ---
    // A4 page width is 210mm, with margins (14mm each side) = 182mm available
    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 45, fontStyle: 'bold', fontSize: 8 },
        1: { cellWidth: 46, fontSize: 8 },
        2: { cellWidth: 45, fontStyle: 'bold', fontSize: 8 },
        3: { cellWidth: 46, fontSize: 8 },
      },
      head: [['Field', 'Value', 'Field', 'Value']],
      body: [
        ['Commodity', this.copRecord.commodity?.name || '—', 'District', district],
        ['Season', season, 'Production System', productionSystem],
        ['Test Date', testDate.toLocaleDateString(), 'Production Area', `${formatNumber(farmSize).replace('$', '')} ${farmSizeUnit}`],
        ['Total Production', `${formatNumber(totalProduction).replace('$', '')} ${productionUnit}`, 'Yield per Acre', `${formatNumber(yieldPerAcre).replace('$', '')} ${productionUnit}/acre`],
      ],
    });

    currentY = (pdf as any).lastAutoTable.finalY + 10;

    // --- Cost Summary and Analytics Section ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Cost Summary and Analytics', 14, currentY);
    currentY += 6;

    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 90, fontStyle: 'bold' },
        1: { cellWidth: 90, halign: 'right' },
      },
      head: [['Category', 'Amount (BZD)']],
      body: [
        ['Total Variable Costs', formatNumber(totalVariableCosts)],
        ['Total Fixed Costs', formatNumber(totalFixedCosts)],
        ['Total Costs', formatNumber(totalCosts)],
        ['Cost per Unit', formatNumber(costPerUnit)],
        ['Cost per Acre', formatNumber(costPerAcre)],
        ['Yield per Acre', `${formatNumber(yieldPerAcre).replace('$', '')} ${productionUnit}/acre`],
      ],
    });

    return (pdf as any).lastAutoTable.finalY;
  }

  private addCashEnterpriseBudgetPage(
    pdf: jsPDF,
    pageWidth: number,
    year: number,
    projectName: string,
    farmSize: number,
    farmSizeUnit: string,
    yieldPerAcre: number,
    productionUnit: string,
    totalVariableCosts: number,
    totalFixedCosts: number,
    totalCosts: number,
    costPerUnit: number,
    costPerAcre: number,
    variableInputs: any[],
    fixedInputs: any[],
    formatCurrency: (v: number) => string,
    formatNumber: (v: number) => string,
    startY?: number
  ): void {
    // Calculate totalProduction from yieldPerAcre and farmSize
    const totalProduction = yieldPerAcre * farmSize;
    let currentY = startY || 15;

    // Only show header if starting a new page
    if (!startY) {
      // --- Header ---
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.text(`${year} ${projectName}`, pageWidth / 2, currentY, { align: 'center' });
      currentY += 5;

      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Total acres: ${formatNumber(farmSize)}`, 14, currentY);
      pdf.text(`Yield per acre: ${formatNumber(yieldPerAcre).replace('$', '')} ${productionUnit}/acre`, 100, currentY);
      currentY += 6;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.text('Cash Enterprise Budget', pageWidth / 2, currentY, { align: 'center' });
      currentY += 7;
    } else {
      // Continue on same page, just add section header
      currentY += 5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.text('Cash Enterprise Budget', pageWidth / 2, currentY, { align: 'center' });
      currentY += 6;
    }

    // --- Cash Operating Costs Section (Variable Costs) ---
    // Note: Operating Costs = Variable inputs (costType === 'VARIABLE')
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Variable Costs', 14, currentY);
    currentY += 5;

    const operatingCostRows: any[] = [];

    // Add each variable input as a detailed row
    variableInputs.forEach((input: any) => {
      const inputName = input.agriInput?.name || input.agriInputName || '—';
      const quantity = input.quantity || 0;
      const unit = input.unit?.name || '';
      const dosage = input.dosage ? `${input.dosage} ${input.dosageUnit?.name || ''}` : '—';
      const unitCost = input.unitCost || 0;
      const frequency = input.frequency || 1;
      const frequencyUnit = this.formatLabel(input.frequencyUnit || '');
      const total = quantity * unitCost * frequency;
      const applicationDate = input.applicationDate ? new Date(input.applicationDate).toLocaleDateString() : '—';
      const notes = input.notes || '—';

      operatingCostRows.push([
        inputName,
        `${quantity} ${unit}`,
        dosage,
        formatNumber(unitCost).replace('$', ''),
        `${frequency}× ${frequencyUnit}`,
        formatNumber(total).replace('$', ''),
        applicationDate,
        notes,
      ]);
    });

    // Total Variable Costs
    operatingCostRows.push([
      'Total Variable Cost',
      '',
      '',
      '',
      '',
      formatNumber(totalVariableCosts).replace('$', ''),
      '',
      '',
    ]);

    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 20 },
        2: { cellWidth: 18 },
        3: { cellWidth: 18, halign: 'right' },
        4: { cellWidth: 22 },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 20 },
        7: { cellWidth: 26 },
      },
      head: [['Input', 'Quantity', 'Dosage', 'Unit Cost\n(BZD)', 'Frequency', 'Total\n(BZD)', 'Date', 'Notes']],
      body: operatingCostRows,
    });

    currentY = (pdf as any).lastAutoTable.finalY + 8;

    // --- Cash Overhead Costs Section (Fixed Costs) ---
    // Note: Overhead Costs = Fixed inputs (costType === 'FIXED')
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Fixed Costs', 14, currentY);
    currentY += 5;

    const overheadCostRows: any[] = [];

    // Add each fixed input as a detailed row
    fixedInputs.forEach((input: any) => {
      const inputName = input.agriInput?.name || input.agriInputName || '—';
      const quantity = input.quantity || 0;
      const unit = input.unit?.name || '';
      const dosage = input.dosage ? `${input.dosage} ${input.dosageUnit?.name || ''}` : '—';
      const unitCost = input.unitCost || 0;
      const frequency = input.frequency || 1;
      const frequencyUnit = this.formatLabel(input.frequencyUnit || '');
      const total = quantity * unitCost * frequency;
      const applicationDate = input.applicationDate ? new Date(input.applicationDate).toLocaleDateString() : '—';
      const notes = input.notes || '—';

      overheadCostRows.push([
        inputName,
        `${quantity} ${unit}`,
        dosage,
        formatNumber(unitCost).replace('$', ''),
        `${frequency}× ${frequencyUnit}`,
        formatNumber(total).replace('$', ''),
        applicationDate,
        notes,
      ]);
    });

    // Total Fixed Costs
    overheadCostRows.push([
      'Total Fixed Cost',
      '',
      '',
      '',
      '',
      formatNumber(totalFixedCosts).replace('$', ''),
      '',
      '',
    ]);

    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 20 },
        2: { cellWidth: 18 },
        3: { cellWidth: 18, halign: 'right' },
        4: { cellWidth: 22 },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 20 },
        7: { cellWidth: 26 },
      },
      head: [['Input', 'Quantity', 'Dosage', 'Unit Cost\n(BZD)', 'Frequency', 'Total\n(BZD)', 'Date', 'Notes']],
      body: overheadCostRows,
    });
  }

  private addEconomicEnterpriseBudgetPage(
    pdf: jsPDF,
    pageWidth: number,
    year: number,
    projectName: string,
    farmSize: number,
    farmSizeUnit: string,
    yieldPerAcre: number,
    productionUnit: string,
    totalVariableCosts: number,
    totalFixedCosts: number,
    totalCosts: number,
    costPerUnit: number,
    costPerAcre: number,
    variableInputs: any[],
    fixedInputs: any[],
    formatCurrency: (v: number) => string,
    formatNumber: (v: number) => string
  ): number {
    let currentY = 15;

    // --- Header ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text(`${year} ${projectName}`, pageWidth / 2, currentY, { align: 'center' });
    currentY += 5;

    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Total acres: ${formatNumber(farmSize).replace('$', '')}`, 14, currentY);
    pdf.text(`Yield per acre: ${formatNumber(yieldPerAcre).replace('$', '')} ${productionUnit}/acre`, 100, currentY);
    currentY += 6;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text('Economic Enterprise Budget', pageWidth / 2, currentY, { align: 'center' });
    currentY += 8;

    // --- Operating Costs Section (Variable Costs) ---
    // Note: Operating Costs = Variable inputs (costType === 'VARIABLE')
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Operating Costs (Variable Costs)', 14, currentY);
    currentY += 5;

    const operatingCostRows: any[] = [];
    // Calculate totalProduction from yieldPerAcre and farmSize
    const totalProduction = yieldPerAcre * farmSize;

    // Group variable inputs by top-most parent from hierarchy
    const operatingCategories: { [key: string]: any[] } = {};
    variableInputs.forEach((input: any) => {
      const total = (input.quantity || 0) * (input.unitCost || 0) * (input.frequency || 1);
      const costPerAcreItem = farmSize > 0 ? total / farmSize : 0;
      const costPerUnitItem = totalProduction > 0 ? total / totalProduction : 0;

      // Use hierarchy to determine category
      const category = this.extractTopParent(input);

      if (!operatingCategories[category]) {
        operatingCategories[category] = [];
      }
      operatingCategories[category].push({ input, total, costPerAcreItem, costPerUnitItem });
    });

    // Sort categories alphabetically and add to rows
    const sortedCategories = Object.keys(operatingCategories).sort();
    sortedCategories.forEach(category => {
      const items = operatingCategories[category];
      items.forEach((item, idx) => {
        const inputName = item.input.agriInput?.name || item.input.agriInputName || '—';
        const hierarchy = item.input.agriInput?.hierarchy || '';
        // Show hierarchy if available, otherwise just name
        const displayName = hierarchy ? hierarchy : inputName;
        operatingCostRows.push([
          idx === 0 ? category : '',
          displayName.length > 40 ? displayName.substring(0, 40) + '...' : displayName,
          formatNumber(item.costPerUnitItem),
          formatNumber(item.costPerAcreItem),
          formatNumber(item.total),
        ]);
      });
    });

    // Interest on Operating Capital
    operatingCostRows.push(['Interest on Operating Capital', '', formatNumber(0), formatNumber(0), formatNumber(0)]);

    // Total Operating Costs
    operatingCostRows.push([
      'Total Operating Costs',
      '',
      `${formatNumber(costPerUnit)}/${productionUnit}`,
      formatNumber(costPerAcre),
      formatNumber(totalVariableCosts),
    ]);

    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 40 },
        2: { cellWidth: 25, halign: 'right' },
        3: { cellWidth: 25, halign: 'right' },
        4: { cellWidth: 30, halign: 'right' },
      },
      head: [['Category', 'amt applied', `cost per unit\n(Value / ${productionUnit})`, 'cost per acre\n(Value / acre)', 'Enterprise Total\n(Total)']],
      body: operatingCostRows,
    });

    currentY = (pdf as any).lastAutoTable.finalY + 8;

    // --- Ownership and Overhead Costs Section (Fixed Costs) ---
    // Note: Ownership/Overhead Costs = Fixed inputs (costType === 'FIXED')
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Ownership and Overhead Costs (Fixed Costs)', 14, currentY);
    currentY += 5;

    const ownershipCostRows: any[] = [];
    const ownershipCategories: { [key: string]: any[] } = {};

    // Group fixed inputs by top-most parent from hierarchy
    fixedInputs.forEach((input: any) => {
      const total = (input.quantity || 0) * (input.unitCost || 0) * (input.frequency || 1);
      const costPerAcreItem = farmSize > 0 ? total / farmSize : 0;
      const costPerUnitItem = totalProduction > 0 ? total / totalProduction : 0;

      // Use hierarchy to determine category
      const category = this.extractTopParent(input);

      if (!ownershipCategories[category]) {
        ownershipCategories[category] = [];
      }
      ownershipCategories[category].push({ input, total, costPerAcreItem, costPerUnitItem });
    });

    // Sort categories alphabetically and add to rows
    const sortedOwnershipCategories = Object.keys(ownershipCategories).sort();
    sortedOwnershipCategories.forEach(category => {
      const items = ownershipCategories[category];
      items.forEach((item, idx) => {
        const inputName = item.input.agriInput?.name || item.input.agriInputName || '—';
        const hierarchy = item.input.agriInput?.hierarchy || '';
        // Show hierarchy if available, otherwise just name
        const displayName = hierarchy ? hierarchy : inputName;
        ownershipCostRows.push([
          idx === 0 ? category : '',
          displayName.length > 40 ? displayName.substring(0, 40) + '...' : displayName,
          formatNumber(item.costPerUnitItem),
          formatNumber(item.costPerAcreItem),
          formatNumber(item.total),
        ]);
      });
    });

    // Total Ownership and Overhead Costs
    const ownershipCostPerUnit = totalProduction > 0 ? totalFixedCosts / totalProduction : 0;
    ownershipCostRows.push([
      'Total Ownership and Overhead Costs',
      '',
      `${formatNumber(ownershipCostPerUnit)}/${productionUnit}`,
      formatNumber(farmSize > 0 ? totalFixedCosts / farmSize : 0),
      formatNumber(totalFixedCosts),
    ]);

    // Summary Totals
    ownershipCostRows.push([
      'Total Economic Cost',
      '',
      `${formatNumber(costPerUnit)}/${productionUnit}`,
      formatNumber(costPerAcre),
      formatNumber(totalCosts),
    ]);

    autoTable(pdf, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [32, 96, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 40 },
        2: { cellWidth: 25, halign: 'right' },
        3: { cellWidth: 25, halign: 'right' },
        4: { cellWidth: 30, halign: 'right' },
      },
      head: [['Category', 'amt applied', `cost per unit\n(Value / ${productionUnit})`, 'cost per acre\n(Value / acre)', 'Enterprise Total\n(Total)']],
      body: ownershipCostRows,
    });

    return (pdf as any).lastAutoTable.finalY;
  }

  private addNotesSection(
    pdf: jsPDF,
    pageWidth: number,
    notes: string,
    startY: number
  ): void {
    let currentY = startY;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Notes', 14, currentY);
    currentY += 6;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(notes, 14, currentY, {
      maxWidth: pageWidth - 28,
      align: 'left',
    });
  }


  public formatLabel(label: string): string {
    const map: any = {
      PER_SEASON: 'Per Season',
      PER_MONTH: 'Per Month',
      PER_YEAR: 'Per Year',
      ONE_TIME: 'One Time',
    };
    return map[label.toUpperCase()] || label;
  }

  /**
   * Extract top-most parent from hierarchy string
   * Format: "Parent > Child > Grandchild" → returns "Parent"
   * If hierarchy is missing, returns input name or "Other"
   */
  private extractTopParent(input: any): string {
    const hierarchy = input?.agriInput?.hierarchy || input?.hierarchy || '';
    if (hierarchy && hierarchy.trim()) {
      // Split by " > " or ">" and get first segment
      const parts = hierarchy.split(/>/).map((p: string) => p.trim()).filter((p: string) => p.length > 0);
      if (parts.length > 0) {
        return parts[0];
      }
    }
    // Fallback to input name or "Other"
    return input?.agriInput?.name || input?.agriInputName || 'Other';
  }
}
