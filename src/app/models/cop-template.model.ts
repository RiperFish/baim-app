export interface CopTemplate {
    uuid: string;
    name: string;
    notes?: string | null;

    commodity?: { uuid: string; name: string } | null;

    copType?: string | null;
    productionSystem?: string | null;
    season?: string | null;
    farmSizeCategory?: string | null;
    farmSizeUnit?: string | null;

    defaultFarmSize?: number | null;
    defaultTotalProduction?: number | null;

    totalVariableCosts?: number | null;
    totalFixedCosts?: number | null;
    totalCosts?: number | null;

    details?: CopTemplateDetail[];

    dateCreated?: string;
    lastUpdated?: string;
    createdBy?: string | null;
    updatedBy?: string | null;
    editedBy?: string | null;
    status?: string | null;
}

export interface CopTemplateDetail {
    uuid: string;

    agriInputUuid?: string | null;
    agriInputName?: string | null;

    unit?: { uuid: string; name: string } | null;
    unitUuid?: string | null;

    quantity?: number | null;
    unitCost?: number | null;
    costType?: string | null;
    frequency?: number | null;
    frequencyUnit?: string | null;
    isActive?: boolean | null;

    dosage?: number | null;
    dosageUnit?: { uuid: string; name: string } | null;
    dosageUnitUuid?: string | null;

    applicationDate?: string | null;
    notes?: string | null;
    comment?: string | null;

    total?: number | null;
}
