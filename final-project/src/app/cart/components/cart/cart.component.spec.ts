import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CartDto } from '../../models/cart.model';
import { CartService } from '../../services/cart.service';
import { CartComponent } from './cart.component';

const populatedCart: CartDto = {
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
    {
      productId: 'other-product-id',
      name: 'Unavailable product',
      slug: 'unavailable-product',
      primaryImageUrl: '/image.jpg',
      unitPrice: 8,
      quantity: 1,
      stock: 0,
      lineTotal: 8,
      isAvailable: false,
    },
  ],
  totalQuantity: 3,
  totalPrice: 33,
};

describe('CartComponent', () => {
  let fixture: ComponentFixture<CartComponent>;
  let cartService: {
    getCart: ReturnType<typeof vi.fn<CartService['getCart']>>;
    clearCart: ReturnType<typeof vi.fn<CartService['clearCart']>>;
    addItem: ReturnType<typeof vi.fn<CartService['addItem']>>;
    updateItem: ReturnType<typeof vi.fn<CartService['updateItem']>>;
    removeItem: ReturnType<typeof vi.fn<CartService['removeItem']>>;
  };

  beforeEach(() => {
    cartService = {
      getCart: vi.fn<CartService['getCart']>(),
      clearCart: vi.fn<CartService['clearCart']>(),
      addItem: vi.fn<CartService['addItem']>(),
      updateItem: vi.fn<CartService['updateItem']>(),
      removeItem: vi.fn<CartService['removeItem']>(),
    };
    cartService.getCart.mockReturnValue(of(populatedCart));
    cartService.clearCart.mockReturnValue(of(undefined));
    cartService.updateItem.mockReturnValue(of(populatedCart));
    cartService.removeItem.mockReturnValue(of(populatedCart));

    TestBed.configureTestingModule({
      imports: [CartComponent],
      providers: [provideRouter([]), { provide: CartService, useValue: cartService }],
    });
    fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders cart lines, availability, stock, and totals from the API response', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Test product');
    expect(text).toContain('Unavailable');
    expect(text).toContain('Stock: 0');
    expect(text).toContain('Total quantity');
    expect(text).toContain('3');
    expect(text).toContain('33.00');
    expect(text).toContain('25.00');
  });

  it('does not show removal success or remove the displayed line when the API fails', () => {
    cartService.removeItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { detail: 'Cart service unavailable.' },
          }),
      ),
    );
    fixture.detectChanges();

    const removeButton = fixture.nativeElement.querySelector(
      '.cart-item__remove',
    ) as HTMLButtonElement;
    removeButton.click();
    fixture.detectChanges();

    expect(cartService.removeItem).toHaveBeenCalledWith('product-id');
    expect(fixture.nativeElement.textContent).toContain('Cart service unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Test product');
    expect(fixture.nativeElement.textContent).not.toContain('removed from your cart');
  });

  it('updates the displayed cart from the API response after changing a quantity', () => {
    const updatedCart: CartDto = {
      items: [{ ...populatedCart.items[0], quantity: 3, lineTotal: 37.5 }, populatedCart.items[1]],
      totalQuantity: 4,
      totalPrice: 45.5,
    };
    cartService.updateItem.mockReturnValue(of(updatedCart));
    fixture.detectChanges();

    const increaseButton = fixture.nativeElement.querySelector(
      '[aria-label="Increase quantity for Test product"]',
    ) as HTMLButtonElement;
    increaseButton.click();
    fixture.detectChanges();

    expect(cartService.updateItem).toHaveBeenCalledWith('product-id', { quantity: 3 });
    const summary = fixture.nativeElement.querySelector('.cart-summary')?.textContent as string;
    expect(summary).toMatch(/Total quantity\s*4/);
    expect(summary).toContain('45.50');
    expect(fixture.nativeElement.textContent).toContain('37.50');
  });

  it('shows stock errors and retains the API quantity when an increment is rejected', () => {
    cartService.updateItem.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Only 2 units are available.' },
          }),
      ),
    );
    fixture.detectChanges();

    const increaseButton = fixture.nativeElement.querySelector(
      '[aria-label="Increase quantity for Test product"]',
    ) as HTMLButtonElement;
    increaseButton.click();
    fixture.detectChanges();

    const quantity = fixture.nativeElement.querySelector(
      '.cart-item__stepper output',
    ) as HTMLOutputElement;
    expect(quantity.textContent).toBe('2');
    expect(fixture.nativeElement.textContent).toContain('Only 2 units are available.');
    expect(fixture.nativeElement.textContent).not.toContain('Quantity updated.');
  });

  it('removes only the selected product using the updated cart returned by the API', () => {
    const remainingCart: CartDto = {
      items: [populatedCart.items[1]],
      totalQuantity: 1,
      totalPrice: 8,
    };
    cartService.removeItem.mockReturnValue(of(remainingCart));
    fixture.detectChanges();

    const removeButton = fixture.nativeElement.querySelector(
      '.cart-item__remove',
    ) as HTMLButtonElement;
    removeButton.click();
    fixture.detectChanges();

    expect(cartService.removeItem).toHaveBeenCalledWith('product-id');
    const remainingItems = fixture.nativeElement.querySelectorAll('.cart-item');
    expect(remainingItems).toHaveLength(1);
    expect(remainingItems[0].textContent).toContain('Unavailable product');
    expect(remainingItems[0].textContent).not.toContain('Test product');
    expect(fixture.nativeElement.textContent).toContain('8.00');
    expect(fixture.nativeElement.textContent).toContain('1');
  });

  it('uses non-editable stepper controls and prevents quantities outside the API limits', () => {
    const decreaseAtMinimum = fixture.nativeElement.querySelector(
      '[aria-label="Decrease quantity for Unavailable product"]',
    ) as HTMLButtonElement;
    const increaseButton = fixture.nativeElement.querySelector(
      '[aria-label="Increase quantity for Test product"]',
    ) as HTMLButtonElement;

    expect(fixture.nativeElement.querySelector('input')).toBeNull();
    expect(
      [...fixture.nativeElement.querySelectorAll('button')].some((button: HTMLButtonElement) =>
        button.textContent?.includes('Update quantity'),
      ),
    ).toBe(false);
    expect(decreaseAtMinimum.disabled).toBe(true);
    expect(cartService.updateItem).not.toHaveBeenCalled();
    expect(increaseButton.disabled).toBe(false);
  });

  it('clears the cart and opens the notice only after the API confirms it is empty', () => {
    cartService.getCart.mockReturnValueOnce(of({ items: [], totalQuantity: 0, totalPrice: 0 }));
    const checkoutButton = fixture.nativeElement.querySelector(
      '.cart-summary__checkout',
    ) as HTMLButtonElement;
    checkoutButton.click();
    fixture.detectChanges();

    expect(cartService.clearCart).toHaveBeenCalledOnce();
    expect(cartService.getCart).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('Your cart is empty');
    expect(fixture.nativeElement.textContent).toContain('Cart cleared successfully.');
    expect(fixture.nativeElement.textContent).not.toContain('Payment was successful');
    expect(fixture.nativeElement.querySelectorAll('.cart-item')).toHaveLength(0);
  });

  it('does not open the checkout popup or empty the displayed cart if clearing fails', () => {
    cartService.clearCart.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { detail: 'Cart could not be cleared.' },
          }),
      ),
    );
    const checkoutButton = fixture.nativeElement.querySelector(
      '.cart-summary__checkout',
    ) as HTMLButtonElement;
    checkoutButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cart could not be cleared.');
    expect(fixture.nativeElement.textContent).toContain('Test product');
    expect(fixture.nativeElement.querySelector('.checkout-modal')).toBeNull();
  });

  it('does not open the checkout popup when the empty-cart refresh fails', () => {
    cartService.getCart.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { detail: 'Cart refresh failed.' },
          }),
      ),
    );
    const checkoutButton = fixture.nativeElement.querySelector(
      '.cart-summary__checkout',
    ) as HTMLButtonElement;
    checkoutButton.click();
    fixture.detectChanges();

    expect(cartService.clearCart).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('.checkout-modal')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Cart refresh failed.');
    expect(fixture.nativeElement.textContent).not.toContain('Cart cleared successfully.');
  });

  it('shows a sign-in link when the cart request is unauthorized', () => {
    fixture.destroy();
    cartService.getCart.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Sign in again');
    expect(fixture.nativeElement.textContent).toContain(
      'Your session has expired. Sign in again to access your cart.',
    );
  });
});
