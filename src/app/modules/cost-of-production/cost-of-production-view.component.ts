import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  ChangeDetectorRef,
  NgZone,
  ElementRef,
  ViewChild,
  AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, map, catchError, tap, finalize } from 'rxjs/operators';

import { CostOfProductionService } from '../../services/cost-of-production.service';
import { PolygonService } from '../../services/polygon.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { AsaApiService } from '../../services/asa.api.service';
import { CostOfProduction } from '../../models/cost-of-production.model';
import { AgriInput } from '../../models/asa.models';
import { toDetailPayload } from '../../services/cop.payload';
import { Chart, ChartConfiguration, ChartOptions, registerables } from 'chart.js';
Chart.register(...registerables);

declare const google: any;

interface Coordinate {
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
}

@Component({
  selector: 'app-cost-of-production-view',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './cost-of-production-view.component.html',
  styleUrls: ['./cost-of-production-view.component.css'],
})
export class CostOfProductionViewComponent implements OnInit, OnDestroy, AfterViewInit {
  copRecord!: CostOfProduction | null;

  // lookups
  units: Array<{ uuid: string; name: string }> = [];
  costTypes = ['VARIABLE', 'FIXED'];
  frequencyUnits = ['PER_SEASON', 'PER_MONTH', 'PER_YEAR', 'ONE_TIME'];

  // modal + ASA combobox
  showAddInputModal = false;
  addInputForm!: FormGroup;
  isSavingInput = false;

  asaInputs: AgriInput[] = [];
  allAsaInputs: Array<{ uuid: string; name: string; hierarchy?: string }> = []; // All ASA inputs with hierarchy
  filteredAsaInputs: Array<{ uuid: string; name: string; hierarchy?: string }> = []; // Filtered results
  aiIsLoading = false;
  aiSearchTerm = '';
  aiResultsOpen = false;
  aiHighlighted = -1;
  aiTotal = 0;
  loading = false;
  isLoading = true;

  private aiSearch$ = new Subject<string>();
  private aiSearchSub?: any;
  selectedAgriInput: { uuid: string; name: string } | null = null;

  isEditingInput = false;
  editingDetail: any | null = null;
  editingDetailUuid: string | null = null;
  isEditDetailOpen = false;

  // map & location
  currentMapType: 'roadmap' | 'satellite' = 'roadmap';
  showMapModal = false;
  selectedLat: number | null = null;
  selectedLng: number | null = null;
  map: any;
  marker: any;
  autocomplete: any;
  private variableChart: Chart | null = null;
  private fixedChart: Chart | null = null;
  private fullscreenVariableChart: Chart | null = null;
  private fullscreenFixedChart: Chart | null = null;
  
  // Fullscreen chart state
  fullscreenChart: string | null = null;
  @ViewChild('mapSearchInput') mapSearchInput!: ElementRef;

  constructor(
      private route: ActivatedRoute,
      private router: Router,
      private fb: FormBuilder,
      private copService: CostOfProductionService,
      private polygonService: PolygonService,
      private confirmationService: ConfirmationService,
      private toastService: ToastService,
      private authService: AuthService,
      private asaApi: AsaApiService,
      private cdr: ChangeDetectorRef,
      private zone: NgZone
  ) {}

  ngOnInit() {
    const uuid = this.route.snapshot.paramMap.get('uuid');
    if (!uuid) return;

    if (!this.canViewCOP()) {
      this.toastService.error('Access Denied', 'You do not have permission to view this record');
      this.router.navigate(['/cost-of-production/list']);
      return;
    }

    this.loadLookups();
    this.loadCopRecord(uuid);
    this.loadAllAsaInputs();
    this.buildAddInputForm();
  }

  ngOnDestroy() {
    this.aiSearchSub?.unsubscribe?.();
  }

