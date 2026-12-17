class TimeoutError extends Error {
    constructor(label, ms) {
        super(`${label} timed out after ${ms}ms`);
        this.name = "TimeoutError";
        this.code = "ETIMEOUT_DEADLINE";
    }
}

// Hard deadline around any promise. The underlying work keeps running, but the
// caller gets an answer in bounded time. The late result or rejection is
// swallowed so it can never become an unhandled rejection.
function withTimeout(promise, ms, label = "operation") {
    let timer;
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
    });
    promise.catch(() => {});
    return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

module.exports = { withTimeout, TimeoutError };
