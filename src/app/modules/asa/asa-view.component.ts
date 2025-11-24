import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';          // *ngIf/*ngFor + date pipe
import { RouterModule, ActivatedRoute, Router, ParamMap } from '@angular/router'; // [routerLink], route, router
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { Subscription, of, EMPTY, Observable } from 'rxjs';
import { switchMap, catchError } from 'rxjs/operators';

import { AsaApiService } from '../../services/asa.api.service';
import { AgriInput, AgriInputPrice, AgriInputTrader } from '../../models/asa.models';

@Component({
  selector: 'app-asa-view',
  standalone: true,
  templateUrl: './asa-view.component.html',
  styleUrls: ['./asa-view.component.css'],
  imports: [CommonModule, RouterModule, ReactiveFormsModule]
})
export class AsaViewComponent implements OnInit, OnDestroy {
  // main entity
  asa = signal<AgriInput | null>(null);
  isLoading = signal(true);
  currentUuid: string | null = null;

  // related data
  prices = signal<AgriInputPrice[]>([]);
  traders = signal<AgriInputTrader[]>([]);

  // add forms toggles (signals so template uses showAddPrice() / showAddTrader())
  showAddPrice = signal(false);
  showAddTrader = signal(false);

  // reactive forms
  priceForm!: FormGroup;
  traderForm!: FormGroup;

  private routeSub?: Subscription;

