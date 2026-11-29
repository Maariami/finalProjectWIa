export interface CartItemDto {
  productId: string;
  name: string;
  slug: string;
  primaryImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  stock: number;
  lineTotal: number;
  isAvailable: boolean;
}

export interface CartDto {
  items: CartItemDto[];
  totalQuantity: number;
  totalPrice: number;
}

export interface AddCartItemRequest {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}
