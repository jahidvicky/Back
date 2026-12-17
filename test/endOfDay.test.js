const test = require("node:test");
const assert = require("node:assert");
const soap = require("soap");

const realCreate = soap.createClientAsync;
function stubLoomis(result) {
    soap.createClientAsync = async () => ({
        setEndpoint() {}, setSecurity() {},
        endOfDayAsync: async () => [result],
    });
}
test.after(() => { soap.createClientAsync = realCreate; });

test("'At least one shipment required' is treated as a no-shipment day", async () => {
    stubLoomis({ return: { error: "At least one shipment required", manifest_num: null } });
    const loomisService = require("../services/loomisService");
    const r = await loomisService.endOfDay();
    assert.strictEqual(r.success, true);
    assert.strictEqual(r.manifestNum, null);
});

test("other Loomis end-of-day errors still fail", async () => {
    stubLoomis({ return: { error: "Invalid shipper number" } });
    const loomisService = require("../services/loomisService");
    await assert.rejects(loomisService.endOfDay(), /endOfDay failed/);
});
