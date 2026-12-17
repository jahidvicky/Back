/**
 * Server-side price check for storefront orders.
 *
 * The storefront calculates the cart total in the browser. Before an order is
 * saved as "Paid" we recalculate the total with the same rules, but with every
 * unit price, lens price and insurance price raised to at least the real price
 * from the database and the fixed lens price list. If Stripe charged less than
 * that, the cart was tampered with and the order is refused.
 *
 * Keep LENS_PRICES and the shipping/tax rules in step with the storefront:
 *   ATAL_Home/src/page/lensSelection/Step4..Step7*.jsx
 *   ATAL_Home/src/page/checkout/Checkout.jsx
 */
const Product = require("../model/product-model");
const InsurancePolicy = require("../model/InsurancePolicy");
const CouponCode = require("../model/coupon-code-model");

const CONTACT_LENS_CATEGORY_ID = "6915735feeb23fa59c7d532b";

const FREE_SHIPPING_THRESHOLD = 200; // free shipping at $200 or more (client email, 2 Sep 2026)
const FLAT_RATE_SHIPPING = 15;

const TAX_RATES = {
  Ontario: 0.13,
  "Nova Scotia": 0.15,
  "New Brunswick": 0.15,
  Newfoundland: 0.15,
  "Prince Edward Island": 0.15,
  "British Columbia": 0.12,
  Manitoba: 0.12,
  Saskatchewan: 0.11,
  Quebec: 0.14975,
  Alberta: 0.05,
  "Northwest Territories": 0.05,
  Yukon: 0.05,
  Nunavut: 0.05,
};
const DEFAULT_TAX_RATE = 0.05;

// Lens add-on prices by option name (same list the storefront shows).
const LENS_PRICES = {
  lensType: {
    "Sun lenses": 19.5,
    "Transitions® GEN S™": 85, // also matches "Transitions® GEN S™ - <colour>"
    "Clear lenses": 0,
    "Blue-light treatment lenses": 22.5,
  },
  tint: {
    Grey: 19.5,
    Brown: 19.5,
    Green: 19.5,
    "Grey Polarised": 57.5,
    "Brown Polarised": 57.5,
    "Green Polarised": 57.5,
    Sapphire: 37,
    Silver: 37,
    Gold: 37,
  },
  thickness: {
    "Standard lenses": 0,
    "Polycarbonate lenses": 25,
    "Thin lenses": 40,
  },
  enhancement: {
    "Anti-reflective coating": 0,
    "C Shield": 25,
  },
};

class PricingError extends Error {}

const round2 = (n) => Math.round(Number(n) * 100) / 100;
const positive = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null);

function lensOptionPrice(group, option) {
  if (!option) return 0;
  const name = String(option.name || option.title || "").trim();
  const table = LENS_PRICES[group];
  if (name in table) return table[name];
  const prefix = Object.keys(table).find((k) => name.startsWith(`${k} - `));
  if (prefix) return table[prefix];
  throw new PricingError(`Unknown lens option "${name}"`);
}

// The cart stores either { lens: {...options}, totalPrice } or the options directly.
function lensPrice(lens) {
  if (!lens) return 0;
  const opts = lens.lens || lens;
  return (
    lensOptionPrice("lensType", opts.lensType) +
    lensOptionPrice("tint", opts.tint) +
    lensOptionPrice("thickness", opts.thickness) +
    lensOptionPrice("enhancement", opts.enhancement)
  );
}

// Lowest per-unit price this product has ever been offered at on the storefront.
function productFloorPrice(product) {
  const candidates = [
    positive(product.product_price),
    positive(product.product_sale_price),
    positive(product.discountedPrice),
    ...(product.contactLens_packs || []).map((p) => positive(p.salePrice)),
  ].filter((n) => n !== null);
  if (!candidates.length) throw new PricingError(`Product ${product._id} has no price`);
  return Math.min(...candidates);
}

async function policyPrice(policy) {
  if (!policy) return 0;
  const id = policy._id || policy.policyId;
  if (!id) throw new PricingError("Insurance policy is missing its id");
  const doc = await InsurancePolicy.findById(id).lean();
  if (!doc) throw new PricingError("Insurance policy not found");
  return Number(doc.price) || 0;
}

async function couponDiscount(code, subtotal) {
  if (!code) return 0;
  const coupon = await CouponCode.findOne({ coupon: String(code).toUpperCase(), isActive: true }).lean();
  if (!coupon) return 0;
  const now = new Date();
  if (new Date(coupon.startDate) > now || new Date(coupon.expiryDate) < now) return 0;
  if (coupon.minPurchase && subtotal < coupon.minPurchase) return 0;
  if (coupon.discountType === "percentage") return (subtotal * coupon.discountValue) / 100;
  if (coupon.discountType === "flat") return coupon.discountValue;
  return 0;
}

function shippingFor(subtotal) {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_RATE_SHIPPING;
}

/**
 * Returns the minimum amount (CAD) the customer must have paid for this order,
 * plus the trusted policy prices to store on each cart line.
 */
async function minimumOrderTotal({ cartItems, shippingAddress, coupon }) {
  if (!Array.isArray(cartItems) || !cartItems.length) throw new PricingError("Cart is empty");

  let subtotal = 0;
  const policyPrices = [];

  for (const item of cartItems) {
    const qty = Math.floor(Number(item.quantity) || 1);
    if (qty < 1 || qty > 100) throw new PricingError("Invalid quantity");

    const product = await Product.findById(item.productId || item.id).lean();
    if (!product) throw new PricingError("A product in the cart no longer exists");

    const categoryId = String(product.cat_id || item.categoryId || item.cat_id || "");
    const isContactLens = categoryId.includes(CONTACT_LENS_CATEGORY_ID);

    // Use the price the cart shows, but never less than the lowest real price.
    const claimed = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const unit = Math.max(claimed(item.price), productFloorPrice(product));
    const lens = isContactLens ? 0 : Math.max(claimed(item.lens?.totalPrice), lensPrice(item.lens));
    const pol = await policyPrice(item.policy);
    policyPrices.push(pol);

    subtotal += (unit + lens + pol) * qty;
  }

  subtotal = round2(subtotal);
  const taxRate = TAX_RATES[shippingAddress?.province] ?? DEFAULT_TAX_RATE;
  // Same rule as the storefront: tax on the pre-discount subtotal, by shipping province.
  const tax = round2(subtotal * taxRate);
  const shipping = shippingFor(subtotal);
  const discount = round2(await couponDiscount(coupon, subtotal));

  return {
    subtotal,
    minimumTotal: Math.max(round2(subtotal + tax + shipping - discount), 0.01),
    policyPrices,
  };
}

module.exports = {
  minimumOrderTotal,
  shippingFor,
  PricingError,
  FREE_SHIPPING_THRESHOLD,
  FLAT_RATE_SHIPPING,
  LENS_PRICES,
};
