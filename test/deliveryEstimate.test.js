// Run with: npm test   (node:test, no network, Loomis is stubbed)
process.env.DELIVERY_ESTIMATE_DEADLINE_MS = "300";
process.env.DELIVERY_ESTIMATE_SOAP_TIMEOUT_MS = "200";

const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");

const loomisService = require("../services/loomisService");
const svc = require("../services/deliveryEstimateService");
const controller = require("../controller/loomisController");
const { withTimeout } = require("../utils/withTimeout");

const realGetRates = loomisService.getRates;

function fakeRes() {
    return {
        statusCode: 200,
        body: null,
        headersSent: false,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; this.headersSent = true; return this; },
    };
}
async function call(destination) {
    const res = fakeRes();
    await controller.getDeliveryEstimate({ body: { destination } }, res);
    return res;
}
const date = (y, m, d) => new Date(y, m - 1, d, 17);

test.beforeEach(() => {
    svc._resetForTests();
    loomisService.getRates = realGetRates;
});
test.after(() => { loomisService.getRates = realGetRates; });

test("successful estimate returns Loomis date range", async () => {
    loomisService.getRates = async () => ({ expectedDeliveryDate: date(2026, 12, 21) });
    const res = await call("m5v 2t6");
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.match(res.body.estimatedDelivery, /Dec.*21.*2026/);
    assert.match(res.body.estimatedDeliveryMax, /Dec.*22.*2026/);
    assert.strictEqual(res.body.province, "ON");
});

test("invalid Canadian postal codes are rejected without calling Loomis", async () => {
    let called = 0;
    loomisService.getRates = async () => { called++; return {}; };
    for (const pc of ["12345", "D1A1A1", "W1A1A1", "M5V2T", "M5V 2T6X", "ZZZ"]) {
        const res = await call(pc);
        assert.strictEqual(res.statusCode, 400, pc);
        assert.strictEqual(res.body.code, "INVALID_POSTAL_CODE");
    }
    assert.strictEqual((await call("")).statusCode, 400);
    assert.strictEqual(called, 0);
});

test("Loomis hang returns 504 within the deadline", async () => {
    loomisService.getRates = () => new Promise(() => {}); // never settles
    const t0 = Date.now();
    const res = await call("M5V2T6");
    assert.ok(Date.now() - t0 < 1000, "answered quickly");
    assert.strictEqual(res.statusCode, 504);
    assert.strictEqual(res.body.code, "ESTIMATE_TIMEOUT");
    assert.strictEqual(res.body.message, "Estimated delivery is temporarily unavailable");
});

test("network outage (ETIMEDOUT) returns 503 and leaks nothing", async () => {
    loomisService.getRates = async () => {
        const e = new Error("connect ETIMEDOUT 67.226.191.102:443 user=secret");
        e.code = "ETIMEDOUT";
        throw e;
    };
    const res = await call("T2P1J9");
    assert.ok([503, 504].includes(res.statusCode));
    assert.ok(!JSON.stringify(res.body).includes("67.226"));
    assert.ok(!JSON.stringify(res.body).includes("secret"));
});

test("unavailable provider (ECONNREFUSED) returns 503", async () => {
    loomisService.getRates = async () => { const e = new Error("refused"); e.code = "ECONNREFUSED"; throw e; };
    const res = await call("V6B1A1");
    assert.strictEqual(res.statusCode, 503);
    assert.strictEqual(res.body.code, "SHIPPING_PROVIDER_UNAVAILABLE");
});

test("no date from Loomis is not fabricated", async () => {
    loomisService.getRates = async () => ({ expectedDeliveryDate: null, totalCharge: 12 });
    const res = await call("H2X1Y4");
    assert.strictEqual(res.statusCode, 502);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.estimatedDelivery, undefined);
});

test("unexpected response shape / Loomis business error handled", async () => {
    loomisService.getRates = async () => { throw new Error("Loomis getRates error: Invalid delivery postal code"); };
    assert.strictEqual((await call("K1A0B1")).statusCode, 422);
    svc._resetForTests();
    loomisService.getRates = async () => { throw new TypeError("Cannot read properties of undefined"); };
    assert.strictEqual((await call("K1A0B1")).statusCode, 502);
});

test("rapid identical requests share one Loomis call and are cached", async () => {
    let called = 0;
    loomisService.getRates = async () => { called++; await new Promise(r => setTimeout(r, 50)); return { expectedDeliveryDate: date(2026, 12, 21) }; };
    const results = await Promise.all([call("M5V2T6"), call("m5v 2t6"), call("M5V 2T6")]);
    results.forEach(r => assert.strictEqual(r.statusCode, 200));
    await call("M5V2T6");
    assert.strictEqual(called, 1);
});

test("circuit breaker fails fast after repeated outages", async () => {
    let called = 0;
    loomisService.getRates = async () => { called++; const e = new Error("x"); e.code = "ECONNREFUSED"; throw e; };
    for (const pc of ["M5V2T6", "M5V2T7", "M5V2T8"]) await call(pc);
    assert.strictEqual(called, 3);
    const res = await call("M5V2T9");
    assert.strictEqual(res.statusCode, 503);
    assert.strictEqual(called, 3, "Loomis not called while breaker is open");
});

test("withTimeout never leaves an unhandled rejection", async () => {
    let unhandled = 0;
    const h = () => unhandled++;
    process.on("unhandledRejection", h);
    const late = new Promise((_, rej) => setTimeout(() => rej(new Error("late")), 30));
    await assert.rejects(withTimeout(late, 5, "x"), /timed out/);
    await new Promise(r => setTimeout(r, 60));
    process.off("unhandledRejection", h);
    assert.strictEqual(unhandled, 0);
});

test("SOAP client gives up on a server that never answers", async () => {
    const server = http.createServer(() => { /* never respond */ });
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    const { port } = server.address();
    const saved = { HTTP_PROXY: process.env.HTTP_PROXY, HTTPS_PROXY: process.env.HTTPS_PROXY, http_proxy: process.env.http_proxy, https_proxy: process.env.https_proxy, NO_PROXY: process.env.NO_PROXY, no_proxy: process.env.no_proxy };
    process.env.NO_PROXY = process.env.no_proxy = "127.0.0.1,localhost";
    const createClient = require("../utils/soapClient");
    const t0 = Date.now();
    await assert.rejects(createClient(`http://127.0.0.1:${port}/rating?wsdl`, null, { timeoutMs: 300 }));
    assert.ok(Date.now() - t0 < 2000, "WSDL fetch bounded by timeout");
    Object.assign(process.env, Object.fromEntries(Object.entries(saved).filter(([, v]) => v !== undefined)));
    server.closeAllConnections();
    server.close();
});
