import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { MapsService, MapLocation } from '../../services/maps.service';
import { AgroprocessorService } from '../../services/agroprocessor.service';
import { NurseryService } from '../../services/nursery.service';
import { CostOfProductionService } from '../../services/cost-of-production.service';
import { ToastService } from '../../services/toast.service';
import { GoogleMapComponent } from '../../components/shared/google-map/google-map.component';

@Component({
  selector: 'app-polygon-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, GoogleMapComponent],
  templateUrl: './polygon-management.component.html',
  styleUrls: ['./polygon-management.component.css'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class PolygonManagementComponent implements OnInit {
  mapLocations: MapLocation[] = [];
  filteredPolygons: MapLocation[] = [];

  // UI State
  isDrawingMode = false;
  showCreateForm = false;
  showEditForm = false;

  polygonForm!: FormGroup;
  statusOptions = ['Active', 'Inactive', 'Pending', 'Approved'];
  landUseOptions = ['Agriculture', 'Mixed Use', 'Residential', 'Industrial'];
  soilTypeOptions = ['Clay', 'Sandy', 'Loam', 'Silt', 'Peat'];

  locationTypes = [
    { label: 'Agroprocessors', value: 'agroprocessor' },
    { label: 'Nurseries', value: 'nursery' },
    { label: 'Cost of Production', value: 'cost_of_production' }
  ];

  constructor(
      private mapsService: MapsService,
      private agroSvc: AgroprocessorService,
      private nurserySvc: NurseryService,
      private copSvc: CostOfProductionService,
      private fb: FormBuilder,
      private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadAllLocations();
  }

  // ------------------------------------------------------------------------
  // INIT & LOAD
  // ------------------------------------------------------------------------

  private initForm(): void {
    this.polygonForm = this.fb.group({
      uuid: [null],
      name: ['', Validators.required],
      district: ['', Validators.required],
      type: ['', Validators.required],
      coordinates: this.fb.array([], Validators.required),
      status: ['Active'],
      landUse: [''],
      soilType: [''],
      area: ['']
    });
  }

  async loadAllLocations(): Promise<void> {
    try {
      const [agros, nurseries, cops] = await Promise.all([
        firstValueFrom(this.agroSvc.getAllAgroprocessors()),
        firstValueFrom(this.nurserySvc.getAllNurseries()),
        firstValueFrom(this.copSvc.getAllCostOfProduction())
      ]);

      const combined = [
        ...this.buildMapLocations('agroprocessor', agros),
        ...this.buildMapLocations('nursery', nurseries),
        ...this.buildMapLocations('cost_of_production', cops)
      ];

      this.mapLocations = combined;
      this.filteredPolygons = combined;
      this.mapsService.setMapLocations(combined);
    } catch (err) {
      console.error('Failed to load locations', err);
      this.toast.error('Map Load Error', 'Could not load all location data');
    }
  }

  // ------------------------------------------------------------------------
  // BUILDERS
  // ------------------------------------------------------------------------

  private buildMapLocations(
      type: 'agroprocessor' | 'nursery' | 'cost_of_production',
      rows: any[]
  ): MapLocation[] {
    return (rows || []).map(item => ({
      uuid: item.uuid ?? crypto.randomUUID(),
      name: item.nameOfAgroprocessor ?? item.name ?? item.tradingName ?? 'Unnamed',
      type,
      district: typeof item.district === 'string' ? item.district : item.district?.name ?? 'Unknown',
      address: item.address ?? '',
      latitude: item.gps?.lat ?? item.gpsCoordinates?.latitude,
      longitude: item.gps?.lng ?? item.gpsCoordinates?.longitude,
      status: item.status ?? 'active',
      size: item.businessSize ?? item.farmSize ?? '',
      createdDate: item.createdDate ?? item.createdDate ?? new Date()
    }));
  }

  // ------------------------------------------------------------------------
  // FORM ACTIONS
  // ------------------------------------------------------------------------

  get coordinatesArray(): FormArray {
    return this.polygonForm.get('coordinates') as FormArray;
  }

  addCoordinate(): void {
    this.coordinatesArray.push(
        this.fb.group({ lat: ['', Validators.required], lng: ['', Validators.required] })
    );
  }

  removeCoordinate(index: number): void {
    if (this.coordinatesArray.length > 3) {
      this.coordinatesArray.removeAt(index);
    }
  }

  isFieldInvalid(field: string): boolean {
    const control = this.polygonForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  cancelForm(): void {
    this.showCreateForm = false;
    this.showEditForm = false;
    this.polygonForm.reset();
  }

  onSubmit(): void {
    if (this.polygonForm.invalid) {
      this.toast.warning('Validation', 'Please fill all required fields.');
      return;
    }
    const payload = this.polygonForm.value;
    this.toast.success('Polygon Saved', 'Your polygon data has been recorded.');
    this.cancelForm();
  }

  // ------------------------------------------------------------------------
  // MAP INTERACTION
  // ------------------------------------------------------------------------

  startDrawingMode(): void {
    this.isDrawingMode = true;
  }

  stopDrawingMode(): void {
    this.isDrawingMode = false;
  }

  onPolygonDrawn(event: any): void {
    this.toast.success('Polygon Captured', 'Shape added to map.');
  }

  centerOnPolygon(polygon: MapLocation): void {
    this.toast.info('Map Focus', `Centering on ${polygon.name}`);
  }

  // ------------------------------------------------------------------------
  // FILTERING & LOCATION MGMT
  // ------------------------------------------------------------------------

  filterPolygons(search?: string, type?: string, status?: string, location?: string): void {
    this.filteredPolygons = this.mapLocations.filter(p =>
        (!search || p.name.toLowerCase().includes(search.toLowerCase())) &&
        (!type || p.type === type) &&
        (!status || (p.status ?? '').toLowerCase() === status.toLowerCase()) &&
        (!location || p.district === location)
    );
  }

  getLocationsByType(type: string): MapLocation[] {
    return this.mapLocations.filter(loc => loc.type === type);
  }

  getLocationName(locationId: string): string {
    const loc = this.mapLocations.find(l => l.uuid === locationId);
    return loc ? loc.name : 'Unknown';
  }

  onLocationSelectedForAssignment(selectedId: string): void {
    this.toast.info('Location Selected', `Assigned to ${this.getLocationName(selectedId)}`);
  }

  assignToLocation(uuid: string): void {
    const loc = this.mapLocations.find(p => p.uuid === uuid);
    if (loc) {
      loc.locationId = 'some-location-id';
      this.toast.success('Assigned', `${loc.name} linked successfully.`);
    }
  }

  unassignFromLocation(uuid: string): void {
    const loc = this.mapLocations.find(p => p.uuid === uuid);
    if (loc) {
      delete loc.locationId;
      this.toast.warning('Unassigned', `${loc.name} detached.`);
    }
  }

  // ------------------------------------------------------------------------
  // EXPORT / IMPORT / UTILITIES
  // ------------------------------------------------------------------------

  openCreateForm(): void {
    this.showCreateForm = true;
    this.showEditForm = false;
    this.polygonForm.reset({ status: 'Active' });
    this.coordinatesArray.clear();
  }

  openEditForm(polygon: MapLocation): void {
    this.showCreateForm = false;
    this.showEditForm = true;
    this.polygonForm.patchValue(polygon);
  }

  exportPolygons(): void {
    const blob = new Blob([JSON.stringify(this.mapLocations, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'polygons.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  importPolygons(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev: any) => {
        try {
          const polygons = JSON.parse(ev.target.result);
          this.mapLocations.push(...polygons);
          this.toast.success('Import Successful', 'Polygons have been imported.');
        } catch {
          this.toast.error('Import Failed', 'Invalid polygon file.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  deletePolygon(uuid: string): void {
    this.mapLocations = this.mapLocations.filter(p => p.uuid !== uuid);
    this.filteredPolygons = this.filteredPolygons.filter(p => p.uuid !== uuid);
    this.toast.warning('Deleted', 'Polygon has been removed.');
  }

  getLocationTypeIcon(type: string): string {
    switch (type) {
      case 'agroprocessor': return 'fas fa-industry';
      case 'nursery': return 'fas fa-seedling';
      case 'cost_of_production': return 'fas fa-dollar-sign';
      default: return 'fas fa-map-marker-alt';
    }
  }
}
