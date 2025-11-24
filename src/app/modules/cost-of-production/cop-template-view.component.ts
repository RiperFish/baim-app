import { Component, OnInit, HostListener, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { CopTemplateService, CopTemplate } from '../../services/cop-template.service';
import { AsaApiService } from '../../services/asa.api.service';
import { ConfirmationService } from '../../services/confirmation.service';

type Ref = { uuid: string; name: string };
type InputOption = { uuid: string; name: string; hierarchy?: string };

@Component({
    selector: 'app-cop-template-view',
    standalone: true,
    imports: [CommonModule, RouterModule, ReactiveFormsModule],
    templateUrl: './cop-template-view.component.html',
    styleUrls: ['./cop-template-view.component.css'],
})
export class CopTemplateViewComponent implements OnInit {
    tmpl?: CopTemplate | any;
    isLoading = false;

    // lookups
    districts: Ref[] = [];
    units: Ref[] = [];
    costTypes: string[] = [];
    frequencyUnits: string[] = [];

    // instantiate (use template) UI
    showInstantiateModal = false;
    instForm!: FormGroup;
    isInstantiating = false;

    // Modal for adding/editing inputs
    showAddInputModal = false;
    isEditingInput = false;
    editingDetailUuid: string | null = null;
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

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private tmplApi: CopTemplateService,
        private copLookups: CostOfProductionService,
        private toast: ToastService,
        private auth: AuthService,
        private fb: FormBuilder,
        private asaApi: AsaApiService,
        private confirmationService: ConfirmationService,
        private cdr: ChangeDetectorRef,
    ) {}

    ngOnInit(): void {
        this.buildInstForm();
        this.buildAddInputForm();
        this.loadLookups(() => {
            const uuid = this.route.snapshot.paramMap.get('uuid');
            if (uuid) this.loadTemplate(uuid);
        });
        this.loadAllAsaInputs();
    }

    // ---------- Loaders ----------
    private loadTemplate(uuid: string): void {
        this.isLoading = true;
        this.tmplApi.show(uuid).subscribe({
            next: (t) => {
                this.tmpl = t || null;
                this.isLoading = false;
            },
            error: () => {
                this.isLoading = false;
                this.toast.error('Template', 'Failed to load template');
                this.router.navigate(['/cost-of-production/templates']);
            }
        });
    }

    private loadAllAsaInputs(): void {
        this.aiIsLoading = true;
        const pageSize = 100;
        const fetchAllPages = (offset: number) => {
            this.asaApi.list('', pageSize, offset, 'name', 'asc').subscribe({
                next: (response: any) => {
                    const items = response?.items || response?.data || response?.content || response || [];
                    const pageInputs: InputOption[] = items
                        .filter((item: any) => item?.uuid && item?.name)
                        .map((item: any) => ({
                            uuid: item.uuid,
                            name: item.name,
                            hierarchy: item.hierarchy || item.categoryName || item.brand || undefined,
                        }));

                    this.allAsaInputs = [...this.allAsaInputs, ...pageInputs];

                    // Check if there are more pages
                    const total = response?.total || response?.meta?.total || 0;
                    const hasMore = items.length === pageSize && (total === 0 || this.allAsaInputs.length < total);

                    if (hasMore) {
                        // Fetch next page
                        fetchAllPages(offset + pageSize);
                    } else {
                        // All pages loaded
                        this.allAsaInputs.sort((a, b) => {
                            if (a.hierarchy && b.hierarchy) {
                                const hierarchyCompare = a.hierarchy.localeCompare(b.hierarchy);
                                if (hierarchyCompare !== 0) return hierarchyCompare;
                            }
                            if (a.hierarchy && !b.hierarchy) return -1;
                            if (!a.hierarchy && b.hierarchy) return 1;
                            return (a.name || '').localeCompare(b.name || '');
                        });
                        this.filteredAsaInputs = [...this.allAsaInputs];
                        this.aiIsLoading = false;
                    }
                },
                error: () => {
                    this.aiIsLoading = false;
                    this.filteredAsaInputs = [...this.allAsaInputs];
                }
            });
        };

        // Start fetching from page 0
        fetchAllPages(0);
    }

    private loadLookups(done?: () => void): void {
        this.copLookups.lookups().subscribe({
            next: (lu: any) => {
                this.districts       = (lu.districts || []) as Ref[];
                this.units           = (lu.units || []) as Ref[];
                this.costTypes       = (lu.costTypes || []) as string[];
                this.frequencyUnits  = (lu.frequencyUnits || []) as string[];
                // default PU to Pound/LB if present (for instantiate form)
                this.defaultProductionUnitToPound();
                done?.();
            },
            error: () => {
                this.toast.error('Lookups', 'Failed to load lookups');
                done?.();
            }
        });
    }

    // ---------- Instantiate (Use Template) ----------
    private buildInstForm(): void {
        this.instForm = this.fb.group({
            name: [''],
            districtUuid: [''],
            testDate: [''], // 'YYYY-MM-DD'
            productionUnitUuid: [''],
            farmSize: [null, [Validators.min(0)]],
            totalProduction: [null, [Validators.min(0)]],
        });
    }

    openInstantiateModal(): void {
        this.showInstantiateModal = true;
        
        // Prepare form values from template defaults
        const formValues: any = {};
        
        // Auto-generate a suggested name based on template name and current year
        if (this.tmpl?.name) {
            const currentYear = new Date().getFullYear();
            const suggestedName = `${this.tmpl.name} - ${currentYear}`;
            formValues.name = suggestedName;
        }
        
        // Populate from template defaults
        if (this.tmpl?.defaultFarmSize != null) {
            formValues.farmSize = this.tmpl.defaultFarmSize;
        }
        
        if (this.tmpl?.productionUnitUuid || this.tmpl?.productionUnit?.uuid) {
            formValues.productionUnitUuid = this.tmpl.productionUnitUuid || this.tmpl.productionUnit?.uuid;
        }
        
        if (this.tmpl?.defaultTotalProduction != null) {
            formValues.totalProduction = this.tmpl.defaultTotalProduction;
        }
        
        // Patch all values at once
        this.instForm.patchValue(formValues);
    }
    closeInstantiateModal(): void {
        this.showInstantiateModal = false;
    }
    isUseTemplateDisabled(): boolean {
        // All fields optional; allow submit as long as  not currently calling API
        return this.isInstantiating;
    }

    instantiateNow(): void {
        if (!this.tmpl?.uuid) return;

        // Build overrides with only truthy values
        const v = this.instForm.value;
        
        // Generate default name if not provided
        let name = (v.name && v.name.trim()) || null;
        if (!name && this.tmpl) {
            const parts: string[] = [];
            
            // Add template name or commodity name
            if (this.tmpl.name) {
                parts.push(this.tmpl.name);
            } else if (this.tmpl.commodity?.name) {
                parts.push(this.tmpl.commodity.name);
            }
            
            // Add district name if selected
            if (v.districtUuid) {
                const district = this.districts.find(d => d.uuid === v.districtUuid);
                if (district?.name) {
                    parts.push(district.name);
                }
            }
            
            // Add year from testDate or current year
            let year: number | null = null;
            if (v.testDate) {
                const date = new Date(v.testDate);
                if (!isNaN(date.getTime())) {
                    year = date.getFullYear();
                }
            }
            if (!year) {
                year = new Date().getFullYear();
            }
            parts.push(String(year));
            
            // Construct name if  have at least one part
            if (parts.length > 0) {
                name = parts.join(' - ');
            }
        }
        
        const overrides: any = {};
        if (name) overrides.name = name;
        if (v.districtUuid) overrides.districtUuid = v.districtUuid;
        if (v.testDate) overrides.testDate = v.testDate;
        if (v.productionUnitUuid) overrides.productionUnitUuid = v.productionUnitUuid;
        if (v.farmSize != null) overrides.farmSize = Number(v.farmSize);
        if (v.totalProduction != null) overrides.totalProduction = Number(v.totalProduction);

        this.isInstantiating = true;
        this.tmplApi.instantiate(this.tmpl.uuid, overrides).subscribe({
            next: (res: any) => {
                this.isInstantiating = false;
                this.closeInstantiateModal();
                const copUuid = res?.uuid;
                if (copUuid) {
                    this.toast.success('Created', 'COP created from template');
                    this.router.navigate(['/cost-of-production/view', copUuid]);
                } else {
                    this.toast.info('Created', 'COP created (no UUID returned); opening list');
                    this.router.navigate(['/cost-of-production/list']);
                }
            },
            error: (err) => {
                this.isInstantiating = false;
                // Handle session expiration specifically
                if (err?.status === 401) {
                    this.toast.error(
                        'Session Expired', 
                        'Your session expired while creating the COP. Please sign in again and try again.'
                    );
                } else {
                    const msg = err?.error?.message || 'Failed to create from template';
                    this.toast.error('Create Failed', msg);
                }
            }
        });
    }

    // ---------- Helpers ----------
    totalForDetail(d: any): number {
        const q = Number(d?.quantity ?? 0);
        const uc = Number(d?.unitCost ?? 0);
        const f = Number(d?.frequency ?? 1);
        return q * uc * (f || 1);
    }

    formatLabel(value: string): string {
        if (!value) return '';
        return value
            .replace(/_/g, ' ')
            .replace(/-/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    getVariableDetails(): any[] {
        return (this.tmpl?.details || []).filter((d: any) => 
            (d?.costType || '').toUpperCase() === 'VARIABLE'
        );
    }

    getFixedDetails(): any[] {
        return (this.tmpl?.details || []).filter((d: any) => 
            (d?.costType || '').toUpperCase() === 'FIXED'
        );
    }

    getTotalVariableCosts(): number {
        return this.getVariableDetails().reduce((sum, d) => sum + this.totalForDetail(d), 0);
    }

    getTotalFixedCosts(): number {
        return this.getFixedDetails().reduce((sum, d) => sum + this.totalForDetail(d), 0);
    }

    getTotalCosts(): number {
        return this.getTotalVariableCosts() + this.getTotalFixedCosts();
    }

    private defaultProductionUnitToPound(): void {
        const pound = this.units.find(u => {
            const n = (u.name || '').toLowerCase();
            return n === 'pound' || n === 'lb' || n === 'lbs';
        });
        if (pound && !this.instForm.get('productionUnitUuid')?.value) {
            this.instForm.patchValue({ productionUnitUuid: pound.uuid });
        }
    }

    // ---------- Add/Edit Input Modal ----------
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

    addInput(): void {
        this.isEditingInput = false;
        this.editingDetailUuid = null;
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

    editInput(detail: any): void {
        if (!detail) return;
        this.isEditingInput = true;
        this.editingDetailUuid = detail?.uuid || null;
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

        // Find the input in allAsaInputs to get hierarchy
        let displayName = detail?.agriInput?.name || detail?.agriInputName || '';
        if (detail?.agriInput?.uuid && this.allAsaInputs.length > 0) {
            const input = this.allAsaInputs.find(i => i.uuid === detail.agriInput.uuid);
            if (input) {
                displayName = input.hierarchy || input.name;
            }
        }

        const safe = {
            agriInputUuid: detail?.agriInput?.uuid || detail?.agriInputUuid || '',
            agriInputName: displayName,
            quantity: detail?.quantity ?? null,
            unitUuid: detail?.unit?.uuid || detail?.unitUuid || '',
            unitCost: detail?.unitCost ?? null,
            costType: (detail?.costType || 'VARIABLE').toUpperCase(),
            frequency: detail?.frequency ?? 1,
            frequencyUnit: matchedFreq,
            dosage: detail?.dosage ?? null,
            dosageUnitUuid: detail?.dosageUnit?.uuid || detail?.dosageUnitUuid || '',
            notes: detail?.notes || '',
        };

        this.aiSearchTerm = displayName;
        this.addInputForm.patchValue(safe);
        if (detail?.agriInput?.uuid || detail?.agriInputUuid) {
            const input = this.allAsaInputs.find(i => i.uuid === (detail.agriInput?.uuid || detail.agriInputUuid));
            if (input) {
                this.selectedAgriInput = { uuid: input.uuid, name: input.name };
            }
        }
        this.filteredAsaInputs = [...this.allAsaInputs];
        this.cdr.detectChanges();
    }

    cloneInput(detail: any): void {
        // Set to add mode (not edit mode) so it creates a new record
        this.isEditingInput = false;
        this.editingDetailUuid = null;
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

        // Find the input in allAsaInputs to get hierarchy
        let displayName = detail?.agriInput?.name || detail?.agriInputName || '';
        if (detail?.agriInput?.uuid && this.allAsaInputs.length > 0) {
            const input = this.allAsaInputs.find(i => i.uuid === detail.agriInput.uuid);
            if (input) {
                displayName = input.hierarchy || input.name;
            }
        }

        const safe = {
            agriInputUuid: detail?.agriInput?.uuid || detail?.agriInputUuid || '',
            agriInputName: displayName,
            quantity: detail?.quantity ?? null,
            unitUuid: detail?.unit?.uuid || detail?.unitUuid || '',
            unitCost: detail?.unitCost ?? null,
            costType: (detail?.costType || 'VARIABLE').toUpperCase(),
            frequency: detail?.frequency ?? 1,
            frequencyUnit: matchedFreq,
            dosage: detail?.dosage ?? null,
            dosageUnitUuid: detail?.dosageUnit?.uuid || detail?.dosageUnitUuid || '',
            notes: detail?.notes || '',
        };

        this.aiSearchTerm = displayName;
        this.addInputForm.patchValue(safe);
        if (detail?.agriInput?.uuid || detail?.agriInputUuid) {
            const input = this.allAsaInputs.find(i => i.uuid === (detail.agriInput?.uuid || detail.agriInputUuid));
            if (input) {
                this.selectedAgriInput = { uuid: input.uuid, name: input.name };
            }
        }
        this.filteredAsaInputs = [...this.allAsaInputs];
        this.cdr.detectChanges();
    }

    cancelAddInput(): void {
        this.showAddInputModal = false;
        this.isEditingInput = false;
        this.editingDetailUuid = null;
        this.aiSearchTerm = '';
        this.selectedAgriInput = null;
        this.aiResultsOpen = false;
    }

    submitInput(): void {
        if (this.isEditingInput) this.submitEditInput();
        else this.submitAddInput();
    }

    private submitAddInput(): void {
        if (!this.tmpl?.uuid) return;
        if (this.addInputForm.invalid) {
            this.addInputForm.markAllAsTouched();
            return;
        }

        const v = this.addInputForm.value;
        const payload = this.buildDetailPayload(v);

        this.isSavingInput = true;
        this.tmplApi.addDetail(this.tmpl.uuid, payload).subscribe({
            next: (detail: any) => {
                if (!this.tmpl.details) this.tmpl.details = [];
                this.tmpl.details = [...this.tmpl.details, detail];
                this.toast.success('Added', 'Input added');
                this.isSavingInput = false;
                this.showAddInputModal = false;
                this.cancelAddInput();
            },
            error: () => {
                this.isSavingInput = false;
                this.toast.error('Error', 'Failed to add input');
            },
        });
    }

    private submitEditInput(): void {
        if (!this.tmpl?.uuid || !this.editingDetailUuid) return;
        if (this.addInputForm.invalid) {
            this.addInputForm.markAllAsTouched();
            return;
        }

        const v = this.addInputForm.value;
        const payload = this.buildDetailPayload(v);

        this.isSavingInput = true;
        this.tmplApi.updateDetail(this.tmpl.uuid, this.editingDetailUuid, payload).subscribe({
            next: (saved: any) => {
                if (!this.tmpl.details) this.tmpl.details = [];
                const idx = this.tmpl.details.findIndex((d: any) => d.uuid === this.editingDetailUuid);
                if (idx >= 0) {
                    this.tmpl.details[idx] = saved;
                } else {
                    this.tmpl.details.push(saved);
                }
                this.toast.success('Saved', 'Input detail updated');
                this.isSavingInput = false;
                this.showAddInputModal = false;
                this.cancelAddInput();
            },
            error: () => {
                this.isSavingInput = false;
                this.toast.error('Error', 'Failed to update input');
            },
        });
    }

    private buildDetailPayload(form: any): any {
        if (!form) return {};

        const normalizeEnum = (v: string) => {
            if (!v) return null;
            return typeof v === 'string' ? v.trim().toUpperCase().replace(/[\s-]+/g, '_') : v;
        };

        return {
            agriInputUuid: form.agriInputUuid ?? null,
            agriInputName: form.agriInputName ?? null,
            quantity: form.quantity != null ? Number(form.quantity) : null,
            unitUuid: form.unitUuid ?? null,
            unitCost: form.unitCost != null ? Number(form.unitCost) : null,
            costType: normalizeEnum(form.costType),
            frequency: form.frequency != null ? Number(form.frequency) : 1,
            frequencyUnit: normalizeEnum(form.frequencyUnit),
            dosage: form.dosage != null ? Number(form.dosage) : null,
            dosageUnitUuid: form.dosageUnitUuid ?? null,
            notes: form.notes ?? null,
            isActive: form.isActive !== false,
        };
    }

    async confirmDeleteInput(detail: any): Promise<void> {
        if (!this.tmpl?.uuid || !detail?.uuid) return;

        const confirmed = await this.confirmationService.confirm({
            title: 'Delete Input',
            message: `Are you sure you want to delete "${detail?.agriInput?.name || detail?.agriInputName || 'this input'}"?`,
            confirmText: 'Delete',
            cancelText: 'Cancel',
            type: 'danger'
        });

        if (!confirmed) return;

        this.tmplApi.deleteDetail(this.tmpl.uuid, detail.uuid).subscribe({
            next: () => {
                if (this.tmpl?.details) {
                    this.tmpl.details = this.tmpl.details.filter((d: any) => d.uuid !== detail.uuid);
                }
                this.toast.success('Deleted', 'Input removed');
            },
            error: () => this.toast.error('Error', 'Delete failed'),
        });
    }

    // ---------- Agri Inputs Search Methods ----------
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
        const unitFromAsa = (ai as any)?.defaultUnitUuid || (ai as any)?.unitUuid || (ai as any)?.unit?.uuid || (ai as any)?.packageUnitUuid || null;
        if (unitFromAsa) {
            this.addInputForm.patchValue({ unitUuid: String(unitFromAsa) });
        }
        this.selectedAgriInput = { uuid: ai.uuid, name: ai.name };
        this.closeAiCombo();
        this.cdr.markForCheck();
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

    @HostListener('document:click', ['$event'])
    onDocClick(e: MouseEvent): void {
        const el = e.target as HTMLElement;
        if (!el.closest('.ai-combobox') && !el.closest('.ai-results')) {
            this.closeAiCombo();
        }
    }

    // ---------- Permissions ----------
    canCreate(): boolean {
        return this.auth.hasPermission('ROLE_CREATE_COP');
    }
    canEdit(): boolean {
        return this.auth.hasPermission('ROLE_EDIT_COP');
    }
    canDelete(): boolean {
        return this.auth.hasPermission('ROLE_DELETE_COP') || this.auth.hasPermission('ROLE_EDIT_COP');
    }
}
