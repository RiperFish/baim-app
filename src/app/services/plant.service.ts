import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import {
  PlantSpecies,
  PlantVariety,
  Page,
  SpeciesQuery,
  VarietyQuery,
  CreatePlantSpeciesRequest,
  CreatePlantVarietyRequest,
  PlantStats
} from '../models/plant.model';

interface EnumItem {
  value: string;
  displayName: string;
}

@Injectable({ providedIn: 'root' })
export class PlantApiService {
  private readonly baseUrl = environment.apiUrl?.replace(/\/+$/, '') || '';
  private readonly speciesUrl = `${this.baseUrl}/plantSpecies`;
  private readonly varietiesUrl = `${this.baseUrl}/plantVarieties`;
  private readonly enumUrl = `${this.baseUrl}/enum`;

  // BehaviorSubjects for dynamic enum data
  private _plantCategories = new BehaviorSubject<EnumItem[]>([]);
  private _propagationMethods = new BehaviorSubject<EnumItem[]>([]);

  // Observable properties to expose the data
  public plantCategories$ = this._plantCategories.asObservable();
  public propagationMethods$ = this._propagationMethods.asObservable();

  // Fallback hardcoded data
  private fallbackCategories: EnumItem[] = [
    { value: 'FRUIT', displayName: 'Fruit' },
    { value: 'VEGETABLE', displayName: 'Vegetable' },
    { value: 'ORNAMENTAL', displayName: 'Ornamental' },
    { value: 'HERB', displayName: 'Herb' },
    { value: 'GRAIN', displayName: 'Grain' },
    { value: 'LEGUME', displayName: 'Legume' },
    { value: 'ROOT', displayName: 'Root' },
    { value: 'TUBER', displayName: 'Tuber' },
    { value: 'SPICE', displayName: 'Spice' },
    { value: 'TREE', displayName: 'Tree' },
    { value: 'SHRUB', displayName: 'Shrub' },
    { value: 'VINE', displayName: 'Vine' },
    { value: 'OTHER', displayName: 'Other' }
  ];

  private fallbackPropagationMethods: EnumItem[] = [
    { value: 'SEED', displayName: 'Seed' },
    { value: 'CUTTING', displayName: 'Cutting' },
    { value: 'GRAFTING', displayName: 'Grafting' },
    { value: 'TISSUE_CULTURE', displayName: 'Tissue Culture' },
    { value: 'LAYERING', displayName: 'Layering' },
    { value: 'DIVISION', displayName: 'Division' },
    { value: 'OTHER', displayName: 'Other' }
  ];

  constructor(private http: HttpClient) {
    this.loadPlantCategories();
    this.loadPropagationMethods();
  }

  //
  // --- Enum Loading ---
  //

  private loadPlantCategories(): void {
    this.http.get<EnumItem[]>(`${this.enumUrl}/plantCategories`).pipe(
      map((response: any[]) => {
        // Backend returns {name: "FRUIT", value: "Fruit"} format
        //  need to use 'name' as the value for the API and 'value' as display
        return response.map(item => ({
          value: item.name, // Use enum name (FRUIT) for API
          displayName: item.value // Use enum value (Fruit) for display
        }));
      }),
      catchError(error => {
        console.warn('Failed to load plant categories from API, using fallback data:', error);
        return new Observable<EnumItem[]>(observer => {
          observer.next(this.fallbackCategories);
          observer.complete();
        });
      })
    ).subscribe(categories => {
      this._plantCategories.next(categories);
    });
  }

  private loadPropagationMethods(): void {
    this.http.get<EnumItem[]>(`${this.enumUrl}/propagationMethods`).pipe(
      map((response: any[]) => {
        // Backend returns {name: "SEED", value: "Seed"} format
        //  need to use 'name' as the value for the API and 'value' as display
        return response.map(item => ({
          value: item.name, // Use enum name (SEED) for API
          displayName: item.value // Use enum value (Seed) for display
        }));
      }),
      catchError(error => {
        console.warn('Failed to load propagation methods from API, using fallback data:', error);
        return new Observable<EnumItem[]>(observer => {
          observer.next(this.fallbackPropagationMethods);
          observer.complete();
        });
      })
    ).subscribe(methods => {
      this._propagationMethods.next(methods);
    });
  }

