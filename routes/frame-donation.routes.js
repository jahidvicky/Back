const express = require("express");
const { requireAdmin, requireSelfOrStaff } = require("../middleware/auth-middleware");
const router = express.Router();
const upload = require("../middleware/multer");
const controller = require("../controller/frame-donation.controller");

router.post(
    "/donate-frame",
    upload.array("frameImages", 5),
    controller.createDonation
);

router.get("/community", requireAdmin, controller.getAllDonations);

// router.get("/community/:id", controller.getDonationById);

router.post(
    "/community/:id/arrange-pickup", requireAdmin,
    controller.arrangePickup
);

router.get(
    "/community/:id/pickup-status", requireAdmin,
    controller.checkPickupStatus
);

router.get(
    "/donate-frame/pickup/:token",
    controller.getCustomerPickupStatus
);

router.get(
    "/community/my-donations/:userId", requireSelfOrStaff("userId"),
    controller.getMyDonations
);

router.get(
    "/postal-code/:postalCode",
    controller.lookupPostalCode
);

module.exports = router;
