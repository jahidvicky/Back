const router = require("express").Router();
const { requireAdmin, requireStaff, authMiddleware } = require("../middleware/auth-middleware");
const controller = require("../controller/inventory.controller");

/* =========================
   STOCK MANAGEMENT
========================= */
router.post("/add-stock", authMiddleware(["admin", "vendor"]), controller.addStock);
router.post("/move-to-processing", authMiddleware(["admin", "vendor"]), controller.moveToProcessing);
router.post("/move-to-finished", authMiddleware(["admin", "vendor"]), controller.moveToFinished);
router.post("/move-to-ordered", authMiddleware(["admin", "vendor"]), controller.moveFinishedToOrdered);

/* =========================
   INVENTORY
========================= */
router.get("/get-inventory", requireStaff, controller.getInventoryList);

/* =========================
   AVAILABLE PRODUCTS
========================= */
//  PLP (global stock)
router.get(
   "/available-products",
   controller.getAvailableProducts
);

router.get("/available-products", controller.getAvailableProducts);

/* =========================
   RESYNC
========================= */
router.get("/resync-products", requireAdmin, controller.resyncProductStock);

module.exports = router;
