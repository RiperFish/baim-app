export type Timeframe = 'per_day' | 'per_week' | 'per_month' | 'per_year' | string;

export interface MiniRef { uuid: string; name?: string; code?: string; }

export interface NutritionalInfoDto {
    servingSize?: string;
    calories?: number;
    sodium?: number;
    sugar?: number;
    fat?: number;
    protein?: number;
    carbs?: number;
    // add any others you return
}

export interface ProductSpecificationDto {
    size?: string;
    unit?: 'ml'|'L'|'g'|'kg'|'oz'|'lb'|'unit';
    packagingMaterial?: 'glass'|'pet'|'pouch'|string;
    shelfLife?: number;
    shelfLifeUnit?: 'days'|'weeks'|'months'|'years';
    storageConditions?: string;
    nutritionalInfo?: NutritionalInfoDto;
}

export interface ProductPackageDto {
    uuid?: string;
    size: number;
    unit: 'ml'|'L'|'g'|'kg'|'oz'|'lb'|'unit';
    material?: string;      // 'glass' | 'pet' | 'pouch' | ...
    barcode?: string;
}

export interface AgroprocessorProductDto {
    uuid: string;
    agroprocessor?: MiniRef;
    product: MiniRef;
    productName?: string;     // label override else product.productName
    productType: string;      // lower-case enum (e.g., 'sauce')
    specification?: ProductSpecificationDto;
    packages?: ProductPackageDto[];
    commoditiesUsed?: MiniRef[];
    productionCapacity?: number;
    productionUnit?: string;
    productionTimeframe?: Timeframe; // lower-case from marshaller
    pricePerUnit?: number;
    qualityStandards?: string;
    targetMarkets?: string;
    productionStartDate?: string;
    isActive: boolean;
}
