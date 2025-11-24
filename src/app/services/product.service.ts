import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { ApiClient } from './api-client.service';
import {
  Product,
  CreateProductRequest,
  AgroprocessorProduct,
  LinkProductRequest
} from '../models/product.model';
import { map, catchError } from 'rxjs/operators';


@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly base = 'products';

  constructor(private api: ApiClient) {}

  private agroprocessorProductsSubject = new Subject<AgroprocessorProduct[]>();
  agroprocessorProducts$ = this.agroprocessorProductsSubject.asObservable();

  // ---------------------------------------------------
  // CRUD OPERATIONS
  // ---------------------------------------------------

  /** Get all products */
/*
  getAllProducts(): Observable<Product[]> {
    return this.api.get<Product[]>(this.base);
  }
*/

  getAllProducts(): Observable<Product[]> {
    return this.api.get<any>(`${this.base}`).pipe(
        map(res => Array.isArray(res) ? res : res.items ?? [])
    );
  }

  /** Get product by UUID */
  getProductById(uuid: string): Observable<Product> {
    return this.api.get<Product>(`${this.base}/${uuid}`);
  }

  /** Create a new product */
  createProduct(body: CreateProductRequest): Observable<Product> {
    return this.api.post<Product>(this.base, body);
  }

  /** Update an existing product */
  updateProduct(uuid: string, updates: Partial<Product>): Observable<Product> {
    return this.api.put<Product>(`${this.base}/${uuid}`, updates);
  }

  /** Delete a product */
  deleteProduct(uuid: string): Observable<void> {
    return this.api.delete<void>(`${this.base}/${uuid}`);
  }

  // ---------------------------------------------------
  // SEARCH
  // ---------------------------------------------------

  /**
   * Search products by optional filters
   * ?searchTerm=&category=&productType=&status=
   */
  searchProducts(params: {
    searchTerm?: string;
    category?: string;
    productType?: string;
    status?: string;
  }): Observable<Product[]> {
    return this.api.get<Product[]>(`${this.base}/search`, { params });
  }

  // ---------------------------------------------------
  // ENUM LOOKUPS
  // ---------------------------------------------------

  /**
   * Get available product enums from backend:
   * categories, types, statuses
   * GET /api/products/lookups
   */
  getLookups(): Observable<{
    categories: { key: string; label: string }[];
    types: { key: string; label: string }[];
    statuses: { key: string; label: string }[];
  }> {
    return this.api.get(`${this.base}/lookups`);
  }

  // ---------------------------------------------------
  // AGROPROCESSOR ↔ PRODUCT LINKS
  // ---------------------------------------------------

  /**
   * Get all products linked to a specific agroprocessor
   * GET /api/agroprocessors/{uuid}/products
   */
  getProductsByAgroprocessor(agroprocessorUuid: string): Observable<AgroprocessorProduct[]> {
    return this.api.get<AgroprocessorProduct[]>(`agroprocessors/${agroprocessorUuid}/products`).pipe(
        map(list => {
          this.agroprocessorProductsSubject.next(list);
          return list;
        })
    );
  }


  /**
   * Link a product to an agroprocessor
   * POST /api/agroprocessors/{uuid}/products
   */
  linkProductToAgroprocessor(payload: LinkProductRequest): Observable<AgroprocessorProduct> {
    return this.api.post<AgroprocessorProduct>(
        `agroprocessors/${payload.agroprocessorUuid}/products`,
        payload
    );
  }

  /**
   * Unlink a product from an agroprocessor
   * DELETE /api/agroprocessors/products/{linkUuid}
   */
  unlinkProduct(linkUuid: string): Observable<void> {
    return this.api.delete<void>(`agroprocessors/products/${linkUuid}`);
  }

  getAll(): Observable<Product[]> {
    return this.api.get<Product[]>(`${this.base}`);
  }

  // ---------------------------------------------------
  // IMAGE UPLOAD
  // ---------------------------------------------------

  uploadProductImage(uuid: string, file: File): Observable<Product> {
    const form = new FormData();
    form.append('image', file);
    return this.api.post<Product>(`${this.base}/${uuid}/image`, form);
  }

  // ---------------------------------------------------
  // IMAGE FETCH (BLOB)
  // ---------------------------------------------------

  getProductImageBlob(uuid: string): Observable<string> {
    return this.api.get<Blob>(`${this.base}/${uuid}/image`, {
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
}