  // ---------- Load all ASA inputs with hierarchy (like template create) ----------
  private loadAllAsaInputs(): void {
    const pageSize = 100; // Backend max limit
    let allItems: Array<{ uuid: string; name: string; hierarchy?: string }> = [];
    let totalCount = 0;
    
    // Recursive function to fetch all pages
    const fetchAllPages = (offset: number): void => {
      this.asaApi.list('', pageSize, offset, 'name', 'asc', undefined, undefined).subscribe({
        next: (res: any) => {
          const items = res.items || res.data || (Array.isArray(res) ? res : []);
          const total = res.total || res.meta?.total || 0;
          
          // Store total count from first page
          if (offset === 0 && total > 0) {
            totalCount = total;
          }
          
          // Map items with hierarchy
          const mappedItems = items
            .map((item: any) => ({
              uuid: item.uuid || '',
              name: item.name || '',
              hierarchy: item.hierarchy || ''
            }))
            .filter((item: any) => !!item.uuid);
          
          allItems = [...allItems, ...mappedItems];
          
          // Check if  need to fetch more pages
          const nextOffset = offset + items.length;
          const hasMore = items.length === pageSize && (totalCount === 0 || nextOffset < totalCount);
          
          if (hasMore) {
            // Fetch next page
            fetchAllPages(nextOffset);
          } else {
            // All pages loaded, sort and set the results
            // Sort by hierarchy first (if available), then by name
            this.allAsaInputs = allItems.sort((a, b) => {
              // If both have hierarchy, sort by hierarchy
              if (a.hierarchy && b.hierarchy) {
                const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
                if (hierarchyCompare !== 0) return hierarchyCompare;
              }
              // If only one has hierarchy, prioritize it
              if (a.hierarchy && !b.hierarchy) return -1;
              if (!a.hierarchy && b.hierarchy) return 1;
              // If neither has hierarchy, or hierarchy is equal, sort by name
              return (a.name || '').localeCompare(b.name || '');
            });
            
            // Initialize filtered list
            this.filteredAsaInputs = [...this.allAsaInputs];
            this.asaInputs = this.allAsaInputs as any; // For backward compatibility
            
          }
        },
        error: (err) => {
          console.error('Error loading ASA inputs:', err);
          if (allItems.length === 0) {
            this.toastService.error('Load Error', 'Failed to load inputs from ASA registry.');
          } else {
            //  got some items, use what  have
            this.allAsaInputs = allItems.sort((a, b) => {
              if (a.hierarchy && b.hierarchy) {
                const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
                if (hierarchyCompare !== 0) return hierarchyCompare;
              }
              if (a.hierarchy && !b.hierarchy) return -1;
              if (!a.hierarchy && b.hierarchy) return 1;
              return (a.name || '').localeCompare(b.name || '');
            });
            this.filteredAsaInputs = [...this.allAsaInputs];
            this.asaInputs = this.allAsaInputs as any;
          }
        }
      });
    };
    
    // Start fetching from offset 0
    fetchAllPages(0);
  }

  openAiCombo(): void {
    this.aiResultsOpen = true;
    if (!this.aiSearchTerm && this.filteredAsaInputs.length === 0) {
      this.filteredAsaInputs = [...this.allAsaInputs];
    }
    this.filterAsaInputs();
  }

  closeAiCombo(): void {
    this.aiResultsOpen = false;
    this.aiHighlighted = -1;
  }

  onAiSearchChange(term: string): void {
    this.aiSearchTerm = term || '';
    
    // If the user clears the search, also clear the selected input and form values
    if (!term || term.trim() === '') {
      this.selectedAgriInput = null;
      this.addInputForm.patchValue({
        agriInputUuid: '',
        agriInputName: ''
      }, { emitEvent: false });
    }
    
    this.filterAsaInputs();
    if (!this.aiResultsOpen) this.aiResultsOpen = true;
  }

