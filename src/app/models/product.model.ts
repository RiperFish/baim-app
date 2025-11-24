export interface Product {
  uuid: string;
  productName: string;
  productType: string;
  productCode: string;
  hsCode: string;
  category: string;
  description?: string;
  status: 'active' | 'inactive' | 'pending';
  createdBy: string;
  createdDate: Date;
  updatedAt: Date;
  // Image fields
  imageUrl?: string;
  imageFileName?: string;
  imageFileType?: string;
  imageFileSize?: number;
}

export interface ProductSpecification {
  uuid: string;
  size: string;
  unit: string;
  packagingMaterial: string;
  shelfLife?: number;
  shelfLifeUnit?: 'days' | 'weeks' | 'months' | 'years';
  storageConditions?: string;
  nutritionalInfo?: NutritionalInfo; // Embedded within ProductSpecification
}

export interface NutritionalInfo {
  id?: string; // Optional since it's embedded
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  fiber?: number;
  sodium?: number;
  servingSize?: string;
}

export interface AgroprocessorProduct {
  uuid: string;
  agroprocessorUuid: string;
  productName: string;
  product: Product; // Now required - links to generic Product
  
  // Embedded ProductSpecification details unique to this agroprocessor
  productSpecification: ProductSpecification;
  
  productionCapacity: number;
  productionUnit: string;
  productionTimeframe: string;
  rawMaterials: string[];
  rawMaterialSuppliers?: string[];
  targetMarkets: string[];
  pricePerUnit?: number;
  currency?: string;
  qualityStandards?: string[];
  productionStartDate?: Date;
  isActive: boolean;
  createdDate: Date;
  updatedAt: Date;
}

export interface CreateProductRequest {
  productName: string;
  productCode: string;
  hsCode: string;
  productType: string;
  category: string;
  description?: string;
}

export interface LinkProductRequest {
  agroprocessorUuid: string;
  productUuid: string; // Links to generic Product
  
  // Embedded ProductSpecification details
  productSpecification: {
    size: string;
    unit: string;
    packagingMaterial: string;
    shelfLife?: number;
    shelfLifeUnit?: 'days' | 'weeks' | 'months' | 'years';
    storageConditions?: string;
    nutritionalInfo?: {
      calories?: number;
      protein?: number;
      carbohydrates?: number;
      fat?: number;
      fiber?: number;
      sodium?: number;
      servingSize?: string;
    };
  };
  
  productionCapacity: number;
  productionUnit: string;
  productionTimeframe: string;
  rawMaterials: string[];
  rawMaterialSuppliers?: string[];
  targetMarkets: string[];
  pricePerUnit?: number;
  currency?: string;
  qualityStandards?: string[];
  productionStartDate?: Date;
  productName?: string;

}