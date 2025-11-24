import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
import { 
  Polygon, 
  CreatePolygonRequest, 
  PolygonSearchFilters, 
  PolygonStats,
  PolygonPoint,
  PolygonMetadata
} from '../models/polygon.model';

@Injectable({
  providedIn: 'root'
})
export class PolygonService {
  private polygonsSubject = new BehaviorSubject<Polygon[]>([]);
  public polygons$ = this.polygonsSubject.asObservable();

  private mockPolygons: Polygon[] = [
    {
      uuid: '1',
      name: 'Green Valley Nursery Area',
      description: 'Main growing area for fruit trees',
      coordinates: [
        { uuid: '1', latitude: 17.1561, longitude: -89.0714, order: 1 },
        { uuid: '2', latitude: 17.1571, longitude: -89.0714, order: 2 },
        { uuid: '3', latitude: 17.1571, longitude: -89.0704, order: 3 },
        { uuid: '4', latitude: 17.1561, longitude: -89.0704, order: 4 }
      ],
      area: 5.5,
      perimeter: 950,
      locationId: '1',
      locationType: 'nursery',
      status: 'active',
      color: '#4caf50',
      strokeColor: '#2e7d32',
      fillOpacity: 0.3,
      strokeOpacity: 0.8,
      strokeWeight: 2,
      isEditable: true,
      metadata: {
        landUse: 'Agricultural',
        soilType: 'Clay loam',
        elevation: 150,
        notes: 'Primary growing area with irrigation system',
        tags: ['irrigated', 'fruit-trees', 'main-area'],
        lastSurveyDate: new Date('2024-01-15'),
        surveyedBy: 'Survey Team A'
      },
      createdBy: 'admin',
      createdDate: new Date('2023-01-15'),
      updatedAt: new Date('2024-01-15')
    },
    {
      uuid: '2',
      name: 'Belize Valley Processing Facility',
      description: 'Main processing plant boundary',
      coordinates: [
        { uuid: '5', latitude: 17.5059, longitude: -88.1962, order: 1 },
        { uuid: '6', latitude: 17.5069, longitude: -88.1962, order: 2 },
        { uuid: '7', latitude: 17.5069, longitude: -88.1952, order: 3 },
        { uuid: '8', latitude: 17.5059, longitude: -88.1952, order: 4 }
      ],
      area: 2.3,
      perimeter: 620,
      locationId: '1',
      locationType: 'agroprocessor',
      status: 'active',
      color: '#ff9800',
      strokeColor: '#f57c00',
      fillOpacity: 0.3,
      strokeOpacity: 0.8,
      strokeWeight: 2,
      isEditable: true,
      metadata: {
        landUse: 'Industrial',
        notes: 'Processing facility with storage areas',
        tags: ['processing', 'storage', 'industrial'],
        lastSurveyDate: new Date('2024-02-10'),
        surveyedBy: 'Survey Team B'
      },
      createdBy: 'admin',
      createdDate: new Date('2023-02-10'),
      updatedAt: new Date('2024-02-10')
    }
  ];

  constructor() {
    this.polygonsSubject.next(this.mockPolygons);
  }

  // Polygon CRUD operations
  getAllPolygons(): Observable<Polygon[]> {
    return this.polygons$;
  }

  getPolygonById(uuid: string): Observable<Polygon | undefined> {
    const polygon = this.mockPolygons.find(p => p.uuid === uuid);
    return of(polygon);
  }

  getPolygonsByLocation(locationId: string): Observable<Polygon[]> {
    const polygons = this.mockPolygons.filter(p => p.locationId === locationId);
    return of(polygons);
  }

  getUnassignedPolygons(): Observable<Polygon[]> {
    const polygons = this.mockPolygons.filter(p => !p.locationId);
    return of(polygons);
  }

  createPolygon(request: CreatePolygonRequest): Observable<Polygon> {
    const coordinates: PolygonPoint[] = request.coordinates.map((coord, index) => ({
      uuid: `${Date.now()}_${index}`,
      latitude: coord.latitude,
      longitude: coord.longitude,
      order: index + 1
    }));

    const area = this.calculatePolygonArea(coordinates);
    const perimeter = this.calculatePolygonPerimeter(coordinates);

    const newPolygon: Polygon = {
      uuid: Date.now().toString(),
      name: request.name,
      description: request.description,
      coordinates,
      area,
      perimeter,
      locationId: request.locationId,
      locationType: request.locationType,
      status: 'active',
      color: request.color || this.getDefaultColor(request.locationType),
      strokeColor: this.getDefaultStrokeColor(request.locationType),
      fillOpacity: 0.3,
      strokeOpacity: 0.8,
      strokeWeight: 2,
      isEditable: true,
      metadata: request.metadata,
      createdBy: 'current_user',
      createdDate: new Date(),
      updatedAt: new Date()
    };

    this.mockPolygons.push(newPolygon);
    this.polygonsSubject.next([...this.mockPolygons]);
    
    return of(newPolygon);
  }

  updatePolygon(uuid: string, updates: Partial<Polygon>): Observable<Polygon> {
    const index = this.mockPolygons.findIndex(p => p.uuid === uuid);
    if (index !== -1) {
      // Recalculate area and perimeter if coordinates changed
      if (updates.coordinates) {
        updates.area = this.calculatePolygonArea(updates.coordinates);
        updates.perimeter = this.calculatePolygonPerimeter(updates.coordinates);
      }

      this.mockPolygons[index] = {
        ...this.mockPolygons[index],
        ...updates,
        updatedAt: new Date()
      };
      this.polygonsSubject.next([...this.mockPolygons]);
      return of(this.mockPolygons[index]);
    }
    throw new Error('Polygon not found');
  }

