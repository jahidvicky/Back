const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();
const appointmentController = require("../controller/appointment-controller");

router.post("/bookAppointment", appointmentController.bookAppointment);
router.put("/cancelAppointment/:id", requireAdmin, appointmentController.cancelAppointment);
router.put("/rescheduleAppointment/:id", appointmentController.rescheduleAppointment);
router.get("/getAllAppointments", requireAdmin, appointmentController.getAllAppointments);
router.get("/myAppointments/:custId", appointmentController.getMyAppointments);

module.exports = router;