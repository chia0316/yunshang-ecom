import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

interface CouponValidation {
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  discountAmount: number;
  // null for a storewide coupon; e.g. "Sofas" when scoped to a category.
  scopeLabel: string | null;
}

export interface CouponLineItem {
  id: number; // product_id
  price: number;
  quantity: number;
}

// Coupon discount is never trusted from anywhere but the backend — this
// re-validates against the live cart contents any time the applied code or
// cart changes, so a stale/mis-scoped discount can never be shown or
// charged. category_id is intentionally not sent — the backend resolves it
// itself from product_id so the client can't misrepresent which category an
// item belongs to.
export function useAppliedCoupon(code: string | null, items: CouponLineItem[]) {
  const [coupon, setCoupon] = useState<CouponValidation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Items change identity every render (new array from cart state) even
  // when their actual content hasn't — key the effect on a stable
  // stringified form instead, so this doesn't re-validate on every render.
  const itemsKey = JSON.stringify(items.map((i) => [i.id, i.price, i.quantity]));

  useEffect(() => {
    if (!code || items.length === 0) {
      setCoupon(null);
      setError(null);
      return;
    }
    setLoading(true);
    apiFetch<CouponValidation>('/api/coupons/validate', {
      auth: false,
      method: 'POST',
      body: JSON.stringify({
        code,
        items: items.map((item) => ({
          product_id: item.id,
          price: item.price,
          quantity: item.quantity,
        })),
      }),
    })
      .then((res) => {
        setCoupon(res);
        setError(null);
      })
      .catch((err) => {
        setCoupon(null);
        setError(err instanceof Error ? err.message : 'Invalid coupon code');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, itemsKey]);

  return { coupon, error, loading };
}
