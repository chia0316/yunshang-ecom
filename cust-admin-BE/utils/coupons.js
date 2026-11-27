const Coupon = require('../productModels/Coupon.model');
const Product = require('../productModels/Product.model');
const Category = require('../productModels/Category.model');

// A line item is eligible for a scoped coupon if the coupon has no scope at
// all (both arrays empty — today's storewide behavior), or its category is
// in applicable_category_ids, OR its product is in applicable_product_ids.
// OR, not AND: product-level scoping is normally used to carve an
// *exception into* a category scope ("10% off Sofas, plus this one
// Bestseller chair technically filed under Accent Chairs") — AND would make
// the product list a filter on the category list rather than an addition,
// which isn't how an admin adding a product to the list is thinking about it.
const isEligible = (item, coupon) => {
  const hasScope = coupon.applicable_category_ids.length > 0 || coupon.applicable_product_ids.length > 0;
  if (!hasScope) return true;
  return (
    coupon.applicable_category_ids.includes(item.category_id) ||
    coupon.applicable_product_ids.includes(item.product_id)
  );
};

// Human-readable description of what a scoped coupon applies to, for the
// public coupon listing and for the "doesn't apply to your cart" error.
// Keeps product-level scoping simple in both places rather than naming
// every product (could be a long, unwieldy list) — the category names (if
// any) carry the description, products are just acknowledged as "plus
// select items".
const describeScope = async (coupon) => {
  const hasCategories = coupon.applicable_category_ids.length > 0;
  const hasProducts = coupon.applicable_product_ids.length > 0;
  if (!hasCategories && !hasProducts) return null;

  if (hasCategories) {
    const categories = await Category.findAll({
      where: { id: coupon.applicable_category_ids },
      attributes: ['name']
    });
    const names = categories.map((c) => c.name).join(' or ');
    return hasProducts ? `${names} (plus select items)` : names;
  }
  return 'select items';
};

// Shared by the cart-side "validate" endpoint and order creation — order
// creation re-validates and computes the discount server-side rather than
// trusting whatever the client sends, since coupon math is easy to fake.
// `lineItems` is [{ product_id, price, quantity }] — category_id is always
// resolved here from the database, never taken from the caller.
const resolveCoupon = async (code, lineItems) => {
  if (!code) {
    return { coupon: null, discountAmount: 0, scopeLabel: null, error: null };
  }
  const coupon = await Coupon.findOne({ where: { code: code.toUpperCase() } });
  if (!coupon || !coupon.is_active) {
    return { coupon: null, discountAmount: 0, scopeLabel: null, error: 'Invalid or inactive coupon code' };
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    return { coupon: null, discountAmount: 0, scopeLabel: null, error: 'This coupon has expired' };
  }
  if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
    return {
      coupon: null,
      discountAmount: 0,
      scopeLabel: null,
      error: 'This coupon has reached its usage limit'
    };
  }

  const productIds = lineItems.map((item) => item.product_id);
  const products = await Product.findAll({
    where: { id: productIds },
    attributes: ['id', 'category_id']
  });
  const categoryByProductId = new Map(products.map((p) => [p.id, p.category_id]));

  const itemsWithCategory = lineItems.map((item) => ({
    ...item,
    category_id: categoryByProductId.get(item.product_id) ?? null
  }));

  const scopeLabel = await describeScope(coupon);
  const eligibleItems = itemsWithCategory.filter((item) => isEligible(item, coupon));

  if (scopeLabel && eligibleItems.length === 0) {
    return {
      coupon: null,
      discountAmount: 0,
      scopeLabel,
      error: `This coupon only applies to ${scopeLabel} — add a matching item to your cart first.`
    };
  }

  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  if (coupon.min_order_amount && eligibleSubtotal < Number(coupon.min_order_amount)) {
    return {
      coupon: null,
      discountAmount: 0,
      scopeLabel,
      error: `This coupon requires a minimum order of $${Number(coupon.min_order_amount).toFixed(2)}${
        scopeLabel ? ` on ${scopeLabel}` : ''
      }`
    };
  }

  const rawDiscount =
    coupon.discount_type === 'percent'
      ? eligibleSubtotal * (Number(coupon.discount_value) / 100)
      : Number(coupon.discount_value);
  const discountAmount = Math.min(rawDiscount, eligibleSubtotal);

  return { coupon, discountAmount, scopeLabel, error: null };
};

module.exports = { resolveCoupon, describeScope };
