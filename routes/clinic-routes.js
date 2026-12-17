const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();
const clinicController = require("../controller/clinic-controller");

router.post("/createClinic", requireAdmin, clinicController.createClinic);
router.get("/getClinics", clinicController.getClinics);
router.put("/updateClinic/:id", requireAdmin, clinicController.updateClinic);
router.delete("/deleteClinic/:id", requireAdmin, clinicController.deleteClinic);
router.post("/assignDoctorToClinic", requireAdmin, clinicController.assignDoctorToClinic);

module.exports = router;