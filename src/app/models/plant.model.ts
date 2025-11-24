// Plant Species and Varieties Models for New API Contract

export type SortOrder = 'asc' | 'desc';

export interface Page<T> {
  total: number;
  offset: number;
  max: number;
  data: T[];
}

export enum PlantCategory {
  FRUIT = 'FRUIT',
  VEGETABLE = 'VEGETABLE',
  ORNAMENTAL = 'ORNAMENTAL',
  HERB = 'HERB',
  GRAIN = 'GRAIN',
  LEGUME = 'LEGUME',
  ROOT = 'ROOT',
  TUBER = 'TUBER',
  SPICE = 'SPICE',
  TREE = 'TREE',
  SHRUB = 'SHRUB',
  VINE = 'VINE',
  OTHER = 'OTHER'
}

export enum PropagationMethod {
  SEED = 'SEED',
  CUTTING = 'CUTTING',
  GRAFTING = 'GRAFTING',
  TISSUE_CULTURE = 'TISSUE_CULTURE',
  LAYERING = 'LAYERING',
  DIVISION = 'DIVISION',
  OTHER = 'OTHER'
}

export interface AuditStamp {
  createdBy?: string | null;  // User name (firstName lastName) or username
  editedBy?: string | null;   // User name (firstName lastName) or username
  createdDate?: string | null;  // ISO-8601 string
  editedDate?: string | null;   // ISO-8601 string
}

// Plant Species Model
export interface PlantSpecies extends AuditStamp {
  id?: number;
  plantId?: string;
  code?: string | null;
  commonName: string;
  scientificName?: string | null;
  speciesName?: string | null;
  family?: string | null;
  category?: PlantCategory | null;
  uuid?: string;
  description?: string | null;
  sortOrder?: number | null;
  plantPriority?: boolean;
  marketPlant?: boolean;
  isActive?: boolean;
  deleted?: boolean;

  imageUrl?: string | null;
  imageFileName?: string | null;
  imageFileType?: string | null;
  imageFileSize?: number | null;
}

// Plant Variety Model
export interface PlantVariety extends AuditStamp {
  id?: number;
  speciesId?: number; // Legacy field - deprecated
  speciesUuid?: string; // Primary field for species relationship

  plantId?: string;
  code?: string | null;
  commonName: string;
  varietyName?: string | null;
  scientificName?: string | null;
  family?: string | null;
  category?: PlantCategory | null;

  uuid?: string;
  description?: string | null;
  sortOrder?: number | null;

  propagationMethod?: PropagationMethod | null;
  maturityDays?: number | null;
  averageYieldKg?: number | null;
  climate?: string | null;
  soil?: string | null;
  characteristics?: string | null;
  uses?: string | null;
  attributesJson?: string | null;

  plantPriority?: boolean;
  marketPlant?: boolean;
  isActive?: boolean;
  deleted?: boolean;

  imageUrl?: string | null;
  imageFileName?: string | null;
  imageFileType?: string | null;
  imageFileSize?: number | null;
}

// Query interfaces
export interface SpeciesQuery {
  commonName?: string;
  scientificName?: string;
  family?: string;
  category?: PlantCategory | string;
  plantPriority?: boolean;
  marketPlant?: boolean;
  isActive?: boolean;

  max?: number;      // default 20, server cap 200
  offset?: number;   // default 0
  sort?: string;     // default 'commonName'
  order?: SortOrder; // default 'asc'
}

export interface VarietyQuery {
  speciesId?: number; // Legacy field for compatibility
  speciesUuid?: string; // New UUID-based field
  commonName?: string;
  varietyName?: string;
  scientificName?: string;
  family?: string;
  category?: PlantCategory | string;
  propagationMethod?: PropagationMethod | string;
  plantPriority?: boolean;
  marketPlant?: boolean;
  isActive?: boolean;

  max?: number;
  offset?: number;
  sort?: string;
  order?: SortOrder;
}

// Create/Update DTOs
export interface CreatePlantSpeciesRequest {
  commonName: string;
  scientificName?: string;
  speciesName?: string;
  family?: string;
  category?: PlantCategory;
  description?: string;
  plantPriority?: boolean;
  marketPlant?: boolean;
  sortOrder?: number;
  code?: string;
  isActive?: boolean;
}

export interface CreatePlantVarietyRequest {
  speciesId?: number; // Legacy field for compatibility
  speciesUuid?: string; // New UUID-based field for backend
  commonName: string;
  varietyName?: string;
  scientificName?: string;
  family?: string;
  category?: PlantCategory;
  description?: string;
  propagationMethod?: PropagationMethod;
  maturityDays?: number;
  averageYieldKg?: number;
  climate?: string;
  soil?: string;
  characteristics?: string;
  uses?: string;
  attributesJson?: string;
  plantPriority?: boolean;
  marketPlant?: boolean;
  sortOrder?: number;
  code?: string;
  isActive?: boolean;
}

// Statistics interfaces
export interface PlantStats {
  totalSpecies: number;
  totalVarieties: number;
  activeSpecies: number;
  activeVarieties: number;
  byCategory: { [category: string]: number };
  byPropagationMethod: { [method: string]: number };
  byFamily: { [family: string]: number };
  prioritySpecies: number;
  marketableSpecies: number;
  priorityVarieties: number;
  marketableVarieties: number;
}