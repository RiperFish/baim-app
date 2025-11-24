import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';

import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { CopTemplateService } from '../../services/cop-template.service';
import { AsaApiService } from '../../services/asa.api.service';
import { environment } from '../../../environments/environment';

import { CopTemplateDetail } from '../../models/cop-template.model';
import { AsaItem } from '../../models/asa.models';
import { AgriInput } from '../../models/asa.models';
import { forkJoin, concat, of } from 'rxjs';
import { expand, takeWhile, toArray, mergeMap } from 'rxjs/operators';

type Ref = { uuid: string; name: string; hierarchy?: string };
type InputOption = { uuid: string; name: string; hierarchy?: string };

@Component({
    selector: 'app-cop-template-edit',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule],
    templateUrl: './cop-template-edit.component.html',
    styleUrls: ['./cop-template-edit.component.css'],
})
export class CopTemplateEditComponent implements OnInit {
    form!: FormGroup;
    isSaving = false;
    isLoading = false;
    isLoadingDetails = false;
    isEdit = false;
    uuid: string | null = null;

    commodities: Ref[] = [];
    copTypes: string[] = [];            // e.g. ['CROP','LIVESTOCK', ...]
    productionSystems: string[] = [];   // e.g. ['CONVENTIONAL','ORGANIC']
    seasons: string[] = [];
    farmSizeCategories: string[] = [];
    farmSizeUnits: string[] = [];
    units: Ref[] = [];
    availableInputs: AsaItem[] = [];
    asaInputs: any[] = [];
    
    // Searchable commodity dropdown
    commoditySearchTerm: string = '';
    filteredCommodityOptions: Ref[] = [];
    showCommodityDropdown: boolean = false;
    commodityDropdownPosition: { top: number; left: number; width: number; direction?: 'up' | 'down'; maxHeight?: number } | null = null;
    
    // Modal for adding/editing inputs
    showAddInputModal = false;
    isEditingInput = false;
    editingInputIndex: number | null = null;
    addInputForm!: FormGroup;
    isSavingInput = false;
    
    // Agri Inputs search for modal
    allAsaInputs: InputOption[] = []; // All Agri Inputs with hierarchy
    filteredAsaInputs: InputOption[] = []; // Filtered results for modal
    aiIsLoading = false;
    aiSearchTerm = '';
    aiResultsOpen = false;
    aiHighlighted = -1;
    selectedAgriInput: { uuid: string; name: string } | null = null;


    // detail enums (hard defaults; still overridden by lookups if present)
    costTypes: string[] = ['VARIABLE', 'FIXED'];
    frequencyUnits: string[] = ['PER_SEASON', 'PER_MONTH', 'PER_WEEK', 'PER_DAY', 'PER_APPLICATION'];

    // editable detail rows (ngModel)
    details: CopTemplateDetail[] = [];

    private http = inject(HttpClient);

    constructor(
        private fb: FormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private auth: AuthService,
        private toast: ToastService,
        private lookups: CostOfProductionService,
        private tmplApi: CopTemplateService,
        private asaService: AsaApiService,
        private cd: ChangeDetectorRef
    ) {}

    ngOnInit(): void {
        this.uuid = this.route.snapshot.paramMap.get('uuid');
        this.isEdit = !!this.uuid;

        if (!this.canEdit()) {
            this.toast.error('Access Denied', 'You do not have permission to access this page');
            this.router.navigate(['/cost-of-production/templates']);
            return;
        }

        this.buildForm();
        this.buildAddInputForm();
        this.loadLookups(() => {
            if (this.isEdit) this.loadTemplate(this.uuid!);
        });
        this.loadAllAsaInputs();
        
        // Subscribe to commodityUuid changes to update search term
        this.form.get('commodityUuid')?.valueChanges.subscribe((commodityUuid) => {
            if (commodityUuid && this.commodities.length > 0) {
                const commodity = this.commodities.find(c => c.uuid === commodityUuid);
                if (commodity) {
                    this.commoditySearchTerm = commodity.hierarchy || commodity.name;
                } else {
                    this.commoditySearchTerm = '';
                }
            } else {
                this.commoditySearchTerm = '';
            }
        });
    }

    private buildForm(): void {
        this.form = this.fb.group({
            name: ['', [Validators.required, Validators.maxLength(200)]],
            commodityUuid: ['', Validators.required],

            // these three are the ones you said weren't showing – they're required and normalized
            copType: ['', Validators.required],            // enum
            productionSystem: ['', Validators.required],   // enum
            season: [''],

            farmSizeCategory: [''],
            farmSizeUnit: ['ACRES'],
            notes: [''],
            status: ['DRAFT', Validators.required],

            // Template Defaults
            defaultFarmSize: [null, [Validators.min(0)]],
            productionUnitUuid: [''],
            defaultTotalProduction: [null, [Validators.min(0)]],
        });
    }

