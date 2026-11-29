import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { authInterceptor } from '../../auth/interceptors/auth.interceptor';
import { AuthResponse } from '../../auth/models/auth.model';
import { AuthenticationService } from '../../auth/services/authentication.service';
import { CartDto } from '../models/cart.model';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let httpTestingController: HttpTestingController;

  const cart: CartDto = {
    items: [
      {
        productId: 'product-id',
        name: 'Test product',
        slug: 'test-product',
        primaryImageUrl: null,
        unitPrice: 12.5,
        quantity: 2,
        stock: 5,
        lineTotal: 25,
        isAvailable: true,
      },
    ],
    totalQuantity: 2,
    totalPrice: 25,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(CartService);
    httpTestingController = TestBed.inject(HttpTestingController);

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const authResponse: AuthResponse = {
      accessToken: 'cart-test-access-token',
      accessTokenExpiresAt: expiresAt,
      refreshToken: 'cart-test-refresh-token',
      refreshTokenExpiresAt: expiresAt,
      user: {
        id: 'user-id',
        email: 'person@example.com',
        firstName: 'Test',
        lastName: 'Customer',
        fullName: 'Test Customer',
        phoneNumber: null,
        avatarUrl: null,
        role: 'Customer',
        emailConfirmed: true,
        createdAt: new Date().toISOString(),
      },
    };
    TestBed.inject(AuthenticationService)
      .login({ email: 'person@example.com', password: 'password' })
      .subscribe();
    httpTestingController.expectOne(`${API_BASE_URL}/api/auth/login`).flush(authResponse);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('gets the authenticated cart using the Bearer token', () => {
    let response: CartDto | undefined;
    service.getCart().subscribe((result) => (response = result));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/api/cart`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer cart-test-access-token');
    request.flush(cart);
    expect(response).toEqual(cart);
  });

  it('adds a cart item using the documented request body', () => {
    service.addItem({ productId: 'product-id', quantity: 2 }).subscribe();

    const request = httpTestingController.expectOne(`${API_BASE_URL}/api/cart/items`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ productId: 'product-id', quantity: 2 });
    request.flush(cart);
  });

  it('updates a cart item using the documented quantity body', () => {
    service.updateItem('product-id', { quantity: 3 }).subscribe();

    const request = httpTestingController.expectOne(`${API_BASE_URL}/api/cart/items/product-id`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ quantity: 3 });
    request.flush(cart);
  });

  it('removes one cart item and exposes the updated cart response', () => {
    let response: CartDto | undefined;
    service.removeItem('product-id').subscribe((result) => (response = result));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/api/cart/items/product-id`);
    expect(request.request.method).toBe('DELETE');
    request.flush(cart);
    expect(response).toEqual(cart);
  });

  it('clears the cart with the documented empty 204 response', () => {
    let completed = false;
    service.clearCart().subscribe(() => (completed = true));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/api/cart`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(completed).toBe(true);
  });
});
