/*
 * Customer-facing delivery estimate (POST /api/shipping/delivery-estimate).
 *
 * The estimate is optional information on the checkout page; it never affects
 * prices or shipping charges (those are computed server-side in
 * utils/orderPricing.js). So this service is built to answer fast and fail
 * soft:
 *   - every Loomis call is bounded (SOAP timeout + hard deadline),
 *   - identical lookups share one in-flight request,
 *   - good answers are cached for a short time,
 *   - after repeated Loomis outages we stop calling it for a short cool-down,
 *   - we never invent a date when Loomis does not give one.
 */
const dayjs = require("dayjs");
const loomisService = require("./loomisService");
const getProvinceFromPostalCode = require("../utils/getProvinceFromPostalCode");
const { withTimeout } = require("../utils/withTimeout");

const SOAP_TIMEOUT_MS = Number(process.env.DELIVERY_ESTIMATE_SOAP_TIMEOUT_MS) || 6000;
const DEADLINE_MS = Number(process.env.DELIVERY_ESTIMATE_DEADLINE_MS) || 7000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 500;
const BREAKER_THRESHOLD = 3;
const BREAKER_COOLDOWN_MS = 60 * 1000;

// Canadian postal code: no D, F, I, O, Q, U; no W or Z as first letter.
const POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/;

class EstimateError extends Error {
    constructor(code, status, message) {
        super(message);
        this.code = code;
        this.status = status;
    }
}

const cache = new Map(); // key -> { value, expires }
const inFlight = new Map(); // key -> Promise
const breaker = { failures: 0, openUntil: 0 };

const NETWORK_CODES = new Set([
    "ETIMEDOUT", "ECONNABORTED", "ECONNRESET", "ECONNREFUSED", "ENOTFOUND",
    "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ETIMEOUT_DEADLINE", "ERR_SOCKET_CONNECTION_TIMEOUT",
]);

function normalizePostal(raw) {
    return String(raw || "").replace(/\s/g, "").toUpperCase();
}

function formatDate(d) {
    return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

function classify(err) {
    if (err instanceof EstimateError) return err;
    const code = err?.code || err?.cause?.code;
    const msg = String(err?.message || "");
    if (code === "ETIMEOUT_DEADLINE" || code === "ECONNABORTED" || code === "ETIMEDOUT" || /timeout/i.test(msg)) {
        return new EstimateError("ESTIMATE_TIMEOUT", 504, "Shipping provider timed out");
    }
    if (NETWORK_CODES.has(code)) {
        return new EstimateError("SHIPPING_PROVIDER_UNAVAILABLE", 503, "Shipping provider unavailable");
    }
    if (/^Loomis getRates error/.test(msg)) {
        if (/postal|zip/i.test(msg)) {
            return new EstimateError("INVALID_POSTAL_CODE", 422, "Postal code not recognised by the shipping provider");
        }
        return new EstimateError("SHIPPING_PROVIDER_ERROR", 502, "Shipping provider returned an error");
    }
    return new EstimateError("SHIPPING_PROVIDER_ERROR", 502, "Unexpected shipping provider response");
}

function isOutage(estimateErr) {
    return estimateErr.code === "ESTIMATE_TIMEOUT" || estimateErr.code === "SHIPPING_PROVIDER_UNAVAILABLE";
}

async function lookup(postal) {
    const rateResult = await withTimeout(
        loomisService.getRates(
            {
                destination: postal,
                // Standard (DD) is the slowest service, so the estimate is conservative.
                serviceType: "DD",
                receiverName: "CUSTOMER",
                deliveryAddress: "1 Main St",
                deliveryCity: "Toronto",
                weight: 1,
            },
            { timeoutMs: SOAP_TIMEOUT_MS }
        ),
        DEADLINE_MS,
        "Loomis getRates"
    );

    const d = rateResult?.expectedDeliveryDate;
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) {
        // Do not make up a date when Loomis does not give one.
        throw new EstimateError("ESTIMATE_UNAVAILABLE", 502, "Shipping provider did not return a delivery date");
    }
    const maxD = new Date(d);
    maxD.setDate(maxD.getDate() + 1); // existing 1-day buffer
    return { estimatedDelivery: formatDate(d), estimatedDeliveryMax: formatDate(maxD) };
}

async function getDeliveryEstimate(rawDestination) {
    const postal = normalizePostal(rawDestination);
    const province = getProvinceFromPostalCode(postal);
    if (!POSTAL_RE.test(postal) || !province) {
        throw new EstimateError("INVALID_POSTAL_CODE", 400, "Invalid Canadian postal code");
    }

    const key = `${postal}:${dayjs().format("YYYYMMDD")}`;
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return { ...hit.value, province, cached: true };

    if (breaker.openUntil > Date.now()) {
        throw new EstimateError("SHIPPING_PROVIDER_UNAVAILABLE", 503, "Shipping provider unavailable");
    }

    let p = inFlight.get(key);
    if (!p) {
        p = lookup(postal)
            .then((value) => {
                breaker.failures = 0;
                if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
                cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
                return value;
            })
            .catch((err) => {
                const e = classify(err);
                if (isOutage(e)) {
                    breaker.failures += 1;
                    if (breaker.failures >= BREAKER_THRESHOLD) {
                        breaker.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
                        breaker.failures = 0;
                    }
                }
                console.error("[DeliveryEstimate]", e.code, "-", err?.code || "", err?.message);
                throw e;
            })
            .finally(() => inFlight.delete(key));
        inFlight.set(key, p);
    }
    const value = await p;
    return { ...value, province };
}

function _resetForTests() {
    cache.clear();
    inFlight.clear();
    breaker.failures = 0;
    breaker.openUntil = 0;
}

module.exports = { getDeliveryEstimate, EstimateError, POSTAL_RE, _resetForTests };