  deletePolygon(uuid: string): Observable<boolean> {
    const index = this.mockPolygons.findIndex(p => p.uuid === uuid);
    if (index !== -1) {
      this.mockPolygons.splice(index, 1);
      this.polygonsSubject.next([...this.mockPolygons]);
      return of(true);
    }
    return of(false);
  }

  assignPolygonToLocation(polygonId: string, locationId: string, locationType: 'nursery' | 'agroprocessor' | 'cost_of_production'): Observable<Polygon> {
    return this.updatePolygon(polygonId, { locationId, locationType });
  }

  unassignPolygonFromLocation(polygonId: string): Observable<Polygon> {
    return this.updatePolygon(polygonId, { locationId: undefined, locationType: undefined });
  }

  // Search and filtering
  searchPolygons(filters: PolygonSearchFilters): Observable<Polygon[]> {
    let filtered = [...this.mockPolygons];

    if (filters.name) {
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(filters.name!.toLowerCase())
      );
    }

    if (filters.locationId) {
      filtered = filtered.filter(p => p.locationId === filters.locationId);
    }

    if (filters.locationType) {
      filtered = filtered.filter(p => p.locationType === filters.locationType);
    }

    if (filters.status) {
      filtered = filtered.filter(p => p.status === filters.status);
    }

    if (filters.minArea !== undefined) {
      filtered = filtered.filter(p => p.area >= filters.minArea!);
    }

    if (filters.maxArea !== undefined) {
      filtered = filtered.filter(p => p.area <= filters.maxArea!);
    }

    if (filters.hasLocation !== undefined) {
      filtered = filtered.filter(p => filters.hasLocation ? !!p.locationId : !p.locationId);
    }

    return of(filtered);
  }

  // Statistics
  getStats(): Observable<PolygonStats> {
    const stats: PolygonStats = {
      totalPolygons: this.mockPolygons.length,
      activePolygons: this.mockPolygons.filter(p => p.status === 'active').length,
      draftPolygons: this.mockPolygons.filter(p => p.status === 'draft').length,
      totalArea: this.mockPolygons.reduce((sum, p) => sum + p.area, 0),
      averageArea: 0,
      byLocationType: {},
      byStatus: {},
      unassignedPolygons: this.mockPolygons.filter(p => !p.locationId).length
    };

    stats.averageArea = stats.totalPolygons > 0 ? stats.totalArea / stats.totalPolygons : 0;

    // Group by location type
    this.mockPolygons.forEach(p => {
      if (p.locationType) {
        stats.byLocationType[p.locationType] = (stats.byLocationType[p.locationType] || 0) + 1;
      }
    });

    // Group by status
    this.mockPolygons.forEach(p => {
      stats.byStatus[p.status] = (stats.byStatus[p.status] || 0) + 1;
    });

    return of(stats);
  }

  // Utility methods
  private calculatePolygonArea(coordinates: PolygonPoint[]): number {
    if (coordinates.length < 3) return 0;
    
    // Shoelace formula for polygon area
    let area = 0;
    for (let i = 0; i < coordinates.length; i++) {
      const j = (i + 1) % coordinates.length;
      area += coordinates[i].latitude * coordinates[j].longitude;
      area -= coordinates[j].latitude * coordinates[i].longitude;
    }
    area = Math.abs(area) / 2;
    
    // Convert from square degrees to acres (rough approximation)
    return area * 69.1 * 69.1 * 640;
  }

  private calculatePolygonPerimeter(coordinates: PolygonPoint[]): number {
    if (coordinates.length < 2) return 0;
    
    let perimeter = 0;
    for (let i = 0; i < coordinates.length; i++) {
      const current = coordinates[i];
      const next = coordinates[(i + 1) % coordinates.length];
      
      // Haversine formula for distance between two points
      const R = 6371000; // Earth's radius in meters
      const lat1 = current.latitude * Math.PI / 180;
      const lat2 = next.latitude * Math.PI / 180;
      const deltaLat = (next.latitude - current.latitude) * Math.PI / 180;
      const deltaLng = (next.longitude - current.longitude) * Math.PI / 180;
      
      const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
                Math.cos(lat1) * Math.cos(lat2) *
                Math.sin(deltaLng/2) * Math.sin(deltaLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      
      perimeter += R * c;
    }
    
    return perimeter;
  }

  private getDefaultColor(locationType?: string): string {
    const colors: Record<string, string> = {
      nursery: '#4caf50',
      agroprocessor: '#ff9800',
      cost_of_production: '#2196f3'
    };
    return locationType ? colors[locationType] || '#7cb342' : '#7cb342';
  }

  private getDefaultStrokeColor(locationType?: string): string {
    const colors: Record<string, string> = {
      nursery: '#2e7d32',
      agroprocessor: '#f57c00',
      cost_of_production: '#1976d2'
    };
    return locationType ? colors[locationType] || '#689f38' : '#689f38';
  }

  // Conversion utilities
  convertGoogleMapsPolygon(googlePolygon: google.maps.LatLng[]): PolygonPoint[] {
    return googlePolygon.map((point, index) => ({
      uuid: `${Date.now()}_${index}`,
      latitude: point.lat(),
      longitude: point.lng(),
      order: index + 1
    }));
  }

  convertToGoogleMapsPolygon(coordinates: PolygonPoint[]): google.maps.LatLng[] {
    return coordinates
      .sort((a, b) => a.order - b.order)
      .map(coord => new google.maps.LatLng(coord.latitude, coord.longitude));
  }
}