  //
  // --- Species ---
  //

  listSpecies(q: SpeciesQuery = {}): Observable<Page<PlantSpecies>> {
    const params = this.toParams(q);
    return this.http.get<Page<PlantSpecies>>(this.speciesUrl, { params });
  }

  getSpecies(uuid: number): Observable<PlantSpecies> {
    return this.http.get<PlantSpecies>(`${this.speciesUrl}/${uuid}`);
  }

  getSpeciesByUuid(uuid: string): Observable<PlantSpecies> {
    return this.http.get<PlantSpecies>(`${this.speciesUrl}/${uuid}`);
  }

  createSpecies(payload: CreatePlantSpeciesRequest): Observable<PlantSpecies> {
    return this.http.post<PlantSpecies>(this.speciesUrl, payload);
  }

  updateSpecies(uuid: string, payload: Partial<PlantSpecies>): Observable<PlantSpecies> {
    const body = { ...payload };
    // server ignores plantId/uuid; strip to be safe
    delete (body as any).uuid;
    delete (body as any).plantId;
    delete (body as any).id;
    // Convert empty strings to null/undefined for optional fields
    if (body.scientificName === '') body.scientificName = null;
    if (body.speciesName === '') body.speciesName = null;
    if (body.family === '') body.family = null;
    if (body.description === '') body.description = null;
    if (body.code === '') body.code = null;
    return this.http.put<PlantSpecies>(`${this.speciesUrl}/${uuid}`, body);
  }

  deleteSpecies(uuid: string): Observable<void> {
    return this.http.delete<void>(`${this.speciesUrl}/${uuid}`);
  }

  uploadSpeciesImage(uuid: string, file: File): Observable<PlantSpecies> {

    const form = new FormData();
    form.append('image', file);
    
    // Note: Do NOT set Content-Type header manually - browser will set it with boundary for multipart/form-data
    return this.http.post<PlantSpecies>(`${this.speciesUrl}/${uuid}/image`, form, {
      // Let browser set Content-Type automatically for FormData
    });
  }

  getSpeciesImageUrl(species: PlantSpecies): string {
    // Return empty string - using getSpeciesImageBlob for authenticated requests
    return '';
  }

  getSpeciesImageBlob(uuid: string): Observable<string> {
    const imageUrl = `${this.baseUrl}/plantSpecies/${uuid}/image`;
    
    return this.http.get(imageUrl, { 
      responseType: 'blob',
      headers: {
        'Accept': 'image/*'
      }
    }).pipe(
      map(blob => {
        const blobUrl = URL.createObjectURL(blob);
        return blobUrl;
      }),
      catchError(error => {
        throw error;
      })
    );
  }

  createVariety(payload: CreatePlantVarietyRequest): Observable<PlantVariety> {
    return this.http.post<PlantVariety>(this.varietiesUrl, payload);
  }

  //
  // --- Varieties ---
  //

  listVarieties(q: VarietyQuery = {}): Observable<Page<PlantVariety>> {
    const params = this.toParams(q);
    return this.http.get<Page<PlantVariety>>(this.varietiesUrl, { params });
  }

  getVariety(uuid: number): Observable<PlantVariety> {
    // Note: Varieties API uses UUID, but  receive numeric ID from frontend
    // This is a mismatch that needs to be resolved in the data model
    return this.http.get<PlantVariety>(`${this.varietiesUrl}/${uuid}`);
  }

  getVarietyByUuid(uuid: string): Observable<PlantVariety> {
    return this.http.get<PlantVariety>(`${this.varietiesUrl}/${uuid}`);
  }

