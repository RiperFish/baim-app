export interface Polygon {
  uuid: string;
  name: string;
  description?: string;
  coordinates: PolygonPoint[];
  area: number; // in acres
  perimeter: number; // in meters
  locationId?: string; // Associated location
  locationType?: 'nursery' | 'agroprocessor' | 'cost_of_production';
  status: 'active' | 'inactive' | 'draft';
  color?: string;
  strokeColor?: string;
  fillOpacity?: number;
  strokeOpacity?: number;
  strokeWeight?: number;
  isEditable: boolean;
  metadata?: PolygonMetadata;
  createdBy: string;
  createdDate: Date;
  updatedAt: Date;
}

export interface PolygonPoint {
  uuid: string;
  latitude: number;
  longitude: number;
  order: number;
}

export interface PolygonMetadata {
  landUse?: string;
  soilType?: string;
  elevation?: number;
  notes?: string;
  tags?: string[];
  lastSurveyDate?: Date;
  surveyedBy?: string;
}

export interface CreatePolygonRequest {
  name: string;
  description?: string;
  coordinates: Array<{ latitude: number; longitude: number }>;
  locationId?: string;
  locationType?: 'nursery' | 'agroprocessor' | 'cost_of_production';
  color?: string;
  metadata?: Partial<PolygonMetadata>;
}

export interface PolygonSearchFilters {
  name?: string;
  locationId?: string;
  locationType?: string;
  status?: string;
  minArea?: number;
  maxArea?: number;
  hasLocation?: boolean;
}

export interface PolygonStats {
  totalPolygons: number;
  activePolygons: number;
  draftPolygons: number;
  totalArea: number;
  averageArea: number;
  byLocationType: { [type: string]: number };
  byStatus: { [status: string]: number };
  unassignedPolygons: number;
}