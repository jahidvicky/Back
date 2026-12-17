const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();

const loomisController = require("../controller/loomisController");

router.post("/rate", loomisController.getRates);
router.post("/available-services", requireAdmin, loomisController.getAvailableServices);
router.get("/rates/:orderId", requireAdmin, loomisController.getRatesForOrder);

router.post("/create/:orderId", requireAdmin, loomisController.createShipment);
router.post("/void/:orderId", requireAdmin, loomisController.voidShipment);
router.post("/return/:orderId", requireAdmin, loomisController.createReturnShipment);

router.get("/track/:tracking", loomisController.trackShipment);
router.get("/track-by-reference/:reference", requireAdmin, loomisController.trackByReference);

router.get("/label/:id", requireAdmin, loomisController.getLabel);

router.post("/pickup/:orderId", requireAdmin, loomisController.schedulePickup);
router.delete("/cancel-pickup/:orderId", requireAdmin, loomisController.cancelPickup);
router.get("/pickup-days", requireAdmin, loomisController.getPickupDay);
router.get("/e-return-search", requireAdmin, loomisController.searchEReturnByShippingDate);
router.get("/pickup-search/:confirmationId", requireAdmin, loomisController.searchPickupById);
router.get("/pickup-history", requireAdmin, loomisController.searchPickupByDate);
router.post("/delivery-estimate", loomisController.getDeliveryEstimate);

router.post("/validate-address", loomisController.validateAddress);
router.post("/end-of-day", requireAdmin, loomisController.endOfDay);
router.get("/manifest/:manifestNum", requireAdmin, loomisController.getManifestPdf);

module.exports = router;