import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';

import { CostOfProductionService } from '../../services/cost-of-production.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { CostOfProduction } from '../../models/cost-of-production.model';

type Ref = { uuid: string; name: string };

@Component({
    selector: 'app-cost-of-production-edit',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterModule],
    templateUrl: './cost-of-production-edit.component.html',
    styleUrls: ['./cost-of-production-edit.component.css'],
})
export class CostOfProductionEditComponent implements OnInit {
    form!: FormGroup;
    isSaving = false;
    isLoading = false;
    isEditMode = false;
    recordUuid: string | null = null;

    // Lookups
    seasons: string[] = [];
    productionSystems: string[] = [];
    farmSizeCategories: string[] = [];
    farmSizeUnits: string[] = [];
    copTypes: string[] = [];
    commodities: Ref[] = [];
    districts: Ref[] = [];
    units: Ref[] = [];

    constructor(
        private fb: FormBuilder,
        private copService: CostOfProductionService,
        private toast: ToastService,
        private auth: AuthService,
        private router: Router,
        private route: ActivatedRoute,
        private cdr: ChangeDetectorRef
    ) {}

    downloadRegistrationForm(): void {
        try {
            this.copService.downloadRegistrationFormPdf();
            this.toast.success('Success', 'Registration form downloaded successfully');
        } catch (error) {
            console.error('Error downloading registration form:', error);
            this.toast.error('Error', 'Failed to download registration form');
        }
    }

    ngOnInit(): void {
        const uuid = this.route.snapshot.paramMap.get('uuid');
        this.isEditMode = !!uuid;
        this.recordUuid = uuid;

        if (!this.canEditCOP()) {
            this.toast.error('Access Denied', 'You do not have permission to access this page');
            this.router.navigate(['/cost-of-production/list']);
            return;
        }

        this.buildForm();

        if (this.isEditMode && this.recordUuid) {
            // Load both lookups and record simultaneously
            this.isLoading = true;
            forkJoin({
                lookups: this.copService.lookups(),
                record: this.copService.getCopRecordById(this.recordUuid),
            }).subscribe({
                next: ({ lookups, record }) => {
                    this.bindLookups(lookups);
                    this.bindRecord(record);
                    this.isLoading = false;
                    this.cdr.detectChanges();
                },
                error: () => {
                    this.isLoading = false;
                    this.toast.error('Error', 'Failed to load record data');
                },
            });
        } else {
            // New record → just load lookups
            this.loadLookups(() => {
                this.defaultCopType();
                this.defaultProductionSystem();
                this.defaultProductionUnitToPound();
            });
        }
    }

    private buildForm(): void {
        this.form = this.fb.group({
            name: [''],
            commodityUuid: ['', Validators.required],
            districtUuid: ['', Validators.required],

            copType: ['Crop', Validators.required],
            productionSystem: ['', Validators.required],
            season: ['', Validators.required],
            farmSizeCategory: ['', Validators.required],
            farmSizeUnit: ['ACRES', Validators.required], // Locked to ACRES
            status: ['draft', Validators.required],

            farmSize: [null, [Validators.required, Validators.min(0)]],
            totalProduction: [null, [Validators.min(0)]],
            productionUnitUuid: [''],
            yieldPerAcre: [{ value: null, disabled: true }],

            testDate: [''],
            dataCollector: [''],
            farmerName: [''],
            farmerContact: [''],
            farmAddress: [''],

            notes: [''],
        });

        this.form.get('farmSize')?.valueChanges.subscribe(() => this.recomputeDerived());
        this.form.get('totalProduction')?.valueChanges.subscribe(() => this.recomputeDerived());
    }