  private filterAsaInputs(): void {
    const term = this.aiSearchTerm.toLowerCase().trim();
    
    if (!term) {
      this.filteredAsaInputs = [...this.allAsaInputs];
    } else {
      this.filteredAsaInputs = this.allAsaInputs.filter(input => {
        const nameMatch = input.name.toLowerCase().includes(term);
        const hierarchyMatch = input.hierarchy?.toLowerCase().includes(term);
        return nameMatch || hierarchyMatch;
      }).sort((a, b) => {
        // Sort by hierarchy first (if available), then by name
        if (a.hierarchy && b.hierarchy) {
          const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
          if (hierarchyCompare !== 0) return hierarchyCompare;
        }
        if (a.hierarchy && !b.hierarchy) return -1;
        if (!a.hierarchy && b.hierarchy) return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    
    this.asaInputs = this.filteredAsaInputs as any; // For backward compatibility
    this.aiTotal = this.filteredAsaInputs.length;
    if (this.aiHighlighted >= this.filteredAsaInputs.length) this.aiHighlighted = -1;
  }

  selectAi(ai: any, event?: MouseEvent): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const displayName = ai.hierarchy || ai.name;
    this.aiSearchTerm = displayName; // Update search term to show in input
    this.addInputForm.patchValue({ 
      agriInputUuid: ai.uuid,
      agriInputName: ai.name // Store actual name in form (not hierarchy)
    });
    const unitFromAsa =
        (ai as any)?.defaultUnitUuid ||
        (ai as any)?.unitUuid ||
        (ai as any)?.unit?.uuid ||
        (ai as any)?.packageUnitUuid ||
        null;
    if (unitFromAsa) {
      this.addInputForm.patchValue({ unitUuid: String(unitFromAsa) });
    }
    this.selectedAgriInput = { uuid: ai.uuid, name: ai.name };
    this.closeAiCombo();
    this.cdr.markForCheck(); // Ensure form control value is visible
  }

  onAiKeydown(evt: KeyboardEvent): void {
    if (!this.aiResultsOpen) return;
    const max = this.filteredAsaInputs.length - 1;
    if (evt.key === 'ArrowDown') {
      this.aiHighlighted = Math.min(max, this.aiHighlighted + 1);
      evt.preventDefault();
    } else if (evt.key === 'ArrowUp') {
      this.aiHighlighted = Math.max(0, this.aiHighlighted - 1);
      evt.preventDefault();
    } else if (evt.key === 'Enter' && this.aiHighlighted >= 0) {
      this.selectAi(this.filteredAsaInputs[this.aiHighlighted]);
      evt.preventDefault();
    } else if (evt.key === 'Escape') {
      this.closeAiCombo();
    }
  }

  onAiInputBlur(): void {
    // Delay to allow click events on dropdown items to complete
    setTimeout(() => {
      this.closeAiCombo();
    }, 200);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    const el = e.target as HTMLElement;
    // Only close if clicking outside the combobox and not on a dropdown item
    if (!el.closest('.ai-combobox') && !el.closest('.ai-results')) {
      this.closeAiCombo();
    }
  }

  // ---------- Lookups ----------
  private loadLookups(): void {
    this.copService.lookups().subscribe({
      next: (lu: any) => {
        this.units = this.normalizeUnits(lu.units || []);
        this.costTypes = lu.costTypes || ['VARIABLE', 'FIXED'];
        this.frequencyUnits = lu.frequencyUnits || ['PER_SEASON', 'PER_MONTH', 'PER_YEAR', 'ONE_TIME'];
      },
      error: () => {
        this.units = [];
        this.costTypes = ['VARIABLE', 'FIXED'];
        this.frequencyUnits = ['PER_SEASON', 'PER_MONTH', 'PER_YEAR', 'ONE_TIME'];
      },
    });
  }

  private normalizeUnits(raw: any[]): Array<{ uuid: string; name: string }> {
    return (raw || [])
        .map((u: any) => ({
          uuid: u?.uuid ?? u?.id ?? u?.code ?? '',
          name: u?.name ?? u?.label ?? u?.symbol ?? u?.code ?? '',
        }))
        .filter((u) => !!u.uuid);
  }

  private loadCopRecord(uuid: string) {
    this.copService.getCopRecordById(uuid).subscribe({
      next: (record) => {

        // Map fields that might have different names from backend
        if (record) {
          // Handle different field name variations
          if (!record.createdDate && record.createdAt) {
            record.createdDate = record.createdAt;
          }
          if (!record.updatedAt && record.updatedDate) {
            record.updatedAt = record.updatedDate;
          }
          if (!record.updatedAt && record.editedDate) {
            record.updatedAt = record.editedDate;
          }
          if (!record.editedBy && record.updatedBy) {
            record.editedBy = record.updatedBy;
          }
        }
        
        this.copRecord = record;
        // Recompute totals and derived values after loading the record (especially important when created from template)
        this.recomputeTotals();
        this.recomputeDerived();
        setTimeout(() => this.initPreviewMap(), 400);
      },
      error: () => this.toastService.error('Error', 'Failed to load record'),
    });
  }

  // ---------- Add/Edit Input ----------
  addInput(): void {
    this.isEditingInput = false;
    this.editingDetail = null;
    this.showAddInputModal = true;
    this.aiSearchTerm = ''; // Reset search term
    this.selectedAgriInput = null;
    this.addInputForm.reset({
      agriInputUuid: '',
      agriInputName: '',
      costType: 'VARIABLE',
      frequency: 1,
      frequencyUnit: 'PER_SEASON',
    });
    this.filteredAsaInputs = [...this.allAsaInputs]; // Reset filtered list
  }

  editInput(detail: any): void {
    this.isEditingInput = true;
    this.isEditDetailOpen = true;
    this.editingDetail = detail;
    this.editingDetailUuid = detail?.uuid || null;

    // Normalize frequency unit and match it to available options
    const rawFreq = (detail?.frequencyUnit || 'PER_SEASON').toString().trim();
    const normalizedFreq = rawFreq.toUpperCase().replace(/[\s-]/g, '_');
    
    // Find matching frequency unit from the available options (case-insensitive)
    let matchedFreq = normalizedFreq;
    if (this.frequencyUnits && this.frequencyUnits.length > 0) {
      const found = this.frequencyUnits.find(fu => 
        fu.toUpperCase() === normalizedFreq || 
        fu.toUpperCase().replace(/[\s-]/g, '_') === normalizedFreq
      );
      if (found) {
        matchedFreq = found;
      } else if (this.frequencyUnits.includes(normalizedFreq)) {
        matchedFreq = normalizedFreq;
      } else {
        // Fallback to first available or default
        matchedFreq = this.frequencyUnits[0] || 'PER_SEASON';
      }
    }

    const normalizedDate = detail?.applicationDate
        ? new Date(detail.applicationDate).toISOString().split('T')[0]
        : '';

    // Find the input in allAsaInputs to get hierarchy
    let displayName = detail?.agriInput?.name || detail?.agriInputName || '';
    if (detail?.agriInput?.uuid && this.allAsaInputs.length > 0) {
      const input = this.allAsaInputs.find(i => i.uuid === detail.agriInput.uuid);
      if (input) {
        displayName = input.hierarchy || input.name;
      }
    }
    
    const safe = {
      agriInputUuid: detail?.agriInput?.uuid || '',
      agriInputName: displayName,
      quantity: detail?.quantity ?? null,
      unitUuid: detail?.unit?.uuid || '',
      unitCost: detail?.unitCost ?? null,
      costType: (detail?.costType || 'VARIABLE').toUpperCase(),
      frequency: detail?.frequency ?? 1,
      frequencyUnit: matchedFreq,
      dosage: detail?.dosage ?? null,
      dosageUnitUuid: detail?.dosageUnit?.uuid || '',
      applicationDate: normalizedDate,
      notes: detail?.notes || '',
    };

    this.aiSearchTerm = displayName; // Set search term to show in input
    this.addInputForm.patchValue(safe);
    this.cdr.detectChanges();
  }

  cloneInput(detail: any): void {
    // Set to add mode (not edit mode) so it creates a new record
    this.isEditingInput = false;
    this.editingDetailUuid = null;
    this.editingDetail = null;
    this.showAddInputModal = true;

    // Normalize frequency unit and match it to available options
    const rawFreq = (detail?.frequencyUnit || 'PER_SEASON').toString().trim();
    const normalizedFreq = rawFreq.toUpperCase().replace(/[\s-]/g, '_');
    
    // Find matching frequency unit from the available options (case-insensitive)
    let matchedFreq = normalizedFreq;
    if (this.frequencyUnits && this.frequencyUnits.length > 0) {
      const found = this.frequencyUnits.find(fu => 
        fu.toUpperCase() === normalizedFreq || 
        fu.toUpperCase().replace(/[\s-]/g, '_') === normalizedFreq
      );
      if (found) {
        matchedFreq = found;
      } else if (this.frequencyUnits.includes(normalizedFreq)) {
        matchedFreq = normalizedFreq;
      } else {
        // Fallback to first available or default
        matchedFreq = this.frequencyUnits[0] || 'PER_SEASON';
      }
    }

    const normalizedDate = detail?.applicationDate
        ? new Date(detail.applicationDate).toISOString().split('T')[0]
        : '';

    // Find the input in allAsaInputs to get hierarchy
    let displayName = detail?.agriInput?.name || detail?.agriInputName || '';
    if (detail?.agriInput?.uuid && this.allAsaInputs.length > 0) {
      const input = this.allAsaInputs.find(i => i.uuid === detail.agriInput.uuid);
      if (input) {
        displayName = input.hierarchy || input.name;
      }
    }
    
    const safe = {
      agriInputUuid: detail?.agriInput?.uuid || '',
      agriInputName: displayName,
      quantity: detail?.quantity ?? null,
      unitUuid: detail?.unit?.uuid || '',
      unitCost: detail?.unitCost ?? null,
      costType: (detail?.costType || 'VARIABLE').toUpperCase(),
      frequency: detail?.frequency ?? 1,
      frequencyUnit: matchedFreq,
      dosage: detail?.dosage ?? null,
      dosageUnitUuid: detail?.dosageUnit?.uuid || '',
      applicationDate: normalizedDate,
      notes: detail?.notes || '',
    };

    this.aiSearchTerm = displayName; // Set search term to show in input
    this.addInputForm.patchValue(safe);
    this.cdr.detectChanges();
  }

  private buildAddInputForm(): void {
    this.addInputForm = this.fb.group({
      agriInputUuid: [''],
      agriInputName: [''],
      quantity: [null, [Validators.required, Validators.min(0)]],
      unitUuid: ['', Validators.required],
      unitCost: [null, [Validators.required, Validators.min(0)]],
      costType: ['VARIABLE', Validators.required],
      frequency: [1, [Validators.required, Validators.min(1)]],
      frequencyUnit: ['PER_SEASON', Validators.required],
      dosage: [null],
      dosageUnitUuid: [''],
      applicationDate: [''],
      notes: [''],
    });
  }

  submitInput(): void {
    if (this.isEditingInput) this.submitEditInput();
    else this.submitAddInput();
  }

  private submitAddInput(): void {
    if (!this.copRecord?.uuid) return;
    if (this.addInputForm.invalid) {
      this.addInputForm.markAllAsTouched();
      return;
    }

    const v = this.addInputForm.value;
    const payload = {
      ...toDetailPayload(v),
      applicationDate: v.applicationDate
          ? new Date(v.applicationDate + 'T00:00:00Z').toISOString()
          : null,
    };

    this.isSavingInput = true;
    this.copService.addDetail(this.copRecord.uuid, payload).subscribe({
      next: (detail: any) => {
        const list = [...(this.copRecord?.inputDetails || []), detail];
        (this.copRecord as any).inputDetails = list;
        this.toastService.success('Added', 'Input added');
        this.isSavingInput = false;
        this.showAddInputModal = false;
        this.recomputeTotals();
      },
      error: () => {
        this.isSavingInput = false;
        this.toastService.error('Error', 'Failed to add input');
      },
    });
  }

  private submitEditInput(): void {
    if (!this.copRecord?.uuid || !this.editingDetailUuid) return;
    if (this.addInputForm.invalid) {
      this.addInputForm.markAllAsTouched();
      return;
    }

    const v = this.addInputForm.value;
    const body = {
      ...toDetailPayload(v),
      applicationDate: v.applicationDate
          ? new Date(v.applicationDate + 'T00:00:00Z').toISOString()
          : null,
    };

    this.isSavingInput = true;
    this.copService.updateDetail(this.copRecord.uuid, this.editingDetailUuid, body).subscribe({
      next: (saved: any) => {
        const list = [...(this.copRecord?.inputDetails || [])];
        const idx = list.findIndex((d) => d.uuid === this.editingDetailUuid);
        if (idx >= 0) list[idx] = saved;
        else list.push(saved);
        (this.copRecord as any).inputDetails = list;
        this.toastService.success('Saved', 'Input detail updated');
        this.isSavingInput = false;
        this.isEditDetailOpen = false;
        this.recomputeTotals();
      },
      error: () => {
        this.isSavingInput = false;
        this.toastService.error('Error', 'Failed to update input');
      },
    });
  }

  async confirmDeleteInput(detail: any): Promise<void> {
    if (!this.copRecord?.uuid || !detail?.uuid) return;

    const confirmed = await this.confirmationService.confirm({
      title: 'Delete Input',
      message: `Are you sure you want to delete "${detail?.agriInput?.name || detail?.agriInputName || 'this input'}"?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      type: 'danger'
    });

    if (!confirmed) return;

    this.copService.deleteDetail(this.copRecord.uuid, detail.uuid).subscribe({
      next: () => {
        const list = (this.copRecord?.inputDetails || []).filter((d) => d.uuid !== detail.uuid);
        (this.copRecord as any).inputDetails = list;
        this.toastService.success('Deleted', 'Input removed');
        this.recomputeTotals();
      },
      error: () => this.toastService.error('Error', 'Delete failed'),
    });
  }

  // ---------- Permissions ----------
  canViewCOP(): boolean {
    return this.authService.hasPermission('ROLE_VIEW_COP');
  }
  canEditCOP(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_COP');
  }
  canDeleteCOP(): boolean {
    return this.authService.hasPermission('ROLE_DELETE_COP');
  }

  formatLabel(value: string): string {
    if (!value) return '';
    return value
        .replace(/_/g, ' ')
        .replace(/-/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private recomputeTotals(): void {
    if (!this.copRecord) return;
    const details = (this.copRecord.inputDetails || []) as any[];

    let fixed = 0;
    let variable = 0;

    for (const d of details) {
      const qty = Number(d.quantity ?? 0);
      const unitCost = Number(d.unitCost ?? 0);
      const freq = Number(d.frequency ?? 1);
      const subtotal = qty * unitCost * freq;

      const t = (d.costType || 'VARIABLE').toUpperCase();
      if (t === 'FIXED') fixed += subtotal;
      else variable += subtotal;
    }

    (this.copRecord as any).totalFixedCosts = fixed;
    (this.copRecord as any).totalVariableCosts = variable;
    (this.copRecord as any).totalCosts = fixed + variable;
    this.cdr.detectChanges();
  }

  private recomputeDerived(): void {
    if (!this.copRecord) return;
    
    // Calculate yield per acre = totalProduction / farmSize
    const area = Number(this.copRecord.farmSize ?? 0);
    const prod = Number(this.copRecord.totalProduction ?? 0);
    const ypa = area > 0 ? prod / area : null;
    
    (this.copRecord as any).yieldPerAcre = ypa;
    this.cdr.detectChanges();
  }

  getTopInput() {
    const inputs = this.copRecord?.inputDetails || [];
    if (!inputs.length) return null;
    const sorted = [...inputs].map(i => ({
      name: i.agriInput?.name || i.agriInputName || '—',
      total: (i.quantity || 0) * (i.unitCost || 0) * (i.frequency || 1)
    }));
    sorted.sort((a, b) => b.total - a.total);
    return sorted[0];
  }

  // ---------- Map Helpers ----------
  get safeCoords(): { latitude: number; longitude: number } | null {
    const g = this.copRecord?.farmGpsCoordinates as any;
    if (!g) return null;
    const lat = g.latitude ?? g.lat ?? null;
    const lng = g.longitude ?? g.lng ?? null;
    if (lat == null || lng == null) return null;
    return { latitude: lat, longitude: lng };
  }

  openMapModal(): void {
    this.showMapModal = true;
    setTimeout(() => this.initEditMap(), 400);
  }

  closeMapModal(): void {
    this.showMapModal = false;
  }

  toggleMapType(): void {
    this.currentMapType = this.currentMapType === 'roadmap' ? 'satellite' : 'roadmap';
    if (this.map) this.map.setMapTypeId(this.currentMapType);
  }

  useMyLocation(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const coords = new google.maps.LatLng(pos.coords.latitude, pos.coords.longitude);
      this.map.setCenter(coords);
      this.marker.setPosition(coords);
      this.zone.run(() => {
        this.selectedLat = pos.coords.latitude;
        this.selectedLng = pos.coords.longitude;
      });
    });
  }

  private initEditMap(): void {
    const g = this.copRecord?.farmGpsCoordinates as any;
    const lat = g?.latitude ?? g?.lat ?? 17.25;
    const lng = g?.longitude ?? g?.lng ?? -88.77;
    const center = new google.maps.LatLng(lat, lng);

    const mapEl = document.getElementById('copEditMap');
    this.map = new google.maps.Map(mapEl, {
      center,
      zoom: 10,
      mapTypeId: this.currentMapType,
    });

    this.marker = new google.maps.Marker({
      position: center,
      map: this.map,
      draggable: true,
    });

    google.maps.event.addListener(this.marker, 'dragend', (e: any) => {
      this.zone.run(() => {
        this.selectedLat = e.latLng.lat();
        this.selectedLng = e.latLng.lng();
      });
    });

    const input = document.getElementById('mapSearchInput') as HTMLInputElement;
    if (input) {
      const searchBox = new google.maps.places.SearchBox(input);
      this.map.addListener('bounds_changed', () => {
        searchBox.setBounds(this.map.getBounds());
      });
      searchBox.addListener('places_changed', () => {
        const places = searchBox.getPlaces();
        if (places?.length === 0) return;
        const place = places[0];
        if (!place.geometry) return;
        const loc = place.geometry.location;
        this.map.panTo(loc);
        this.marker.setPosition(loc);
        this.zone.run(() => {
          this.selectedLat = loc.lat();
          this.selectedLng = loc.lng();
        });
      });
    }
  }

  saveMapLocation(): void {
    if (!this.copRecord?.uuid || !this.selectedLat || !this.selectedLng) return;
    const coords = { latitude: this.selectedLat, longitude: this.selectedLng };
    this.copService.updateCopRecord(this.copRecord.uuid, {
      ...this.copRecord,
      farmGpsCoordinates: coords,
    }).subscribe({
      next: () => {
        this.toastService.success('Saved', 'Location updated successfully');
        (this.copRecord as any).farmGpsCoordinates = coords;
        this.showMapModal = false;
        this.cdr.detectChanges();
        setTimeout(() => this.initPreviewMap(), 400);
      },
      error: () => this.toastService.error('Error', 'Failed to save location'),
    });
  }

  private initPreviewMap(): void {
    const mapEl = document.getElementById('copMapPreview');
    if (!mapEl || typeof google === 'undefined') return;
    const g = this.copRecord?.farmGpsCoordinates as any;
    const lat = g?.latitude ?? g?.lat ?? 17.25;
    const lng = g?.longitude ?? g?.lng ?? -88.77;
    const center = new google.maps.LatLng(lat, lng);
    const map = new google.maps.Map(mapEl, { center, zoom: 10 });
    new google.maps.Marker({ position: center, map });
  }

  // ---------- Footer Action Buttons ----------
  edit(): void {
    if (this.copRecord?.uuid) {
      this.router.navigate(['/cost-of-production/edit', this.copRecord.uuid]);
    }
  }

  async deleteRecord(): Promise<void> {
    if (!this.copRecord?.uuid) return;

    const confirmed = await this.confirmationService.confirm({
      title: 'Delete Record',
      message: 'Are you sure you want to delete this Cost of Production record?',
      confirmText: 'Delete',
      cancelText: 'Cancel'
    });

    if (!confirmed) return;

    this.copService.deleteCopRecord(this.copRecord.uuid).subscribe({
      next: () => {
        this.toastService.success('Deleted', 'Cost of Production record removed');
        this.router.navigate(['/cost-of-production/list']);
      },
      error: () => this.toastService.error('Error', 'Failed to delete record'),
    });
  }



  updateStatus(): void {
    if (!this.copRecord?.uuid) return;
    const newStatus =
        this.copRecord.status?.toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    this.copService.updateCopRecord(this.copRecord.uuid, {
      ...this.copRecord,
      status: newStatus,
    }).subscribe({
      next: (updated) => {
        (this.copRecord as any).status = updated.status;
        this.toastService.success('Updated', `Status changed to ${updated.status}`);
        this.cdr.detectChanges();
      },
      error: () => this.toastService.error('Error', 'Failed to update status'),
    });
  }

  cancelAddInput(): void {
    this.showAddInputModal = false;
    this.isEditDetailOpen = false;
  }


  // for chart

  ngAfterViewInit(): void {
    setTimeout(() => this.renderCostCharts(), 800);
  }
  private renderCostCharts(): void {
    if (!this.copRecord?.inputDetails?.length) return;

    const details = this.copRecord.inputDetails;
    const variableInputs = details
        .filter((d: any) => (d.costType || '').toUpperCase() === 'VARIABLE')
        .map((d: any) => ({
          name: d.agriInput?.name || d.agriInputName || 'Input',
          total: Number(d.quantity || 0) * Number(d.unitCost || 0) * Number(d.frequency || 1),
        }))
        .sort((a, b) => b.total - a.total);

    const fixedInputs = details
        .filter((d: any) => (d.costType || '').toUpperCase() === 'FIXED')
        .map((d: any) => ({
          name: d.agriInput?.name || d.agriInputName || 'Input',
          total: Number(d.quantity || 0) * Number(d.unitCost || 0) * Number(d.frequency || 1),
        }))
        .sort((a, b) => b.total - a.total);

    const makeChart = (
        canvasId: string,
        title: string,
        data: { name: string; total: number }[],
        color: string
    ): Chart | null => {
      const ctx = document.getElementById(canvasId) as HTMLCanvasElement | null;
      if (!ctx || !data.length) return null;


      const config: ChartConfiguration = {
        type: 'bar',
        data: {
          labels: data.map(d => d.name),
          datasets: [
            {
              label: title,
              data: data.map(d => d.total),
              backgroundColor: color,
              borderWidth: 1,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `BZD ${ctx.parsed.x.toFixed(2)}`,
              },
            },
            datalabels: {
              anchor: 'end',
              align: 'right',
              formatter: (value: number) =>
                  value > 0 ? `BZD ${value.toFixed(2)}` : '',
              color: '#333',
              font: { weight: 'bold', size: 11 },
            },
          },
          scales: {
            x: {
              title: { display: true, text: 'Total Cost (BZD)' },
              ticks: { color: '#444' },
              grid: { display: false },
            },
            y: {
              ticks: { color: '#444' },
              grid: { display: false },
            },
          },
        } as ChartOptions,
      };

      return new Chart(ctx, config);
    };

    if (this.variableChart) this.variableChart.destroy();
    if (this.fixedChart) this.fixedChart.destroy();

    this.variableChart = makeChart('variableCostChart', 'Variable Cost', variableInputs, '#68d391');
    this.fixedChart = makeChart('fixedCostChart', 'Fixed Cost', fixedInputs, '#f6ad55');
  }

  // ========== Fullscreen Chart Methods ==========
  openFullscreen(chartId: string): void {
    this.fullscreenChart = chartId;
    // Re-render charts in fullscreen after a brief delay to ensure DOM is ready
    setTimeout(() => {
      if (chartId === 'variable' && this.variableChart) {
        this.renderFullscreenChart('variable');
      } else if (chartId === 'fixed' && this.fixedChart) {
        this.renderFullscreenChart('fixed');
      }
    }, 100);
  }

  closeFullscreen(): void {
    // Destroy fullscreen charts when closing
    if (this.fullscreenVariableChart) {
      this.fullscreenVariableChart.destroy();
      this.fullscreenVariableChart = null;
    }
    if (this.fullscreenFixedChart) {
      this.fullscreenFixedChart.destroy();
      this.fullscreenFixedChart = null;
    }
    this.fullscreenChart = null;
  }

  private renderFullscreenChart(chartType: 'variable' | 'fixed'): void {
    if (!this.copRecord?.inputDetails?.length) return;

    const details = this.copRecord.inputDetails;
    const isVariable = chartType === 'variable';
    const inputs = details
        .filter((d: any) => (d.costType || '').toUpperCase() === (isVariable ? 'VARIABLE' : 'FIXED'))
        .map((d: any) => ({
          name: d.agriInput?.name || d.agriInputName || 'Input',
          total: Number(d.quantity || 0) * Number(d.unitCost || 0) * Number(d.frequency || 1),
        }))
        .sort((a, b) => b.total - a.total);

    const canvasId = isVariable ? 'fullscreenVariableChart' : 'fullscreenFixedChart';
    const ctx = document.getElementById(canvasId) as HTMLCanvasElement | null;
    if (!ctx || !inputs.length) return;

    // Destroy existing fullscreen chart if it exists
    if (isVariable && this.fullscreenVariableChart) {
      this.fullscreenVariableChart.destroy();
      this.fullscreenVariableChart = null;
    } else if (!isVariable && this.fullscreenFixedChart) {
      this.fullscreenFixedChart.destroy();
      this.fullscreenFixedChart = null;
    }

    const color = isVariable ? '#68d391' : '#f6ad55';
    const title = isVariable ? 'Variable Cost' : 'Fixed Cost';

    const config: ChartConfiguration = {
      type: 'bar',
      data: {
        labels: inputs.map(d => d.name),
        datasets: [
          {
            label: title,
            data: inputs.map(d => d.total),
            backgroundColor: color,
            borderWidth: 1,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `BZD ${ctx.parsed.x.toFixed(2)}`,
            },
          },
          datalabels: {
            anchor: 'end',
            align: 'right',
            formatter: (value: number) =>
                value > 0 ? `BZD ${value.toFixed(2)}` : '',
            color: '#333',
            font: { weight: 'bold', size: 11 },
          },
        },
        scales: {
          x: {
            title: { display: true, text: 'Total Cost (BZD)' },
            ticks: { color: '#444' },
            grid: { display: false },
          },
          y: {
            ticks: { color: '#444' },
            grid: { display: false },
          },
        },
      } as ChartOptions,
    };

    const chart = new Chart(ctx, config);
    if (isVariable) {
      this.fullscreenVariableChart = chart;
    } else {
      this.fullscreenFixedChart = chart;
    }
  }

  // ========== Approval Methods ==========
  canApprove(): boolean {
    return this.authService.hasPermission('ROLE_EDIT_COP');
  }

  approveCop(): void {
    if (!this.copRecord?.uuid) return;
    
    this.confirmationService.promptForInput(
      'Approve Cost of Production',
      'Please provide approval comments for this Cost of Production record.',
      'Approval Comments',
      'Enter your approval comments...'
    ).then((comments) => {
      if (comments) {
        this.copService.approveCop(this.copRecord!.uuid, comments)
            .pipe(switchMap(() => this.copService.getCopRecordById(this.copRecord!.uuid)))
            .subscribe({
              next: (cop) => {
                this.copRecord = cop;
                this.toastService.success('Approved', 'Cost of Production record has been approved successfully.');
              },
              error: (err) => {
                console.error('Failed to approve COP:', err);
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                this.toastService.error('Approval Failed', `Failed to approve: ${errorMessage}`);
              }
            });
      }
    });
  }

  rejectCop(): void {
    if (!this.copRecord?.uuid) return;
    
    this.confirmationService.promptForInput(
      'Reject Cost of Production',
      'Please provide a reason for rejecting this Cost of Production record.',
      'Rejection Reason',
      'Enter the reason for rejection...'
    ).then((comments) => {
      if (comments) {
        this.copService.rejectCop(this.copRecord!.uuid, comments)
            .pipe(switchMap(() => this.copService.getCopRecordById(this.copRecord!.uuid)))
            .subscribe({
              next: (cop) => {
                this.copRecord = cop;
                this.toastService.warning('Rejected', 'Cost of Production record has been rejected.');
              },
              error: (err) => {
                console.error('Failed to reject COP:', err);
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                this.toastService.error('Rejection Failed', `Failed to reject: ${errorMessage}`);
              }
            });
      }
    });
  }

  requestRevision(): void {
    if (!this.copRecord?.uuid) return;
    
    this.confirmationService.promptForInput(
      'Request Revision',
      'Please specify what revisions are needed for this Cost of Production record.',
      'Revision Requirements',
      'Enter revision requirements...'
    ).then((comments) => {
      if (comments) {
        this.copService.requestRevision(this.copRecord!.uuid, comments)
            .pipe(switchMap(() => this.copService.getCopRecordById(this.copRecord!.uuid)))
            .subscribe({
              next: (cop) => {
                this.copRecord = cop;
                this.toastService.info('Revision Requested', 'Revision has been requested. The owner will be notified.');
              },
              error: (err) => {
                console.error('Failed to request revision:', err);
                const errorMessage = err?.error?.message || err?.message || 'Unknown error';
                this.toastService.error('Request Failed', `Failed to request revision: ${errorMessage}`);
              }
            });
      }
    });
  }

  getApprovalStatusTitle(): string {
    if (!this.copRecord?.approvalStatus || this.copRecord.approvalStatus === 'pending') {
      return 'Pending Approval';
    }
    if (this.copRecord.approvalStatus === 'approved') {
      return 'Approved';
    }
    if (this.copRecord.approvalStatus === 'rejected') {
      return 'Rejected';
    }
    if (this.copRecord.approvalStatus === 'revision_requested') {
      return 'Revision Requested';
    }
    return 'Pending Approval';
  }

  getApprovalStatusDescription(): string {
    if (!this.copRecord?.approvalStatus || this.copRecord.approvalStatus === 'pending') {
      return 'This Cost of Production record is awaiting review and approval.';
    }
    if (this.copRecord.approvalStatus === 'approved') {
      const reviewedBy = this.copRecord.reviewedBy || 'Reviewer';
      const reviewedAt = this.copRecord.reviewedAt ? new Date(this.copRecord.reviewedAt).toLocaleDateString() : '';
      return `This record has been approved by ${reviewedBy}${reviewedAt ? ' on ' + reviewedAt : ''}.`;
    }
    if (this.copRecord.approvalStatus === 'rejected') {
      const reviewedBy = this.copRecord.reviewedBy || 'Reviewer';
      const rejectionReason = this.copRecord.rejectionReason || 'No reason provided.';
      return `This record has been rejected by ${reviewedBy}. Reason: ${rejectionReason}`;
    }
    if (this.copRecord.approvalStatus === 'revision_requested') {
      const reviewedBy = this.copRecord.reviewedBy || 'Reviewer';
      const revisionRequirements = this.copRecord.revisionRequirements || 'No specific requirements provided.';
      return `Revision requested by ${reviewedBy}. Requirements: ${revisionRequirements}`;
    }
    return 'This Cost of Production record is awaiting review and approval.';
  }

}