  updateVariety(uuid: string, payload: Partial<PlantVariety>): Observable<PlantVariety> {
    const body = { ...payload };
    // server ignores plantId/uuid; strip to be safe
    delete (body as any).uuid;
    delete (body as any).plantId;
    delete (body as any).id;
    // Convert empty strings to null/undefined for optional fields
    if (body.varietyName === '') body.varietyName = null;
    if (body.scientificName === '') body.scientificName = null;
    const propMethod = body.propagationMethod as any;
    if (typeof propMethod === 'string' && propMethod === '') {
      body.propagationMethod = null;
    }
    if (body.climate === '') body.climate = null;
    if (body.soil === '') body.soil = null;
    if (body.characteristics === '') body.characteristics = null;
    if (body.uses === '') body.uses = null;
    if (body.description === '') body.description = null;
    return this.http.put<PlantVariety>(`${this.varietiesUrl}/${uuid}`, body);
  }

  deleteVariety(uuid: string): Observable<void> {
    return this.http.delete<void>(`${this.varietiesUrl}/${uuid}`);
  }

  uploadVarietyImage(uuid: string, file: File): Observable<PlantVariety> {
    const form = new FormData();
    form.append('image', file);
    return this.http.post<PlantVariety>(`${this.varietiesUrl}/${uuid}/image`, form);
  }

  //
  // --- Statistics ---
  //

  getPlantStats(): Observable<PlantStats> {
    // This endpoint is not defined in the API contract, so  calculate stats client-side
    return new Observable(observer => {
      // Load both species and varieties to calculate stats
      const speciesQuery = this.listSpecies({ max: 200 });
      const varietiesQuery = this.listVarieties({ max: 200 });

      Promise.all([
        speciesQuery.toPromise(),
        varietiesQuery.toPromise()
      ]).then(([speciesPage, varietiesPage]) => {
        const species = speciesPage?.data || [];
        const varieties = varietiesPage?.data || [];

        const stats: PlantStats = {
          totalSpecies: species.length,
          totalVarieties: varieties.length,
          activeSpecies: species.filter(s => s.isActive).length,
          activeVarieties: varieties.filter(v => v.isActive).length,
          byCategory: {},
          byPropagationMethod: {},
          byFamily: {},
          prioritySpecies: species.filter(s => s.plantPriority).length,
          marketableSpecies: species.filter(s => s.marketPlant).length,
          priorityVarieties: varieties.filter(v => v.plantPriority).length,
          marketableVarieties: varieties.filter(v => v.marketPlant).length
        };

        // Group by category
        species.forEach(s => {
          if (s.category) {
            stats.byCategory[s.category] = (stats.byCategory[s.category] || 0) + 1;
          }
        });

        // Group by propagation method
        varieties.forEach(v => {
          if (v.propagationMethod) {
            stats.byPropagationMethod[v.propagationMethod] = (stats.byPropagationMethod[v.propagationMethod] || 0) + 1;
          }
        });

        // Group by family
        species.forEach(s => {
          if (s.family) {
            stats.byFamily[s.family] = (stats.byFamily[s.family] || 0) + 1;
          }
        });

        observer.next(stats);
        observer.complete();
      }).catch(error => {
        observer.error(error);
      });
    });
  }

  //
  // --- Utilities ---
  //

  private toParams(obj: Record<string, any>): HttpParams {
    let p = new HttpParams();
    Object.keys(obj).forEach((k) => {
      const v = (obj as any)[k];
      if (v === null || v === undefined) return;
      if (Array.isArray(v)) {
        v.forEach((item) => { p = p.append(k, String(item)); });
      } else {
        p = p.set(k, String(v));
      }
    });
    return p;
  }

  // Helper method to get category display names
  getCategoryDisplayName(category: string): string {
    const categories = this._plantCategories.value;
    const found = categories.find(c => c.value === category);
    return found ? found.displayName : category;
  }

  // Helper method to get propagation method display names
  getPropagationMethodDisplayName(method: string): string {
    const methods = this._propagationMethods.value;
    const found = methods.find(m => m.value === method);
    return found ? found.displayName : method;
  }
}