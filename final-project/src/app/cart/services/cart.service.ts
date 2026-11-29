import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { AddCartItemRequest, CartDto, UpdateCartItemRequest } from '../models/cart.model';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/cart`;

  getCart(): Observable<CartDto> {
    return this.http.get<CartDto>(this.baseUrl);
  }

  clearCart(): Observable<void> {
    return this.http.delete<void>(this.baseUrl);
  }

  addItem(request: AddCartItemRequest): Observable<CartDto> {
    return this.http.post<CartDto>(`${this.baseUrl}/items`, request);
  }

  updateItem(productId: string, request: UpdateCartItemRequest): Observable<CartDto> {
    return this.http.put<CartDto>(
      `${this.baseUrl}/items/${encodeURIComponent(productId)}`,
      request,
    );
  }

  removeItem(productId: string): Observable<CartDto> {
    return this.http.delete<CartDto>(`${this.baseUrl}/items/${encodeURIComponent(productId)}`);
  }
}