    isFieldInvalid(name: string): boolean {
        const c = this.form.get(name);
        return !!(c && c.invalid && (c.dirty || c.touched));
    }

    private markFormGroupTouched(group: FormGroup): void {
        Object.keys(group.controls).forEach(key => {
            const control = group.get(key);
            if (control) {
                control.markAsTouched();
                control.markAsDirty();
                if (control instanceof FormGroup) {
                    this.markFormGroupTouched(control);
                }
            }
        });
    }

    private collectInvalidFields(group: FormGroup, fields: string[]): void {
        Object.keys(group.controls).forEach(key => {
            const control = group.get(key);
            if (control && control.invalid && (control.dirty || control.touched)) {
                fields.push(key);
                if (control instanceof FormGroup) {
                    this.collectInvalidFields(control, fields);
                }
            }
        });
    }

    private getFieldLabel(fieldName: string): string {
        const labels: { [key: string]: string } = {
            'name': 'Template Name',
            'commodityUuid': 'Commodity',
            'copType': 'COP Type',
            'productionSystem': 'Production System',
            'status': 'Status'
        };
        return labels[fieldName] || fieldName;
    }

    // ---------- Lookups ----------
    private loadLookups(done?: () => void): void {
        this.isLoading = true;
        
        // Load commodities from commodity API endpoint (like Agri Inputs edit component)
        // This ensures hierarchy is included
        const commodityUrl = `${environment.apiUrl}/commodity/list`;
        const commodityRequest = this.http.get<any>(commodityUrl);
        
        // Load other lookups from lookups service
        const lookupsRequest = this.lookups.lookups();
        
        // Load both in parallel
        forkJoin({
            commodities: commodityRequest,
            lookups: lookupsRequest
        }).subscribe({
            next: ({ commodities: commodityRes, lookups: lu }) => {
                // Process commodities from commodity API
                let commodities: any[] = [];
                
                // Handle different response formats
                if (Array.isArray(commodityRes)) {
                    commodities = commodityRes;
                } else if (commodityRes?.items && Array.isArray(commodityRes.items)) {
                    commodities = commodityRes.items;
                } else if (commodityRes?.data && Array.isArray(commodityRes.data)) {
                    commodities = commodityRes.data;
                } else if (commodityRes?.content && Array.isArray(commodityRes.content)) {
                    commodities = commodityRes.content;
                }
                
                // Map commodities with hierarchy - ONLY use uuid, never fall back to id
                this.commodities = commodities
                    .map((c: any): Ref | null => {
                        // ONLY use uuid - never fall back to id
                        if (!c.uuid || typeof c.uuid !== 'string' || c.uuid.trim() === '') {
                            return null;
                        }
                        return {
                            uuid: c.uuid.trim(),
                            name: c.name || '',
                            hierarchy: c.hierarchy || ''
                        };
                    })
                    .filter((c: Ref | null): c is Ref => c !== null)
                    .sort((a: Ref, b: Ref) => {
                        // Sort by hierarchy first (if available), then by name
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
                
                // Initialize filtered commodity options
                this.filteredCommodityOptions = [...this.commodities];

                // enums as UPPERCASE strings (ensure not empty so selects always render)
                // Replace spaces and dashes with underscores for consistency
                const norm = (v: any) => String(v ?? '').trim().replace(/\s+/g, '_').replace(/-/g, '_').toUpperCase();

                const defaultCopTypes = ['CROP', 'LIVESTOCK', 'AQUACULTURE', 'FORESTRY', 'OTHER'];
                this.copTypes = (Array.isArray(lu?.copTypes) && lu.copTypes.length
                    ? lu.copTypes.map(norm)
                    : defaultCopTypes);

                const defaultProdSystems = ['CONVENTIONAL', 'ORGANIC'];
                this.productionSystems = (Array.isArray(lu?.productionSystems) && lu.productionSystems.length
                    ? lu.productionSystems.map(norm)
                    : defaultProdSystems);

                this.seasons = (Array.isArray(lu?.seasons) && lu.seasons.length
                    ? lu.seasons.map(norm)
                    : ['DRY', 'WET']);

                this.farmSizeCategories = (Array.isArray(lu?.farmSizeCategories) && lu.farmSizeCategories.length
                    ? lu.farmSizeCategories.map(norm)
                    : []);

                this.farmSizeUnits = (Array.isArray(lu?.farmSizeUnits) && lu.farmSizeUnits.length
                    ? lu.farmSizeUnits.map(norm)
                    : []);

                // detail enums: prefer backend values if available
                if (Array.isArray(lu?.costTypes) && lu.costTypes.length) {
                    this.costTypes = lu.costTypes.map(norm);
                }
                if (Array.isArray(lu?.frequencyUnits) && lu.frequencyUnits.length) {
                    this.frequencyUnits = lu.frequencyUnits.map(norm);
                }

                // units (uuid + display)
                this.units = (lu?.units || [])
                    .map((u: any) => ({
                        uuid: String(u?.uuid ?? u?.id ?? u?.code ?? ''),
                        name: String(u?.name ?? u?.label ?? u?.symbol ?? u?.code ?? ''),
                    }))
                    .filter((u: Ref) => !!u.uuid);

                this.isLoading = false;
                done?.();
            },
            error: (err) => {
                console.error('Error loading lookups:', err);
                this.isLoading = false;
                done?.();
            }
        });
    }

    // ---------- Load existing template ----------
    private loadTemplate(uuid: string): void {
        this.isLoading = true;
        this.tmplApi.show(uuid).subscribe({
            next: (t: any) => {
                this.isLoading = false;

                // Normalize enums to uppercase so selects bind correctly
                // Replace spaces and dashes with underscores for consistency
                const NU = (v: any) => String(v ?? '').trim().replace(/\s+/g, '_').replace(/-/g, '_').toUpperCase();

                this.form.patchValue({
                    name: t?.name || '',
                    commodityUuid: t?.commodity?.uuid || t?.commodityUuid || '',
                    copType: NU(t?.copType) || '',
                    productionSystem: NU(t?.productionSystem) || '',
                    season: NU(t?.season) || '',
                    farmSizeCategory: NU(t?.farmSizeCategory) || '',
                    farmSizeUnit: NU(t?.farmSizeUnit) || 'ACRES',
                    notes: t?.notes || '',
                    status: NU(t?.status) || 'DRAFT',
                    // Template Defaults
                    defaultFarmSize: t?.defaultFarmSize ?? null,
                    productionUnitUuid: t?.productionUnit?.uuid || t?.productionUnitUuid || '',
                    defaultTotalProduction: t?.defaultTotalProduction ?? null,
                });

                // Details
                this.details = (t?.details || []).map((d: any, index: number) => {
                    const agriInputUuid = d?.agriInput?.uuid || d?.agriInputUuid || '';
                    return {
                        uuid: d?.uuid,
                        agriInputUuid: agriInputUuid,
                        agriInputName: d?.agriInputName || d?.agriInput?.name || '',
                        quantity: d?.quantity ?? null,
                        unitUuid: d?.unit?.uuid || d?.unitUuid || '',
                        unitCost: d?.unitCost ?? null,
                        costType: this.ensureInList(NU(d?.costType), this.costTypes, 'VARIABLE'),
                        frequency: d?.frequency ?? 1,
                        frequencyUnit: this.ensureInList(NU(d?.frequencyUnit), this.frequencyUnits, 'PER_SEASON'),
                        notes: d?.notes || '',
                        isActive: d?.isActive != null ? !!d.isActive : true,
                    };
                });
                

                // keeper: stable order
                this.details.sort((a, b) => (a.agriInputName || '').localeCompare(b.agriInputName || ''));
            },
            error: () => {
                this.isLoading = false;
                this.toast.error('Load Failed', 'Could not load template');
                this.router.navigate(['/cost-of-production/templates']);
            }
        });
    }

    // ---------- Save header ----------
    save(): void {

        // Mark all fields as touched and dirty to trigger validation
        this.form.markAllAsTouched();
        this.markFormGroupTouched(this.form);
        
        // Force change detection
        this.cd.detectChanges();
        setTimeout(() => {
            this.cd.detectChanges();
        }, 100);
        
        if (!this.form.valid) {
            const missingFields: string[] = [];
            this.collectInvalidFields(this.form, missingFields);
            const fieldLabels = missingFields.map(f => this.getFieldLabel(f)).join(', ');
            this.toast.error('Validation Error', `Please fill in all required fields: ${fieldLabels}`);
            return;
        }

        const val = this.form.value;
        // Normalize enum values (replace spaces and dashes with underscores, uppercase)
        const normalizeEnum = (v: any) => v ? String(v).trim().replace(/\s+/g, '_').replace(/-/g, '_').toUpperCase() : null;
        
        const body: any = {
            name: val.name,
            commodityUuid: val.commodityUuid || null,
            copType: normalizeEnum(val.copType),
            productionSystem: normalizeEnum(val.productionSystem),
            season: normalizeEnum(val.season),
            farmSizeCategory: normalizeEnum(val.farmSizeCategory),
            farmSizeUnit: 'ACRES', // Always locked to ACRES
            notes: val.notes || null,
            status: normalizeEnum(val.status),
            // Template Defaults
            defaultFarmSize: val.defaultFarmSize != null ? Number(val.defaultFarmSize) : null,
            productionUnitUuid: val.productionUnitUuid || null,
            defaultTotalProduction: val.defaultTotalProduction != null ? Number(val.defaultTotalProduction) : null,
        };

        this.isSaving = true;
        const done = () => (this.isSaving = false);

        // -------------------------------
        //  UPDATE existing template
        // -------------------------------
        if (this.isEdit && this.uuid) {
            // First update the template header
            this.tmplApi.update(this.uuid, body).subscribe({
                next: () => {
                    // Then save all detail rows
                    this.saveAllDetailRows(() => {
                        done();
                        this.toast.success('Saved', 'Template updated');
                        this.router.navigate(['/cost-of-production/templates/view', this.uuid]);
                    }, (err: any) => {
                        done();
                        this.toast.error('Save Failed', err?.error?.message || 'Could not save details');
                    });
                },
                error: (err) => {
                    done();
                    this.toast.error('Save Failed', err?.error?.message || 'Could not save');
                },
            });
            return;
        }

        // -------------------------------
        //  CREATE new template
        // -------------------------------
        this.tmplApi.create(body).subscribe({
            next: (t: any) => {
                const id = t?.uuid || t?.id;
                if (!id) {
                    done();
                    this.toast.error('Create Failed', 'Template created but no UUID returned.');
                    return;
                }

                // If there are detail lines, save them individually
                if (this.details && this.details.length > 0) {
                    const detailCalls = this.details.map((d) =>
                        this.tmplApi.addDetail(id, d)
                    );

                    forkJoin(detailCalls).subscribe({
                        complete: () => {
                            done();
                            this.toast.success('Created', 'Template and details saved');
                            this.router.navigate(['/cost-of-production/templates/view', id]);
                        },
                        error: (err) => {
                            done();
                            // Handle session expiration specifically
                            if (err?.status === 401) {
                                this.toast.error(
                                    'Session Expired', 
                                    'Your session expired while saving template details. Please sign in again.'
                                );
                            } else {
                                this.toast.warning('Partial Save', 'Template saved but some details may have failed.');
                                this.router.navigate(['/cost-of-production/templates/view', id]);
                            }
                        },
                    });
                } else {
                    done();
                    this.toast.success('Created', 'Template created');
                    this.router.navigate(['/cost-of-production/templates', id]);
                }
            },
            error: (err) => {
                done();
                // Handle session expiration specifically
                if (err?.status === 401) {
                    this.toast.error(
                        'Session Expired', 
                        'Your session expired while creating the template. Please sign in again and try again.'
                    );
                } else {
                    this.toast.error('Create Failed', err?.error?.message || 'Could not create');
                }
            },
        });
    }

    // Save all detail rows when "Save Changes" is clicked
    private saveAllDetailRows(onSuccess: () => void, onError: (err: any) => void): void {
        if (!this.isEdit || !this.uuid) {
            onSuccess(); // No details to save if not in edit mode
            return;
        }

        // At this point,  know this.uuid is not null due to the check above
        const templateUuid = this.uuid;

        // Filter out rows that don't have required fields
        const validDetails = this.details.filter(d => 
            d.agriInputUuid && d.agriInputName && d.unitUuid && d.quantity != null && d.unitCost != null
        );

        if (validDetails.length === 0) {
            onSuccess(); // No valid details to save
            return;
        }

        // Create save operations for each detail row
        const detailCalls = validDetails.map((d) => {
            const body: any = {
                agriInputUuid: d.agriInputUuid || null, // Required by backend to resolve agriInput reference
                agriInputName: d.agriInputName,
                quantity: Number(d.quantity),
                unitUuid: d.unitUuid,
                unitCost: Number(d.unitCost),
                costType: this.ensureInList(d.costType, this.costTypes, 'VARIABLE'),
                frequency: Number(d.frequency || 1),
                frequencyUnit: this.ensureInList(d.frequencyUnit, this.frequencyUnits, 'PER_SEASON'),
                notes: d.notes || null,
                isActive: d.isActive !== false,
            };

            return d.uuid
                ? this.tmplApi.updateDetail(templateUuid, d.uuid, body)
                : this.tmplApi.addDetail(templateUuid, body);
        });

        // Save all details in parallel
        forkJoin(detailCalls).subscribe({
            next: (results: any[]) => {
                // Update UUIDs for newly created rows
                results.forEach((saved: any, index: number) => {
                    const detail = validDetails[index];
                    if (saved?.uuid && !detail.uuid) {
                        detail.uuid = saved.uuid;
                    }
                    // Normalize enums
                    if (saved?.costType) detail.costType = saved.costType;
                    if (saved?.frequencyUnit) detail.frequencyUnit = saved.frequencyUnit;
                });
                onSuccess();
            },
            error: (err) => {
                onError(err);
            }
        });
    }

    // Keep updateDetailRow for potential future use, but it's not called automatically anymore
    private updateDetailRow(d: any): void {
        // Ensure isEdit and uuid are set (defensive check)
        if (!this.isEdit || !this.uuid) {
            console.warn('updateDetailRow: Cannot save - isEdit:', this.isEdit, 'uuid:', this.uuid);
            return;
        }

        // Need minimum fields to avoid backend validation errors
        if (!d.agriInputUuid || !d.agriInputName || !d.unitUuid || d.quantity == null || d.unitCost == null) {
            // Silently return - this is expected when user hasn't filled all required fields yet
            return;
        }

        const body: any = {
            agriInputUuid: d.agriInputUuid || null, // Required by backend to resolve agriInput reference
            agriInputName: d.agriInputName,
            quantity: Number(d.quantity),
            unitUuid: d.unitUuid,
            unitCost: Number(d.unitCost),
            costType: this.ensureInList(d.costType, this.costTypes, 'VARIABLE'),
            frequency: Number(d.frequency || 1),
            frequencyUnit: this.ensureInList(d.frequencyUnit, this.frequencyUnits, 'PER_SEASON'),
            notes: d.notes || null,
            isActive: d.isActive !== false,
        };

        this.isLoadingDetails = true;

        const obs = d.uuid
            ? this.tmplApi.updateDetail(this.uuid, d.uuid, body)
            : this.tmplApi.addDetail(this.uuid, body);

        obs.subscribe({
            next: (saved: any) => {
                this.isLoadingDetails = false;
                d.uuid = saved?.uuid || d.uuid; // reflect server uuid on first save
                // make sure in-memory enums stay normalized
                d.costType = body.costType;
                d.frequencyUnit = body.frequencyUnit;
                this.toast.success('Saved', 'Template line updated');
            },
            error: (err) => {
                this.isLoadingDetails = false;
                this.toast.error('Line Save Failed', err?.error?.message || 'Could not save line');
            }
        });
    }

    deleteDetailRow(d: any, i: number): void {
        if (!this.isEdit || !this.uuid) { this.details.splice(i, 1); return; }
        if (!d.uuid) { this.details.splice(i, 1); return; }

        this.isLoadingDetails = true;
        this.tmplApi.deleteDetail(this.uuid, d.uuid).subscribe({
            next: () => {
                this.isLoadingDetails = false;
                this.details.splice(i, 1);
                this.toast.success('Deleted', 'Template line removed');
            },
            error: () => {
                this.isLoadingDetails = false;
                this.toast.error('Delete Failed', 'Could not remove line');
            }
        });
    }

    // quick totals
    get totalVariable(): number {
        return this.details
            .filter(d => (d.costType || '').toUpperCase() === 'VARIABLE')
            .reduce((s, d) => s + (Number(d.quantity || 0) * Number(d.unitCost || 0) * Number(d.frequency || 1)), 0);
    }
    get totalFixed(): number {
        return this.details
            .filter(d => (d.costType || '').toUpperCase() === 'FIXED')
            .reduce((s, d) => s + (Number(d.quantity || 0) * Number(d.unitCost || 0) * Number(d.frequency || 1)), 0);
    }
    get totalCosts(): number { return this.totalVariable + this.totalFixed; }

    // ---------- perms ----------
    canEdit(): boolean {
        return this.auth.hasPermission('ROLE_EDIT_COP') || this.auth.hasPermission('ROLE_CREATE_COP');
    }

    // ---------- helpers ----------
    private ensureInList(value: any, list: string[], fallback: string): string {
        const norm = String(value ?? '').trim().replace(/\s+/g, '_').toUpperCase();
        return list.includes(norm) ? norm : (list.includes(fallback) ? fallback : (list[0] || fallback));
    }


    // ---------- Load all Agri Inputs with hierarchy ----------
    // Backend has a max limit of 100 per request, so  need to fetch all pages
    private loadAllAsaInputs(): void {
        const pageSize = 100; // Backend max limit
        let allItems: InputOption[] = [];
        let totalCount = 0;
        
        // Recursive function to fetch all pages
        const fetchAllPages = (offset: number): void => {
            this.asaService.list('', pageSize, offset, 'name', 'asc').subscribe({
                next: (res: any) => {
                    const items = res.items || res.data || (Array.isArray(res) ? res : []);
                    const total = res.total || res.meta?.total || 0;
                    
                    // Store total count from first page
                    if (offset === 0 && total > 0) {
                        totalCount = total;
                    }
                    
                    // Map items to InputOption format
                    const mappedItems = items
                        .map((item: AgriInput) => ({
                            uuid: item.uuid || '',
                            name: item.name || '',
                            hierarchy: item.hierarchy || ''
                        }))
                        .filter((item: InputOption) => !!item.uuid);
                    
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
                        this.allAsaInputs = allItems.sort((a: InputOption, b: InputOption) => {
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
                        
                        // Keep asaInputs for backward compatibility
                        this.asaInputs = this.allAsaInputs;
                    }
                },
                error: (err) => {
                    console.error('Error loading Agri Inputs:', err);
                    if (allItems.length === 0) {
                        // Only show error if  got no items at all
                        this.toast.error('Load Error', 'Failed to load inputs from Agri Inputs registry.');
                    } else {
                        //  got some items, use what  have
                        // Sort by hierarchy first (if available), then by name
                        this.allAsaInputs = allItems.sort((a: InputOption, b: InputOption) => {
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
                        this.asaInputs = this.allAsaInputs;
                        this.filteredAsaInputs = [...this.allAsaInputs];
                        
                        this.toast.warning('Partial Load', `Loaded ${allItems.length} Agri Inputs, but some may be missing.`);
                    }
                }
            });
        };
        
        // Start fetching from page 0
        fetchAllPages(0);
    }

    // ---------- Modal Methods ----------
    private buildAddInputForm(): void {
        this.addInputForm = this.fb.group({
            agriInputUuid: ['', Validators.required],
            agriInputName: [''],
            quantity: [null, [Validators.required, Validators.min(0)]],
            unitUuid: ['', Validators.required],
            unitCost: [null, [Validators.required, Validators.min(0)]],
            costType: ['VARIABLE', Validators.required],
            frequency: [1, [Validators.required, Validators.min(1)]],
            frequencyUnit: ['PER_SEASON', Validators.required],
            dosage: [null],
            dosageUnitUuid: [''],
            notes: [''],
        });
    }

    addNewInput(): void {
        // Add new input at the top of the list
        this.isEditingInput = false;
        this.editingInputIndex = null; // null means add to top
        this.showAddInputModal = true;
        this.aiSearchTerm = '';
        this.selectedAgriInput = null;
        this.addInputForm.reset({
            agriInputUuid: '',
            agriInputName: '',
            costType: 'VARIABLE',
            frequency: 1,
            frequencyUnit: 'PER_SEASON',
        });
        this.filteredAsaInputs = [...this.allAsaInputs];
    }

    addInput(index: number): void {
        this.isEditingInput = false;
        this.editingInputIndex = index;
        this.showAddInputModal = true;
        this.aiSearchTerm = '';
        this.selectedAgriInput = null;
        this.addInputForm.reset({
            agriInputUuid: '',
            agriInputName: '',
            costType: 'VARIABLE',
            frequency: 1,
            frequencyUnit: 'PER_SEASON',
        });
        this.filteredAsaInputs = [...this.allAsaInputs];
    }

    editInput(index: number): void {
        const detail = this.details[index];
        if (!detail) return;

        this.isEditingInput = true;
        this.editingInputIndex = index;
        this.showAddInputModal = true;

        const normalizedFreq = (detail.frequencyUnit || 'PER_SEASON')
            .toString()
            .trim()
            .toUpperCase()
            .replace(/[\s-]/g, '_');

        // Find the input in allAsaInputs to get hierarchy
        let displayName = detail.agriInputName || '';
        if (detail.agriInputUuid && this.allAsaInputs.length > 0) {
            const input = this.allAsaInputs.find(i => i.uuid === detail.agriInputUuid);
            if (input) {
                displayName = input.hierarchy || input.name;
            }
        }

        const safe = {
            agriInputUuid: detail.agriInputUuid || '',
            agriInputName: displayName,
            quantity: detail.quantity ?? null,
            unitUuid: detail.unitUuid || '',
            unitCost: detail.unitCost ?? null,
            costType: (detail.costType || 'VARIABLE').toUpperCase(),
            frequency: detail.frequency ?? 1,
            frequencyUnit: normalizedFreq,
            dosage: detail.dosage ?? null,
            dosageUnitUuid: detail.dosageUnitUuid || '',
            notes: detail.notes || '',
        };

        this.aiSearchTerm = displayName;
        this.addInputForm.patchValue(safe);
        if (detail.agriInputUuid) {
            const input = this.allAsaInputs.find(i => i.uuid === detail.agriInputUuid);
            if (input) {
                this.selectedAgriInput = { uuid: input.uuid, name: input.name };
            }
        }
        this.filteredAsaInputs = [...this.allAsaInputs];
    }

    cancelAddInput(): void {
        this.showAddInputModal = false;
        this.isEditingInput = false;
        this.editingInputIndex = null;
        this.aiSearchTerm = '';
        this.selectedAgriInput = null;
        this.aiResultsOpen = false;
    }

    submitInput(): void {
        if (this.addInputForm.invalid) {
            this.addInputForm.markAllAsTouched();
            return;
        }

        const formValue = this.addInputForm.value;
        const detailData: CopTemplateDetail = {
            uuid: this.isEditingInput && this.editingInputIndex !== null && this.details[this.editingInputIndex]?.uuid 
                ? this.details[this.editingInputIndex].uuid 
                : '',
            agriInputUuid: formValue.agriInputUuid,
            agriInputName: formValue.agriInputName || this.selectedAgriInput?.name || '',
            quantity: formValue.quantity,
            unitUuid: formValue.unitUuid,
            unitCost: formValue.unitCost,
            costType: this.ensureInList(formValue.costType, this.costTypes, 'VARIABLE'),
            frequency: formValue.frequency || 1,
            frequencyUnit: this.ensureInList(formValue.frequencyUnit, this.frequencyUnits, 'PER_SEASON'),
            dosage: formValue.dosage || null,
            dosageUnitUuid: formValue.dosageUnitUuid || '',
            notes: formValue.notes || '',
            isActive: true,
        };

        if (this.isEditingInput && this.editingInputIndex !== null) {
            // Update existing detail
            this.details[this.editingInputIndex] = { ...this.details[this.editingInputIndex], ...detailData };
        } else if (this.editingInputIndex !== null) {
            // Add new detail at specified index (when clicking "Add Input" in a specific row)
            this.details[this.editingInputIndex] = detailData;
        } else {
            // Add to top (when clicking "Add Input" button in header)
            this.details = [detailData, ...this.details];
        }

        this.cancelAddInput();
        this.toast.success('Saved', 'Input saved');
    }

    // ---------- Agri Inputs Search Methods (for modal) ----------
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
                if (a.hierarchy && b.hierarchy) {
                    const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
                    if (hierarchyCompare !== 0) return hierarchyCompare;
                }
                if (a.hierarchy && !b.hierarchy) return -1;
                if (!a.hierarchy && b.hierarchy) return 1;
                return (a.name || '').localeCompare(b.name || '');
            });
        }
        
        if (this.aiHighlighted >= this.filteredAsaInputs.length) this.aiHighlighted = -1;
    }

    selectAi(ai: InputOption, event?: MouseEvent): void {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const displayName = ai.hierarchy || ai.name;
        this.aiSearchTerm = displayName;
        this.addInputForm.patchValue({ 
            agriInputUuid: ai.uuid,
            agriInputName: ai.name
        });
        this.selectedAgriInput = { uuid: ai.uuid, name: ai.name };
        this.closeAiCombo();
        this.cd.detectChanges();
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
        setTimeout(() => {
            this.closeAiCombo();
        }, 200);
    }

    formatLabel(value: string): string {
        if (!value) return '';
        return value
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (l) => l.toUpperCase());
    }

