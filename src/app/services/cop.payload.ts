// Normalizes enums and prepares payloads for Cost of Production (COP) operations.

import { normalizeEnumIn } from '../utils/enum-normalizer';

/**
 * Converts an Angular form or local object into a payload
 * suitable for POST/PUT requests to the backend COP endpoints.
 */
// src/app/services/cop.payload.ts

export function toCopPayload(form: any): any {
    if (!form) return {};

    const normalize = (v: string) =>
        typeof v === 'string' ? v.trim().toUpperCase().replace(/[\s-]+/g, '_') : v;

    return {
        name: (form.name && form.name.trim()) || null,
        commodityUuid: form.commodityUuid || null,
        districtUuid: form.districtUuid || null,
        productionUnitUuid: form.productionUnitUuid || null,

        copType: normalize(form.copType),
        productionSystem: normalize(form.productionSystem),
        season: normalize(form.season),
        farmSizeCategory: normalize(form.farmSizeCategory),
        farmSizeUnit: normalize(form.farmSizeUnit),
        status: normalize(form.status),

        farmSize: form.farmSize,
        totalProduction: form.totalProduction,
        yieldPerAcre: form.yieldPerAcre,

        testDate: form.testDate || null,
        dataCollector: form.dataCollector || null,
        farmerName: form.farmerName || null,
        farmerContact: form.farmerContact || null,
        farmAddress: form.farmAddress || null,

        notes: form.notes || null,
    };
}


/**
 * Converts an Angular form or detail object into a payload
 * for individual COP input line (AgriInput Detail).
 */
export function toDetailPayload(form: any) {
    if (!form) return {};

    return {
        agriInputUuid: form.agriInputUuid ?? null,
        agriInputName: form.agriInputName ?? null,
        quantity: form.quantity != null ? Number(form.quantity) : null,
        unitUuid: form.unitUuid ?? null,
        unitCost: form.unitCost != null ? Number(form.unitCost) : null,
        costType: normalizeEnumIn(form.costType, 'out'),
        frequency: form.frequency != null ? Number(form.frequency) : 1,
        frequencyUnit: normalizeEnumIn(form.frequencyUnit, 'out'),
        dosage: form.dosage != null ? Number(form.dosage) : null,
        dosageUnitUuid: form.dosageUnitUuid ?? null,
        applicationDate: form.applicationDate ?? null,
        notes: form.notes ?? null,
        isActive: form.isActive !== false,
    };
}
