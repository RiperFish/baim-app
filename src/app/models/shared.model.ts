export interface ContactPerson {
  uuid?: string;
  name: string;
  role: 'Primary Owner' | 'Co-owner' | 'Manager' | 'Contact Person' | 'Other';
  email?: string;
  phoneNumber?: string;
  isPrimary: boolean;
  isActive: boolean;
  notes?: string;
  createdDate?: Date;
  updatedAt?: Date;
}

export interface Address {
  street: string;
  city?: string;
  district: string;
  country?: string;
  postalCode?: string;
}

export interface GPSCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}