    // ---------- Searchable Commodity Dropdown Methods ----------
    onCommoditySearchChange(searchTerm: string): void {
        this.commoditySearchTerm = searchTerm;
        const term = searchTerm.toLowerCase().trim();
        
        if (!term) {
            this.filteredCommodityOptions = [...this.commodities];
        } else {
            this.filteredCommodityOptions = this.commodities.filter(c => {
                const nameMatch = c.name.toLowerCase().includes(term);
                const hierarchyMatch = c.hierarchy?.toLowerCase().includes(term);
                return nameMatch || hierarchyMatch;
            }).sort((a, b) => {
                // Sort by hierarchy first (if available), then by name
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
        }
        
        this.showCommodityDropdown = true;
    }

    selectCommodity(commodity: Ref): void {
        this.form.patchValue({ commodityUuid: commodity.uuid });
        this.commoditySearchTerm = commodity.hierarchy || commodity.name;
        this.showCommodityDropdown = false;
    }

    onCommodityInputFocus(event?: Event): void {
        this.showCommodityDropdown = true;
        if (!this.commoditySearchTerm) {
            this.filteredCommodityOptions = [...this.commodities];
        }
        if (event && event.target) {
            this.calculateCommodityDropdownPosition(event.target as HTMLElement);
        }
    }

    onCommodityInputBlur(): void {
        // Delay to allow click events on dropdown items
        setTimeout(() => {
            this.showCommodityDropdown = false;
            this.commodityDropdownPosition = null;
        }, 200);
    }

    private calculateCommodityDropdownPosition(inputElement: HTMLElement): void {
        const rect = inputElement.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        
        // Calculate available space below and above
        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;
        const dropdownMaxHeight = 400; // Preferred max height
        const minSpace = 100; // Minimum space needed
        
        // Determine direction and max height
        let direction: 'up' | 'down' = 'down';
        let top: number;
        let maxHeight: number;
        
        if (spaceBelow >= dropdownMaxHeight || (spaceBelow >= minSpace && spaceBelow >= spaceAbove)) {
            // Enough space below, position downward
            direction = 'down';
            top = rect.bottom;
            maxHeight = Math.min(dropdownMaxHeight, spaceBelow - 10); // 10px padding from bottom
        } else if (spaceAbove >= dropdownMaxHeight || (spaceAbove >= minSpace && spaceAbove > spaceBelow)) {
            // Better to position upward
            direction = 'up';
            // Position above the input
            const estimatedHeight = Math.min(dropdownMaxHeight, spaceAbove - 10);
            top = rect.top - estimatedHeight;
            maxHeight = estimatedHeight;
        } else {
            // Not enough space either way, use available space
            if (spaceBelow >= spaceAbove) {
                direction = 'down';
                top = rect.bottom;
                maxHeight = Math.max(spaceBelow - 10, 150); // At least 150px
            } else {
                direction = 'up';
                top = rect.top - Math.max(spaceAbove - 10, 150);
                maxHeight = Math.max(spaceAbove - 10, 150);
            }
        }
        
        // Ensure dropdown doesn't go off-screen horizontally
        const isMobile = viewportWidth < 768;
        let left: number;
        let width: number;
        
        if (isMobile) {
            // On mobile, use full width with margins
            left = 10;
            width = viewportWidth - 20;
        } else {
            // On desktop, match input width but ensure it doesn't go off-screen
            left = Math.max(10, Math.min(rect.left, viewportWidth - rect.width - 10));
            width = Math.min(rect.width, viewportWidth - left - 10);
        }
        
        this.commodityDropdownPosition = {
            top,
            left,
            width,
            direction,
            maxHeight
        };
    }

    getCommodityDropdownTop(): number {
        return this.commodityDropdownPosition?.top ?? 0;
    }

    getCommodityDropdownLeft(): number {
        return this.commodityDropdownPosition?.left ?? 0;
    }

    getCommodityDropdownWidth(): number {
        return this.commodityDropdownPosition?.width ?? 300;
    }

    getCommodityDropdownMaxHeight(): number {
        return this.commodityDropdownPosition?.maxHeight ?? 400;
    }

    getCommodityDropdownDirection(): 'up' | 'down' {
        return this.commodityDropdownPosition?.direction ?? 'down';
    }

    getCommodityDisplayValue(): string {
        const commodityUuid = this.form.get('commodityUuid')?.value;
        if (commodityUuid && this.commodities.length > 0) {
            const commodity = this.commodities.find(c => c.uuid === commodityUuid);
            if (commodity) {
                return commodity.hierarchy || commodity.name;
            }
        }
        return '';
    }


    addDetailRow(): void {
        const newIndex = 0; // New items appear at top, so index is always 0
        this.details = [
            {
                uuid: '',
                agriInputUuid: '',
                agriInputName: '',
                quantity: null,
                unitUuid: '',
                unitCost: null,
                costType: 'VARIABLE',
                frequency: 0,
                frequencyUnit: 'PER_SEASON',
                notes: '',
                isActive: true
            },
            ...this.details
        ];
    }
}
