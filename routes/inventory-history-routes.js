const express = require("express");
const { requireStaff } = require("../middleware/auth-middleware");
const router = express.Router();
const { getInventoryHistory } = require("../controller/inventoryHistory.controller");
router.get("/inventory/history/:productId", requireStaff, getInventoryHistory);

module.exports = router;