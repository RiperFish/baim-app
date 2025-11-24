// src/app/models/cost-of-production.model.ts

export interface Ref {
  uuid: string;
  name?: string;
  category?: string;
  subcategory?: string;
}

export interface Coordinate {
  uuid?: string;
  latitude?: number;
  longitude?: number;
}

export interface CopDetail {
  uuid: string;
  agriInput?: Ref | null;
  unit?: Ref | null;
  quantity?: number;
  unitCost?: number;
  costType?: 'Variable' | 'Fixed' | null;
  frequencyUnit?: 'per day' | 'per week' | 'per season' | 'per month' | 'per year' | 'one-time' | null;
  comment?: string | null;

  // added fields you requested
  dosage?: number | null;
  dosageUnit?: Ref | null;
  applicationDate?: string | null; // ISO
  notes?: string | null;

  dateCreated?: string;
  lastUpdated?: string;
  agriInputName?: string | null;
  frequency?: number | null;

}

// Main COP record
export interface CostOfProduction {
  uuid: string;

  name?: string | null;

  commodity?: any;
  commodityName?: string;
  district?: any;
  districtName?: string;

  farmAddress?: string | null;

  farmerName?: string | null;
  dataCollector?: string | null;
  notes?: string | null;

  // core
  farmSize?: number;
  farmSizeUnit?: 'acres' | 'hectares';
  season?: 'Dry' | 'Wet' | 'Year-round' | string;
  productionSystem?: 'Organic' | 'Rainfed' | 'Irrigated' | 'Conventional' | 'Greenhouse' | string;
  farmSizeCategory?: 'Small' | 'Medium' | 'Large' | string;

  status?: 'active' | 'inactive' | 'draft' | string;
  copType?: string | null;

  unit?: Ref | null;               // area unit if used
  inputDetailsCount?: number;

  // derived / dashboard fields
  totalVariableCosts?: number;
  totalFixedCosts?: number;
  totalCosts?: number;
  costPerUnit?: number;
  costPerAcre?: number;
  totalProduction?: number;
  productionUnit?: string | null;
  yieldPerAcre?: number;

  testDate?: string;               // used for sorting in dashboard
  createdDate?: string;
  createdAt?: string;              // alternative field name from backend
  updatedAt?: string;
  updatedDate?: string;            // alternative field name from backend
  editedDate?: string;             // alternative field name from backend

  // Approval workflow fields
  approvalStatus?: string;
  reviewedBy?: string;
  reviewedAt?: string | Date;
  reviewComments?: string;
  rejectionReason?: string;
  revisionRequirements?: string;

  inputDetails?: CopDetail[];
  farmGpsCoordinates?: Coordinate | null;
  createdBy?: string | null;
  editedBy?: string | null;
  updatedBy?: string | null;
}

// some code imports Cop instead of CostOfProduction
export type Cop = CostOfProduction;

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages?: number;
  size?: number;
  number?: number;
}

export interface CopLookups {
  seasons: string[];
  productionSystems: string[];
  farmSizeCategories: string[];
  farmSizeUnits: string[];
  statuses: string[];
  frequencyUnits: string[];
  costTypes: string[];
  commodities: Ref[];
  districts: Ref[];
  units: Ref[];
}

export interface Commodity extends Ref { isActive?: boolean; }
export interface AgriInput extends Ref {
  isActive?: boolean;
  costType?: 'Variable' | 'Fixed';
  children?: AgriInput[];
}

export interface CopQuery {
  page?: number;
  size?: number;
  q?: string;
  commodityUuid?: string;
  districtUuid?: string;
  season?: string;
  productionSystem?: string;
  status?: string;
}

export interface CopSearchFilters extends Partial<CopQuery> {
  commodity?: string; // some components pass commodity directly
}

export interface CreateCopRequest {
  farmerName?: string | null;
  dataCollector?: string | null;
  notes?: string | null;
  farmSize?: number | null;
  season?: string | null;
  productionSystem?: string | null;
  farmSizeCategory?: string | null;
  farmSizeUnit?: 'acres' | 'hectares' | null;
  status?: string | null;
  copType?: string | null;
  commodityUuid?: string | null;
  districtUuid?: string | null;
  unitUuid?: string | null;
}

export interface CreateCopInputDetailRequest {
  agriInputUuid?: string | null;
  unitUuid?: string | null;
  quantity?: number | null;
  unitCost?: number | null;
  costType?: 'Variable' | 'Fixed' | null;
  frequencyUnit?: string | null;
  comment?: string | null;
  dosage?: number | null;
  dosageUnitUuid?: string | null;
  applicationDate?: string | null;
  notes?: string | null;
}

export interface CopStats {
  totalRecords: number;
  validatedRecords: number;
  pendingValidation: number;
  averageCostPerUnit: number;
  byValidation: Record<string, number>;
  byCommodity: Record<string, number>;
  byDistrict: Record<string, number>;
}
