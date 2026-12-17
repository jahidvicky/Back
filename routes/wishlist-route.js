// routes/wishlistRoutes.js
const express = require("express");
const { requireOwnerOrStaff, requireSelfOrStaff } = require("../middleware/auth-middleware");
const router = express.Router();
const wishlistController = require("../controller/wishlist-controller");

router.post("/addWishlist", requireOwnerOrStaff((req) => req.body?.userId), wishlistController.addToWishlist);
router.get("/getWishlist/:userId", requireSelfOrStaff("userId"), wishlistController.getWishlist);
router.delete("/removeWishlist", requireOwnerOrStaff((req) => req.body?.userId), wishlistController.removeFromWishlist);

module.exports = router;