    isFieldInvalid(name: string): boolean {
        const c = this.form?.get(name);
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
            'commodityUuid': 'Commodity',
            'districtUuid': 'District',
            'copType': 'Cost of Production Type',
            'productionSystem': 'Production System',
            'season': 'Season',
            'farmSizeCategory': 'Production Area Category',
            'farmSizeUnit': 'Production Area Unit',
            'status': 'Status',
            'farmSize': 'Production Area'
        };
        return labels[fieldName] || fieldName;
    }

    private recomputeDerived(): void {
        const area = Number(this.form.get('farmSize')?.value ?? 0);
        const prod = Number(this.form.get('totalProduction')?.value ?? 0);
        const ypa = area > 0 ? prod / area : null;
        this.form.get('yieldPerAcre')?.setValue(ypa, { emitEvent: false });
    }

    // ---------- Lookups ----------
    private loadLookups(done?: () => void): void {
        this.isLoading = true;
        this.copService.lookups().subscribe({
            next: (lu: any) => {
                this.bindLookups(lu);
                this.isLoading = false;
                done?.();
            },
            error: () => {
                this.toast.error('Lookups', 'Failed to load lookups');
                this.isLoading = false;
                done?.();
            },
        });
    }

    private bindLookups(lu: any): void {
        this.seasons = lu.seasons || [];
        this.productionSystems = lu.productionSystems || [];
        this.farmSizeCategories = lu.farmSizeCategories || [];
        this.farmSizeUnits = lu.farmSizeUnits || [];
        this.copTypes =
            (lu.copTypes && lu.copTypes.length)
                ? lu.copTypes
                : ['Crop', 'Livestock', 'Aquaculture', 'Forestry', 'Other'];

        this.commodities = (lu.commodities || [])
            .map((c: any) => ({ uuid: this.toId(c), name: String(c?.name ?? '') }))
            .filter((c: Ref) => !!c.uuid);

        this.districts = (lu.districts || [])
            .map((d: any) => ({
                uuid: this.toId(d),
                name: String(d?.name ?? d?.label ?? d?.toString?.() ?? ''),
            }))
            .filter((d: Ref) => !!d.uuid);

        this.units = (lu.units || [])
            .map((u: any) => ({
                uuid: String(u?.uuid ?? u?.id ?? u?.code ?? ''),
                name: String(u?.name ?? u?.label ?? u?.symbol ?? u?.code ?? ''),
            }))
            .filter((u: Ref) => !!u.uuid);
    }

    private defaultCopType(): void {
        if (!this.form.get('copType')?.value && this.copTypes.length) {
            this.form.patchValue({ copType: this.copTypes[0] });
        }
    }

    private defaultProductionSystem(): void {
        if (!this.form.get('productionSystem')?.value && this.productionSystems.length) {
            this.form.patchValue({ productionSystem: this.productionSystems[0] });
        }
    }

    private defaultProductionUnitToPound(): void {
        const pound = this.units.find(u => {
            const n = (u.name || '').toLowerCase();
            return n === 'pound' || n === 'lb' || n === 'lbs';
        });
        if (pound) this.form.patchValue({ productionUnitUuid: pound.uuid });
    }

    // ---------- Load existing ----------
    private bindRecord(rec: any): void {
        if (!rec) return;

        // --- District ---
        let districtUuid =
            rec?.district?.uuid ||
            rec?.districtUuid ||
            (typeof rec?.district === 'string'
                ? this.findByNameInsensitive(this.districts, rec.district)?.uuid
                : this.findByNameInsensitive(this.districts, rec?.district?.name)?.uuid) ||
            '';

        // --- Commodity ---
        let commodityUuid =
            rec?.commodity?.uuid ||
            rec?.commodityUuid ||
            (typeof rec?.commodity === 'string'
                ? this.findByNameInsensitive(this.commodities, rec.commodity)?.uuid
                : this.findByNameInsensitive(this.commodities, rec?.commodity?.name)?.uuid) ||
            '';

        // --- Production Unit ---
        let puUuid =
            rec?.productionUnit?.uuid ||
            rec?.productionUnitUuid ||
            (typeof rec?.productionUnit === 'string'
                ? this.findByNameInsensitive(this.units, rec.productionUnit)?.uuid
                : this.findByNameInsensitive(this.units, rec?.productionUnit?.name)?.uuid) ||
            '';

        // --- Normalized Enums ---
        const season = this.pickFrom(rec?.season, this.seasons);
        const productionSystem = this.pickFrom(rec?.productionSystem, this.productionSystems);
        const farmSizeCategory = this.pickFrom(rec?.farmSizeCategory, this.farmSizeCategories);
        // Always use ACRES for farmSizeUnit (locked)
        const farmSizeUnit = 'ACRES';
        const status = this.pickFrom(rec?.status, ['DRAFT', 'ACTIVE', 'INACTIVE']);
        const copType = this.pickFrom(rec?.copType, this.copTypes);

        // --- Patch values into the form ---
        this.form.patchValue({
            name: rec?.name || '',
            commodityUuid: commodityUuid || '',
            districtUuid: districtUuid || '',
            copType: this.normalizeCopType(copType || rec?.copType || 'Crop'),
            productionSystem: productionSystem || '',
            season: season || '',
            farmSizeCategory: farmSizeCategory || '',
            farmSizeUnit: 'ACRES', // Always locked to ACRES
            status: (status || 'DRAFT').toLowerCase(),

            farmSize: rec?.farmSize ?? null,
            totalProduction: rec?.totalProduction ?? null,
            productionUnitUuid: puUuid,
            yieldPerAcre: rec?.yieldPerAcre ?? null,

            testDate: this.extractDate(rec?.testDate),
            dataCollector: rec?.dataCollector || '',
            farmerName: rec?.farmerName || '',
            farmerContact: rec?.farmerContact || '',
            farmAddress: rec?.farmAddress || '',
            notes: rec?.notes || '',
        });

        if (!puUuid) this.defaultProductionUnitToPound();
        this.cdr.detectChanges();
    }


    private findByNameInsensitive<T extends { name: string }>(list: T[], val?: string | null): T | undefined {
        if (!val) return undefined;
        const needle = val.toString().trim().toLowerCase();
        return list.find(x => (x.name || '').toLowerCase() === needle);
    }

    private pickFrom(val: any, options: string[]): string {
        if (!val) return '';
        if (!Array.isArray(options) || options.length === 0) return String(val);
        const s = String(val).trim().toUpperCase().replace(/[\s_-]+/g, '_');
        const normalizedOptions = options.map(o => o.trim().toUpperCase().replace(/[\s_-]+/g, '_'));
        const idx = normalizedOptions.indexOf(s);
        return idx >= 0 ? options[idx] : val;
    }


    private extractDate(dt: any): string | '' {
        if (!dt) return '';
        if (typeof dt === 'string') {
            const m = dt.match(/^(\d{4}-\d{2}-\d{2})/);
            if (m) return m[1];
            const d = new Date(dt);
            if (!isNaN(d.getTime())) return this.toYmd(d);
            return '';
        }
        if (dt instanceof Date) return this.toYmd(dt);
        return '';
    }

    private toYmd(d: Date): string {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    // ---------- Save ----------
    save(): void {

        // Mark all fields as touched and dirty to trigger validation
        this.form.markAllAsTouched();
        this.markFormGroupTouched(this.form);
        
        // Force change detection
        this.cdr.detectChanges();
        setTimeout(() => {
            this.cdr.detectChanges();
        }, 100);
        
        if (!this.form.valid) {
            const missingFields: string[] = [];
            this.collectInvalidFields(this.form, missingFields);
            const fieldLabels = missingFields.map(f => this.getFieldLabel(f)).join(', ');
            this.toast.error('Validation Error', `Please fill in all required fields: ${fieldLabels}`);
            return;
        }

        const raw = this.form.getRawValue();
        
        // Generate default name if not provided
        let name = (raw.name && raw.name.trim()) || null;
        if (!name) {
            const parts: string[] = [];
            
            // Add commodity name
            if (raw.commodityUuid) {
                const commodity = this.commodities.find(c => c.uuid === raw.commodityUuid);
                if (commodity?.name) {
                    parts.push(commodity.name);
                }
            }
            
            // Add district name
            if (raw.districtUuid) {
                const district = this.districts.find(d => d.uuid === raw.districtUuid);
                if (district?.name) {
                    parts.push(district.name);
                }
            }
            
            // Add year from testDate or current year
            let year: number | null = null;
            if (raw.testDate) {
                const date = new Date(raw.testDate);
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
        
        const payload: any = {
            name: name,
            commodityUuid: raw.commodityUuid || null,
            districtUuid: raw.districtUuid || null,
            productionUnitUuid: raw.productionUnitUuid || null,
            copType: raw.copType,
            productionSystem: raw.productionSystem,
            season: raw.season,
            farmSizeCategory: raw.farmSizeCategory,
            farmSizeUnit: 'ACRES', // Always locked to ACRES
            status: raw.status,
            farmSize: raw.farmSize,
            totalProduction: raw.totalProduction,
            yieldPerAcre: raw.yieldPerAcre,
            testDate: raw.testDate || null,
            dataCollector: raw.dataCollector,
            farmerName: raw.farmerName,
            farmerContact: raw.farmerContact,
            farmAddress: raw.farmAddress,
            notes: raw.notes,
        };

        this.isSaving = true;
        const done = () => (this.isSaving = false);

        if (this.isEditMode && this.recordUuid) {
            this.copService.updateCopRecord(this.recordUuid, payload).subscribe({
                next: (updated: any) => {
                    done();
                    this.toast.success('Updated', 'Changes saved successfully');
                    const uuid = updated?.uuid || this.recordUuid;
                    this.router.navigate(['/cost-of-production/view', uuid]);
                },
                error: (err) => {
                    done();
                    // Handle session expiration specifically
                    if (err?.status === 401) {
                        this.toast.error(
                            'Session Expired', 
                            'Your session expired while saving. Please sign in again and try saving your work.'
                        );
                    } else {
                        const msg =
                            err?.error?.message ||
                            (Array.isArray(err?.error?.errors)
                                ? err.error.errors.map((e: any) => e.message || e).join('; ')
                                : 'Failed to save changes');
                        this.toast.error('Save Failed', msg);
                    }
                },
            });
        } else {
            this.copService.create(payload).subscribe({
                next: (created: any) => {
                    done();
                    this.toast.success('Created', 'Cost of Production created successfully');
                    const uuid = created?.uuid ?? created?.id;
                    if (uuid) this.router.navigate(['/cost-of-production/view', uuid]);
                    else this.router.navigate(['/cost-of-production/list']);
                },
                error: (err) => {
                    done();
                    // Handle session expiration specifically
                    if (err?.status === 401) {
                        this.toast.error(
                            'Session Expired', 
                            'Your session expired while creating. Please sign in again and try creating the record again.'
                        );
                    } else {
                        const msg =
                            err?.error?.message ||
                            (Array.isArray(err?.error?.errors)
                                ? err.error.errors.map((e: any) => e.message || e).join('; ')
                                : 'Could not create record');
                        this.toast.error('Create Failed', msg);
                    }
                },
            });
        }
    }

    cancel(): void {
        if (this.isEditMode && this.recordUuid) {
            this.router.navigate(['/cost-of-production/view', this.recordUuid]);
        } else {
            this.router.navigate(['/cost-of-production/list']);
        }
    }

    canEditCOP(): boolean {
        return (
            this.auth.hasPermission('ROLE_EDIT_COP') ||
            this.auth.hasPermission('ROLE_CREATE_COP')
        );
    }

    private toId(val: any): string {
        if (val == null) return '';
        if (typeof val === 'object') {
            const maybe = val.uuid ?? val.id ?? val.code ?? null;
            return maybe != null ? String(maybe) : '';
        }
        return String(val);
    }

    private normalizeCopType(val: string): string {
        if (!val) return '';
        const clean = val.toString().trim().toLowerCase();
        // Match by case-insensitive comparison
        const match = this.copTypes.find(ct => ct.toLowerCase() === clean);
        // Try uppercase variant if still not found
        return match || this.copTypes.find(ct => ct.toUpperCase() === val.toUpperCase()) || this.copTypes[0];
    }
}
