const express = require("express");
const { requireStaff, authMiddleware } = require("../middleware/auth-middleware");
const router = express.Router();
const controller = require("../controller/insurancePolicyController");



router.post("/addPolicies", authMiddleware(["admin","company"]), controller.addPolicy);
router.get("/getPolicies", controller.getPolicies);
router.get("/getAllPolicies", requireStaff, controller.getAllPolicies);
router.get("/companyPolicies/:companyId", controller.getPoliciesByCompanyId);
router.put("/updatePolicy/:id", authMiddleware(["admin","company"]), controller.updatePolicy);
router.delete("/deletePolicy/:id", authMiddleware(["admin","company"]), controller.deletePolicy);

module.exports = router;
