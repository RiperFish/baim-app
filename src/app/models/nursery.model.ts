import { PropagationMethod } from './plant.model';
import { ContactPerson, GPSCoordinates } from './shared.model';

export interface Nursery {
  uuid: string;
  nameOfNursery: string;
  contactPersons?: ContactPerson[];
  ownerOperatorName: string;
  contactPerson: string;
  phoneNumber: string;
  emailAddress: string;
  website?: string;
  startDate: Date;
  scale: 'Home' | 'Commercial';
  type: 'Private' | 'Public';
  businessModel: 'Wholesale' | 'Retail' | 'Both';
  operationDuration: 'Temporary' | 'Permanent';
  address: string;
  district: string;
  gpsCoordinates?: GPSCoordinates;
  plantMaterialProduction: string[]; // Multi-select: seeds, cuttings, grafting, etc.
  sizeAcreage?: number;
  sizeSqFt?: number;
  status: 'active' | 'inactive' | 'pending';
  approvalStatus?: 'approved' | 'pending' | 'rejected' | 'revision_requested';
  ownershipType: 'Private' | 'Public' | 'Cooperative';
  operationType?: 'Producer' | 'Trader';
  
  // Plant production records
  producedPlants: ProducedPlant[];
  
  // System fields
  createdBy: string;
  createdDate: Date;
  updatedAt: Date;
  
  // Approval workflow fields
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewComments?: string;
}

export interface ProducedPlant {
  uuid: string;
  nurseryId?: string; // Reference to the nursery this plant belongs to
  plantName: string;
  plantType: string;
  plantVariety: string;
  sourceOfPlantingMaterial: string[]; // Multi-select
  packagingForSale: string[]; // Multi-select
  technologyUsed?: 'Open Field' | 'Shade House' | 'Greenhouse' | 'Hydroponics' | 'Mist System';
  availability?: 'Seasonal' | 'Year-round';
  seasonalDetails?: string;
  quantity?: number;
  pricePerUnit?: number;
  unit?: string;
  propagationMethod?: string;
  isActive: boolean;
  isPriority?: boolean;
  varietyUuid?: string; // Reference to PlantVariety in Plant Registry
  createdDate: Date;
  updatedAt: Date;
}
export interface CreateNurseryRequest {
  nameOfNursery: string;
  contactPersons?: ContactPerson[];
  ownerOperatorName: string;
  contactPerson: string;
  phoneNumber: string;
  emailAddress: string;
  website?: string;
  startDate: Date;
  scale: 'Home' | 'Commercial';
  type: 'Private' | 'Public';
  businessModel: 'Wholesale' | 'Retail' | 'Both';
  operationDuration: 'Temporary' | 'Permanent';
  address: string;
  district: string;
  sizeAcreage?: number;
  sizeSqFt?: number;
  ownershipType: 'Private' | 'Public' | 'Cooperative';
  operationType?: 'Producer' | 'Trader';
}

export interface CreateProducedPlantRequest {
  nurseryId: string;
  plantName: string;
  plantType: string;
  plantVariety: string;
  sourceOfPlantingMaterial: string[];
  packagingForSale: string[];
  technologyUsed?: 'Open Field' | 'Shade House' | 'Greenhouse' | 'Hydroponics' | 'Mist System';
  availability?: 'Seasonal' | 'Year-round';
  seasonalDetails?: string;
  quantity?: number;
  pricePerUnit?: number;
  unit?: string;
  propagationMethod?: string;
  isPriority?: boolean;
  varietyUuid?: string; // Reference to PlantVariety in Plant Registry
  createdDate: Date;
  updatedAt: Date;
}

export interface NurserySearchFilters {
  name?: string;
  district?: string;
  species?: string;
  variety?: string;
  plantType?: string;
  ownershipType?: string;
  scale?: string;
  businessModel?: string;
  type?: string;
  operationType?: string;
  status?: string;
}

export interface NurseryStats {
  totalNurseries: number;
  activeNurseries: number;
  inactiveNurseries: number;
  byDistrict: { [district: string]: number };
  byScale: { [scale: string]: number };
  byOwnershipType: { [type: string]: number };
  totalPlantSpecies: number;
  totalPlantVarieties: number;
  byPlantType: { [type: string]: number };
  totalAcreage: number;
  averageSize: number;
}