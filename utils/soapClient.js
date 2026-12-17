const soap = require("soap");
const axios = require("axios");

// Every Loomis SOAP call (WSDL download and method calls) goes through an
// axios instance with a bounded timeout. Without this, a stalled TCP connect
// to the Loomis host (e.g. "connect ETIMEDOUT 67.226.191.102:443") keeps the
// request open for minutes and the Express route never answers.
const DEFAULT_TIMEOUT_MS = Number(process.env.LOOMIS_TIMEOUT_MS) || 15000;

const httpInstances = new Map();
function getHttpInstance(timeoutMs) {
    if (!httpInstances.has(timeoutMs)) {
        httpInstances.set(timeoutMs, axios.create({ timeout: timeoutMs }));
    }
    return httpInstances.get(timeoutMs);
}

async function createClient(wsdl, endpoint = null, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    try {
        const client = await soap.createClientAsync(wsdl, {
            request: getHttpInstance(timeoutMs),
        });
        if (endpoint) {
            client.setEndpoint(endpoint);
        }

        const wsSecurity = new soap.WSSecurity(
            process.env.LOOMIS_USERNAME,
            process.env.LOOMIS_PASSWORD
        );

        client.setSecurity(wsSecurity);

        // Never log raw SOAP requests or responses.
        return client;
    } catch (error) {
        console.error("SOAP Client Error:", error.code || "", error.message);
        throw error;
    }
}

module.exports = createClient;
module.exports.DEFAULT_TIMEOUT_MS = DEFAULT_TIMEOUT_MS;
