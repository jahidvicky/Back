const express = require("express");
const router = express.Router();
const vendorController = require("../controller/vendor-controller");
const upload = require("../middleware/multer");
const { authMiddleware, requireAdmin, requireStaff } = require("../middleware/auth-middleware");

// Get vendors
router.get("/allvendor", requireStaff, vendorController.getVendors);

// Get single vendor
router.get("/getVendorById/:id", requireStaff, vendorController.getVendorById);

// Update vendor profile (authenticated user)
router.put(
  "/vendorProfile",
  authMiddleware(),
  upload.fields([
    { name: "profileImage", maxCount: 1 },
    { name: "certifications", maxCount: 5 },
    { name: "certificates", maxCount: 5 },
  ]),
  vendorController.updateProfile
);

//Delete vendor by ID
router.delete("/deleteVendor/:id", requireAdmin, vendorController.deleteVendor);

module.exports = router;
