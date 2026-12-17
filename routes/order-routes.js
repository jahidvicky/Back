const express = require("express");
const router = express.Router();
const orderController = require("../controller/order-controller");
const { protect, allowRoles, authMiddleware, requireAdmin, requireStaff, requireSelfOrStaff, requireOwnerOrStaff, orderOwner } = require("../middleware/auth-middleware");
const uploadExchangeImages = require("../middleware/exchangeUpload")
const multer = require("multer"); // assuming multer is already configured
const upload = multer({ dest: "uploads/" });

router.post("/order", orderController.createOrder);


router.post("/order/return/:orderId", requireOwnerOrStaff(orderOwner()), upload.array("returnImages", 5), orderController.requestReturn);
router.get("/order/return-requests", requireAdmin, orderController.getReturnRequests);        // admin
router.post("/order/return/approve/:orderId", requireAdmin, orderController.approveReturn);   // admin
router.post("/order/return/reject/:orderId", requireAdmin, orderController.rejectReturn);     // admin

router.get(
  "/vendor-orders/:id",
  protect,
  allowRoles("vendor"),
  orderController.getVendorOrderById
);

router.get("/order/:id", orderController.getOrderById);

router.get(
  "/order/track/:trackingNumber",
  orderController.trackOrderByTrackingNumber
);

router.put(
  "/order/updateOrderStatus/:orderId/status", requireAdmin,
  orderController.updateOrderStatus
);

router.put("/cancleOrder/:orderId", requireOwnerOrStaff(orderOwner()), orderController.cancleOrder);

router.get(
  "/order/getOrderTracking/:orderId/tracking",
  orderController.getOrderTracking
);

router.get("/allOrder", requireStaff, orderController.getAllOrders);

router.get("/all-orders-report", requireAdmin, orderController.getAllOrdersForReport);

router.get(
  "/vendor-orders",
  protect,
  allowRoles("vendor"),
  orderController.getAllVendorOrders
);

router.get("/order/history/:userId", requireSelfOrStaff("userId"), orderController.getOrderHistory);

router.put("/renewPolicy/:orderId", requireOwnerOrStaff(orderOwner()), orderController.renewPolicy);

router.put("/payPolicy/:orderId", requireOwnerOrStaff(orderOwner()), orderController.payPolicy);

// ===============================
//  EXCHANGE ROUTES (NO AUTH)
// ===============================

// Customer requests exchange

router.get(
  "/admin/exchange-requests", requireAdmin,
  orderController.getExchangeRequests
);

router.post(
  "/order/exchange/:orderId",
  requireOwnerOrStaff(orderOwner()),
  uploadExchangeImages.array("exchangeImages", 5),
  orderController.requestExchange
);

// Admin approves exchange
router.put(
  "/order/exchange/approve/:orderId/:productId", requireAdmin,
  orderController.approveExchange
);

// Admin rejects exchange
router.put(
  "/order/exchange/reject/:orderId/:productId", requireAdmin,
  orderController.rejectExchange
);

// Admin marks exchange completed
router.put(
  "/order/exchange/complete/:orderId/:productId", requireAdmin,
  orderController.completeExchange
);

module.exports = router;
