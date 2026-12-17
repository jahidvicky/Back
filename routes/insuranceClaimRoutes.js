const express = require("express");
const router = express.Router();
const { getAllClaims, updateClaimStatus, createClaim, getClaimByCustOrder, getClaimById } = require("../controller/insuranceClaimController");
const { authMiddleware, requireOwnerOrStaff, orderOwner } = require("../middleware/auth-middleware");
const upload = require("../middleware/multer");


// Insurance company admin routes
router.get("/claims", authMiddleware(["admin", "company"]), getAllClaims);
router.get("/getClaimByOrder", requireOwnerOrStaff(orderOwner("orderId", "query")), getClaimByCustOrder);
router.get("/claims/:claimId", authMiddleware(["admin", "company"]), getClaimById);
router.post(
    "/submitClaim",
    upload.fields([{ name: "photos", maxCount: 5 }]),
    requireOwnerOrStaff(orderOwner("orderId", "body")),
    createClaim
);
router.put("/claims/:claimId", authMiddleware(["admin", "company"]), updateClaimStatus);


module.exports = router;
