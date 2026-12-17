const jwt = require("jsonwebtoken");
const User = require("../model/user-model");   // Import User model

/**
 * protect
 * ----------
 * 1. Verifies JWT from  `Authorization: Bearer <token>` header.
 * 2. Loads full user (minus password) into `req.user`.
 */
const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized: No token provided" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(401).json({ message: "Unauthorized: User not found" });
        }

        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ message: "Unauthorized: Invalid token" });
    }
};

/**
 * ----------------------------
 * Permits only the specified roles.
 */
const allowRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res
                .status(403)
                .json({ message: "Access denied: Role not allowed" });
        }
        next();
    };
};

/**
 *
 * ------------------------------
 * Same idea but array syntax.
 */
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res
                .status(403)
                .json({ message: "Access denied. Insufficient role." });
        }
        next();
    };
};

const authMiddleware =
    (roles = []) =>
        (req, res, next) => {
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith("Bearer ")) {
                return res
                    .status(401)
                    .json({ message: "Unauthorized: No token provided" });
            }

            const token = authHeader.split(" ")[1];

            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                req.user = decoded; // { id, role, companyId, companyName, etc. }

                // Check role access
                if (roles.length && !roles.includes(decoded.role)) {
                    return res.status(403).json({ message: "Forbidden: Access denied" });
                }

                next();
            } catch (err) {
                return res.status(401).json({ message: "Invalid or expired token" });
            }
        };

module.exports = {
    protect,
    allowRoles,
    requireRole,
    authMiddleware,
};

/* ------------------------------------------------------------------
 * Shared guards used by the route files.
 *  - requireAdmin  : dashboard admin only
 *  - requireStaff  : any dashboard user (admin, vendor, insurance company)
 *  - requireSelfOrStaff(param) : a logged-in customer acting on their own
 *    record (token id === req.params[param]) or any dashboard user.
 * ------------------------------------------------------------------ */
const STAFF_ROLES = ["admin", "vendor", "company"];
const requireAdmin = authMiddleware(["admin"]);
const requireStaff = authMiddleware(STAFF_ROLES);

const requireSelfOrStaff = (param = "id") => (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized: No token provided" });
    }
    try {
        const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
        req.user = decoded;
        if (STAFF_ROLES.includes(decoded.role)) return next();
        if (decoded.id && String(decoded.id) === String(req.params[param])) return next();
        return res.status(403).json({ message: "Forbidden: Access denied" });
    } catch (err) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
};

module.exports.requireAdmin = requireAdmin;
module.exports.requireStaff = requireStaff;
module.exports.requireSelfOrStaff = requireSelfOrStaff;
module.exports.STAFF_ROLES = STAFF_ROLES;

/* ------------------------------------------------------------------
 * requireOwnerOrStaff(getOwnerId)
 * Any dashboard user passes. A customer passes only if getOwnerId(req)
 * resolves to their own id (e.g. the userId on the order they act on).
 * getOwnerId may be async and may return null when the record is missing.
 * ------------------------------------------------------------------ */
const requireOwnerOrStaff = (getOwnerId) => async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Please log in to continue" });
    }
    let decoded;
    try {
        decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
    } catch (err) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
    req.user = decoded;
    if (STAFF_ROLES.includes(decoded.role)) return next();
    try {
        const ownerId = await getOwnerId(req);
        if (!ownerId) return res.status(404).json({ message: "Not found" });
        if (String(ownerId) !== String(decoded.id)) {
            return res.status(403).json({ message: "Forbidden: Access denied" });
        }
        return next();
    } catch (err) {
        return res.status(400).json({ message: "Invalid request" });
    }
};

/* Owner lookups shared by several route files */
const orderOwner = (field = "orderId", from = "params") => async (req) => {
    const Order = require("../model/order-model");
    const id = req[from]?.[field];
    if (!id) return null;
    const order = await Order.findById(id).select("userId").lean();
    return order?.userId || null;
};

module.exports.requireOwnerOrStaff = requireOwnerOrStaff;
module.exports.orderOwner = orderOwner;
