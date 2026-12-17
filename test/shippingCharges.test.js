// Guard: the delivery-estimate work must not change authoritative shipping charges.
const test = require("node:test");
const assert = require("node:assert");
const { shippingFor, FREE_SHIPPING_THRESHOLD, FLAT_RATE_SHIPPING } = require("../utils/orderPricing");

test("free shipping at $200 or more, flat $15 below", () => {
    assert.strictEqual(FREE_SHIPPING_THRESHOLD, 200);
    assert.strictEqual(FLAT_RATE_SHIPPING, 15);
    assert.strictEqual(shippingFor(199.99), 15);
    assert.strictEqual(shippingFor(200), 0);
    assert.strictEqual(shippingFor(350), 0);
});

test("shipping charge does not depend on the Loomis estimate", () => {
    const loomisService = require("../services/loomisService");
    const real = loomisService.getRates;
    loomisService.getRates = () => { throw new Error("Loomis must not be called for pricing"); };
    try {
        assert.strictEqual(shippingFor(50), 15);
    } finally {
        loomisService.getRates = real;
    }
});
