import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, finalize, switchMap, tap } from 'rxjs';
import { CartDto, CartItemDto } from '../../models/cart.model';
import { CartService } from '../../services/cart.service';
import { readCartApiError } from '../../utils/cart-api-error';

@Component({
  selector: 'app-cart',
  imports: [DecimalPipe, RouterLink],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.scss',
})
export class CartComponent implements OnInit {
  private readonly cartService = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly cart = signal<CartDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly loadUnauthorized = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly actionUnauthorized = signal(false);
  protected readonly actionSuccess = signal<string | null>(null);
  protected readonly actionInProgress = signal(false);
  protected readonly checkoutModalOpen = signal(false);

  ngOnInit(): void {
    this.loadCart();
  }

  protected loadCart(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.loadUnauthorized.set(false);
    this.checkoutModalOpen.set(false);
    this.cartService
      .getCart()
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (cart) => {
          this.cart.set(cart);
        },
        error: (error: unknown) => {
          this.cart.set(null);
          this.loadUnauthorized.set(this.isUnauthorized(error));
          this.loadError.set(readCartApiError(error, 'Could not load your cart.'));
        },
      });
  }

  protected decreaseQuantity(item: CartItemDto): void {
    if (this.actionInProgress()) return;
    if (item.quantity <= 1) return;
    this.setQuantity(item, item.quantity - 1);
  }

  protected increaseQuantity(item: CartItemDto): void {
    if (this.actionInProgress()) return;
    if (item.quantity >= 99) {
      this.actionError.set('The maximum quantity per product is 99.');
      this.actionUnauthorized.set(false);
      this.actionSuccess.set(null);
      return;
    }
    this.setQuantity(item, item.quantity + 1);
  }

  protected removeItem(item: CartItemDto): void {
    if (this.actionInProgress()) return;
    this.applyCartMutation(
      this.cartService.removeItem(item.productId),
      `${item.name} removed from your cart.`,
    );
  }

  protected proceedToCheckout(): void {
    const cart = this.cart();
    if (!cart || cart.items.length === 0 || this.actionInProgress()) return;

    this.actionInProgress.set(true);
    this.actionError.set(null);
    this.actionUnauthorized.set(false);
    this.actionSuccess.set(null);
    this.loadError.set(null);
    this.checkoutModalOpen.set(false);
    let clearRequestSucceeded = false;

    this.cartService
      .clearCart()
      .pipe(
        tap(() => {
          clearRequestSucceeded = true;
          this.cart.set(null);
          this.loading.set(true);
        }),
        switchMap(() => this.cartService.getCart()),
        finalize(() => {
          this.actionInProgress.set(false);
          this.loading.set(false);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updatedCart) => {
          this.cart.set(updatedCart);
          if (updatedCart.items.length === 0) {
            this.checkoutModalOpen.set(true);
          } else {
            this.actionError.set('The refreshed cart still contains items.');
          }
        },
        error: (error: unknown) => {
          if (clearRequestSucceeded) {
            this.cart.set(null);
            this.loadUnauthorized.set(this.isUnauthorized(error));
            this.loadError.set(
              `The cart was cleared, but its updated contents could not be verified. ${readCartApiError(error, 'Try reloading the cart.')}`,
            );
          } else {
            this.actionUnauthorized.set(this.isUnauthorized(error));
            this.actionError.set(readCartApiError(error, 'Could not clear your cart.'));
          }
        },
      });
  }

  protected closeCheckoutModal(): void {
    this.checkoutModalOpen.set(false);
  }

  private applyCartMutation(operation: Observable<CartDto>, successMessage: string): void {
    this.actionInProgress.set(true);
    this.actionError.set(null);
    this.actionUnauthorized.set(false);
    this.actionSuccess.set(null);
    this.checkoutModalOpen.set(false);

    operation
      .pipe(
        finalize(() => this.actionInProgress.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updatedCart) => {
          this.cart.set(updatedCart);
          this.actionSuccess.set(successMessage);
        },
        error: (error: unknown) => {
          this.actionUnauthorized.set(this.isUnauthorized(error));
          this.actionError.set(readCartApiError(error, 'Could not update your cart.'));
        },
      });
  }

  private setQuantity(item: CartItemDto, quantity: number): void {
    this.applyCartMutation(
      this.cartService.updateItem(item.productId, { quantity }),
      'Quantity updated.',
    );
  }

  private isUnauthorized(error: unknown): boolean {
    return error instanceof HttpErrorResponse && error.status === 401;
  }
}
