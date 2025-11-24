export interface AgriInput {
    uuid: string;
    name: string;
    description?: string | null;
    hierarchy: string;
    commodity?: { uuid: string; name: string; hierarchy?: string } | null;
    parent?: { uuid: string; name: string } | null;
    _links?: { self: string; prices: string; traders: string };

    createdDate?: string | Date;
    editedDate?: string | Date;
    createdBy?: any;
    editedBy?: any;

    defaultUnitUuid?: string;
    unitUuid?: string;
    unit?: { uuid?: string; name?: string };
    packageUnitUuid?: string;
}

export interface AgriInputPrice {
    uuid: string;
    agriInput?: { uuid: string; name: string } | null;
    lowPrice?: number | null;
    averagePrice?: number | null;
    highPrice?: number | null;
    agriInputDate: string;  // ISO date
    description?: string | null;
}

export interface AgriInputTrader {
    uuid: string;
    agriInput?: { uuid: string; name: string } | null;
    trader?: { uuid: string; name: string } | null;
    status?: string | null;
    description?: string | null;
}

export interface AsaItem {
    uuid: string;
    name: string;
    category?: string | null;
    unitUuid?: string | null;
    unit?: string | null;
    unitCost?: number | null;
    status?: string | null;
}
