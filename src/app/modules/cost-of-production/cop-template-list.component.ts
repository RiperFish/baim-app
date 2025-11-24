import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { CopTemplateService, CopTemplate } from '../../services/cop-template.service';

type Ref = { uuid: string; name: string };

@Component({
    selector: 'app-cop-template-list',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './cop-template-list.component.html',
    styleUrls: ['./cop-template-list.component.css'],
})
export class CopTemplateListComponent implements OnInit {
    // data
    isLoading = false;
    templates: CopTemplate[] = [];
    filtered: CopTemplate[] = [];

    // lookups (kept flat string lists to match other modules’ filters)
    commodities: Ref[] = [];
    copTypes: string[] = [];
    productionSystems: string[] = [];
    seasons: string[] = [];
    statuses: string[] = ['DRAFT', 'ACTIVE', 'INACTIVE'];

    // filters (template-driven)
    q = '';
    commodityUuid = '';
    copType = '';
    productionSystem = '';
    season = '';
    status = '';

    constructor(
        private auth: AuthService,
        private toast: ToastService,
        private confirm: ConfirmationService,
        private router: Router,
        private lookups: CostOfProductionService,
        private tmplApi: CopTemplateService,
    ) {}

    ngOnInit(): void {
        this.loadLookups();
        this.loadTemplates();
    }

    private loadLookups(): void {
        this.lookups.lookups().subscribe({
            next: (lu: any) => {
                this.commodities       = (lu.commodities || []).map((c: any) => ({ uuid: c?.uuid || '', name: c?.name || '' })).filter((c: Ref) => !!c.uuid);
                this.copTypes          = lu.copTypes || ['CROP', 'LIVESTOCK', 'AQUACULTURE', 'FORESTRY', 'OTHER'];
                this.productionSystems = lu.productionSystems || ['Conventional', 'Organic'];
                this.seasons           = lu.seasons || ['Dry', 'Wet'];
            },
            error: () => {/* non-blocking */},
        });
    }

    private loadTemplates(): void {
        this.isLoading = true;

        // Service `list` accepts a flexible param bag; using any avoids TS errors if service narrows later.
        const params: any = {
            q: this.q || undefined,
            commodityUuid: this.commodityUuid || undefined,
            copType: this.copType || undefined,
            productionSystem: this.productionSystem || undefined,
            season: this.season || undefined,
            status: this.status || undefined,
            page: 0,
            max: 200,
        };

        this.tmplApi.list(params).subscribe({
            next: (page: any) => {
                this.templates = page?.content || page?.items || page || [];
                this.filtered = this.templates.slice();
                this.isLoading = false;
            },
            error: () => {
                this.toast.error('Templates', 'Failed to load templates');
                this.isLoading = false;
            }
        });
    }

    applyFilters(): void {
        // Keep server-side filter so large sets stay fast
        this.loadTemplates();
    }

    // actions
    create(): void {
        this.router.navigate(['/cost-of-production/templates/create']);
    }

    edit(t: CopTemplate): void {
        const uuid = (t as any)?.uuid;
        if (uuid) this.router.navigate(['/cost-of-production/templates/edit', uuid]);
    }

    delete(t: CopTemplate): void {
        const name = (t as any)?.name || 'this template';
        this.confirm.confirmDelete(name).then(confirmed => {
            if (!confirmed) return;
            const uuid = (t as any)?.uuid;
            if (!uuid) return;
            this.tmplApi.delete(uuid).subscribe({
                next: () => {
                    this.toast.success('Deleted', 'Template removed');
                    this.loadTemplates();
                },
                error: () => this.toast.error('Delete Failed', 'Could not delete template'),
            });
        });
    }

    // perms
    canCreate(): boolean { return this.auth.hasPermission('ROLE_CREATE_COP'); }
    canEdit(): boolean   { return this.auth.hasPermission('ROLE_EDIT_COP'); }
    canDelete(): boolean { return this.auth.hasPermission('ROLE_DELETE_COP') || this.canEdit(); }

    // helpers for table
    getCommodityName(t: CopTemplate): string {
        return (t as any)?.commodity?.name || '—';
    }
    getTags(t: CopTemplate): string {
        const a = [(t as any)?.copType, (t as any)?.productionSystem, (t as any)?.season].filter(Boolean);
        return a.join(' · ');
    }
    getStatusBadgeClass(t: CopTemplate): any {
        const s = String((t as any)?.status || '').toUpperCase();
        return {
            'badge': true,
            'badge-success': s === 'ACTIVE',
            'badge-warning': s === 'DRAFT',
            'badge-danger':  s === 'INACTIVE',
        };
    }
}
