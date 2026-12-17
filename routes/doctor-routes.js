const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();
const doctorController = require("../controller/doctor-controller");
const upload = require("../middleware/multer")

router.post("/addDoctor", requireAdmin, upload.single("image"), doctorController.createDoctor);
router.get("/getDoctor", doctorController.getDoctors);
router.put("/updateDoctor/:id", requireAdmin, upload.single("image"), doctorController.updateDoctor);
router.delete("/deleteDoctor/:id", requireAdmin, doctorController.deleteDoctor);
router.get("/doctor/:id/availability", doctorController.getDoctorAvailability);

// Schedule / Availability routes
router.get("/getSchedule/:id/schedule", doctorController.getSchedule);
router.put("/updateSchedule/:id/schedule", requireAdmin, doctorController.updateSchedule);
router.post("addSlot/:id/schedule/slot", requireAdmin, doctorController.addSlot);
router.put("/updateSlotStatus/:id/schedule/slot", requireAdmin, doctorController.updateSlotStatus);
router.delete("/deleteSlot/:id/schedule/slot", requireAdmin, doctorController.deleteSlot);

module.exports = router;