  constructor(
      private route: ActivatedRoute,
      private router: Router,
      private api: AsaApiService,
      private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.buildForms();
    
    // Subscribe to route parameter changes to reload data when navigating between ASAs
    // Use switchMap to cancel previous requests when route changes
    // First, get initial UUID from snapshot
    const initialUuid = this.route.snapshot.paramMap.get('uuid');
    if (initialUuid) {
      this.currentUuid = initialUuid;
    }

    // Subscribe to route parameter changes
    this.routeSub = this.route.paramMap.pipe(
      switchMap((pm: ParamMap) => {
        const uuid = pm.get('uuid');
        if (!uuid || uuid === 'null' || uuid === 'undefined' || uuid.trim() === '') {
          this.isLoading.set(false);
          return EMPTY;
        }
        
        // Validate UUID format (should be a non-empty string)
        const trimmedUuid = uuid.trim();
        if (trimmedUuid.length === 0) {
          console.error('❌ UUID is empty string');
          this.isLoading.set(false);
          return EMPTY;
        }
        
        // Always reload, even if UUID appears the same (in case of stale data)
        const previousUuid = this.currentUuid;
        this.currentUuid = trimmedUuid;
        
        // Clear previous data before loading new data
        this.asa.set(null);
        this.prices.set([]);
        this.traders.set([]);
        this.isLoading.set(true);
        
        // Add cache-busting timestamp to ensure fresh data
        const timestamp = Date.now();
        try {
          const apiCall = this.api.get(trimmedUuid, true);

          
          return apiCall.pipe(
            catchError((err) => {
              console.error('Error loading ASA:', err);
              console.error('Error details:', {
                status: err.status,
                statusText: err.statusText,
                message: err.message,
                url: err.url,
                error: err.error,
                requestedUuid: trimmedUuid
              });
              this.isLoading.set(false);
              return EMPTY;
            })
          );
        } catch (error) {
          console.error('❌ Failed to create API call:', error);
          this.isLoading.set(false);
          return EMPTY;
        }
        
      })
    ).subscribe({
      next: (ai) => {

        if (!ai || typeof ai !== 'object' || !('uuid' in ai)) {
          console.error('Invalid response format:', ai);
          this.isLoading.set(false);
          return;
        }

        
        // Validate that the loaded ASA matches the requested UUID
        if (ai.uuid && this.currentUuid && ai.uuid !== this.currentUuid) {

          // Still set it, but log the error
        } else {
          console.log('UUID matches correctly');
        }
        
        // If UUID is missing from response, use the route UUID
        if (!ai.uuid && this.currentUuid) {
          console.warn('UUID missing from response, using route UUID as fallback');
          ai.uuid = this.currentUuid;
        }
        
        // Validate that  have a valid ASA object before setting
        if (!ai.name) {
          console.error('❌ Invalid ASA object: missing name property');
          console.error('Full object:', ai);
          this.isLoading.set(false);
          return;
        }
        
        if (!ai.uuid && !this.currentUuid) {
          console.error('❌ Invalid ASA object: missing UUID');
          this.isLoading.set(false);
          return;
        }
        
        this.asa.set(ai);
        
        // Use route UUID for related collections if ASA UUID is still missing
        const uuidToUse = ai?.uuid || this.currentUuid;

        // related collections; accept either {items: []} or []
        if (uuidToUse) {
          this.api.listPrices(uuidToUse).subscribe({
            next: (res: any) => {
              const items: AgriInputPrice[] = Array.isArray(res) ? res : (res?.items ?? []);
              this.prices.set(items || []);
            },
            error: (err) => {
              console.warn('Could not load prices (may not exist yet):', err.status, err.statusText);
              this.prices.set([]); // Set empty array on error
            }
          });
          this.api.listTraders(uuidToUse).subscribe({
            next: (res: any) => {
              const items: AgriInputTrader[] = Array.isArray(res) ? res : (res?.items ?? []);
              this.traders.set(items || []);
            },
            error: (err) => {
              console.warn('Could not load traders (may not exist yet):', err.status, err.statusText);
              this.traders.set([]); // Set empty array on error
            }
          });
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error in route subscription:', err);
        this.isLoading.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  private buildForms() {
    this.priceForm = this.fb.group({
      agriInputDate: ['', Validators.required],
      lowPrice: [null],
      averagePrice: [null],
      highPrice: [null],
      description: ['']
    });

    this.traderForm = this.fb.group({
      traderUuid: ['', Validators.required],
      status: ['', Validators.required],
      description: ['']
    });
  }

  /* ========= actions ========= */

  onEdit() {
    // Use UUID from ASA object, or fallback to route UUID
    const uuid = this.asa()?.uuid || this.currentUuid;
    if (uuid) {
      this.router.navigate(['/asa/edit', uuid]).then(
        (success) => console.log('Navigation successful:', success),
        (error) => console.error('Navigation failed:', error)
      );
    } else {
      console.error('Cannot navigate to edit: UUID is missing. ASA object:', this.asa(), 'Route UUID:', this.currentUuid);
    }
  }

  /* -- Prices -- */
  toggleAddPrice() { this.showAddPrice.set(!this.showAddPrice()); }

  savePrice() {
    if (!this.asa() || this.priceForm.invalid) return;
    const aiUuid = this.asa()!.uuid;
    const payload = {
      agriInputDate: this.priceForm.value.agriInputDate,
      lowPrice: this.priceForm.value.lowPrice ?? null,
      averagePrice: this.priceForm.value.averagePrice ?? null,
      highPrice: this.priceForm.value.highPrice ?? null,
      description: this.priceForm.value.description ?? null
    };
    this.api.addPrice(aiUuid, payload).subscribe((p: AgriInputPrice) => {
      this.prices.set([p, ...this.prices()]);
      this.showAddPrice.set(false);
      this.priceForm.reset();
    });
  }

  deletePrice(uuid: string) {
    this.api.removePrice(uuid).subscribe(() => {
      this.prices.set(this.prices().filter(p => p.uuid !== uuid));
    });
  }

  /* -- Traders -- */
  toggleAddTrader() { this.showAddTrader.set(!this.showAddTrader()); }

  saveTrader() {
    if (!this.asa() || this.traderForm.invalid) return;
    const aiUuid = this.asa()!.uuid;
    const payload = {
      traderUuid: this.traderForm.value.traderUuid,
      status: this.traderForm.value.status,
      description: this.traderForm.value.description ?? null
    };
    this.api.addTrader(aiUuid, payload).subscribe((t: AgriInputTrader) => {
      this.traders.set([t, ...this.traders()]);
      this.showAddTrader.set(false);
      this.traderForm.reset();
    });
  }

  deleteTrader(uuid: string) {
    this.api.removeTrader(uuid).subscribe(() => {
      this.traders.set(this.traders().filter(t => t.uuid !== uuid));
    });
  }

  /* ========= helpers ========= */

  hasCommodity() { return !!this.asa()?.commodity; }
  isTopLevel() { return !this.asa()?.parent; }

  // icons consistent with dashboard/reports visuals
  commodityIcon(name?: string | null): string {
    if (!name) return 'fas fa-question-circle';
    if (/seed|input/i.test(name)) return 'fas fa-seedling';
    if (/service/i.test(name)) return 'fas fa-tools';
    if (/activity/i.test(name)) return 'fas fa-tasks';
    return 'fas fa-box';
  }
}
