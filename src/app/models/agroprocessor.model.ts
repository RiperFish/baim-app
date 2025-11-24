import { ContactPerson, GPSCoordinates } from './shared.model';

export interface ProcessingCapacity {
  productName: string;
  capacity: number;
  unit: string;
  timeframe: string;
}

export interface GroupIndividualDetails {
  nameOfGroupIndividual: string;
  groupType: string;
  leaderContact: string;
  leaderGender: string;
  leaderDOB?: Date;
  leaderPhoneNumber?: string;
  leaderEmailAddress?: string;
  leaderHighestEducationLevel?: string;
  numberOfPersonsInGroup: number;
  trainingReceived?: string;
}

export interface Agroprocessor {
  uuid: string;
  nameOfAgroprocessor: string;
  registrationNumber?: string;
  ownership?: string;
  businessSize?: string;
  contactPerson?: string;
  website?: string;
  description?: string;

  status?: string;
  approvalStatus?: string;
  startDate?: string;
  address?: string;
  district?: string;
  emailAddress?: string;
  phoneNumber?: string;

  gps?: { lat?: number; lng?: number } | null;
  gpsCoordinates?: { latitude?: number; longitude?: number } | null;

  //  New fields from backend marshaller
  sourceOfFunds?: string;
  technologyUsed?: string;
  challenges?: string;
  rawMaterialsCommodities?: string[];
  productCategories?: string[];

  processingCapacityPerProduct?: {
    productName?: string;
    capacity?: number;
    unit?: string;
    timeframe?: string;
  }[];

  //  Embedded object: groupIndividualDetails
  groupIndividualDetails?: {
    nameOfGroupIndividual?: string;
    groupType?: string;
    leaderContact?: string;
    leaderGender?: string;
    leaderDOB?: string;
    leaderPhoneNumber?: string;
    leaderEmailAddress?: string;
    leaderHighestEducationLevel?: string;
    numberOfPersonsInGroup?: number;
    trainingReceived?: string;
  };

  annualGrossIncome?: number;
  comments?: string;

  createdBy?: string;
  createdDate?: string;
  updatedAt?: string;
  
  // Image fields
  imageUrl?: string;
  imageFileName?: string;
  imageFileType?: string;
  imageFileSize?: number;

  // Approval workflow fields
  reviewedBy?: string;
  reviewedAt?: string | Date;
  reviewComments?: string;
  rejectionReason?: string;
  revisionRequirements?: string;
}



export interface AgroprocessorCreateRequest {
  nameOfAgroprocessor: string;
  contactPersons: ContactPerson[];
  businessSize: string;
  website?: string;
  address: string;
  district: string;
  gpsCoordinates?: GPSCoordinates;
  productCategories: string[];
  rawMaterialsCommodities: string[];
  processingCapacityPerProduct: ProcessingCapacity[];
  annualGrossIncome?: number;
  sourceOfFunds?: string;
  technologyUsed?: string;
  challenges?: string;
  groupIndividualDetails?: GroupIndividualDetails;
  comments?: string;
  startDate: Date;
  products?: AgroprocessorProduct[];
}


export interface AgroprocessorListResponse {
  agroprocessors: Agroprocessor[];
  total: number;
  page: number;
  limit: number;
}



export interface AgroprocessorProduct {
  uuid: string;
  productName: string;
  productType: string;
  productSizes: string[];
  packagingMaterial: string;
  targetMarket?: string;
  rawMaterials: string;
  rawMaterialSupplier?: string;
}

