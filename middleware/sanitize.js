/**
 * Strips MongoDB operators from request bodies so a value like
 * { "email": { "$ne": null } } can never reach a query.
 * Keys starting with "$" are removed.
 */
function clean(value, depth = 0) {
    if (depth > 20 || value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
    for (const key of Object.keys(value)) {
        if (key.startsWith("$")) {
            delete value[key];
        } else {
            value[key] = clean(value[key], depth + 1);
        }
    }
    return value;
}

module.exports = function sanitizeBody(req, res, next) {
    if (req.body && typeof req.body === "object") clean(req.body);
    next();
};
