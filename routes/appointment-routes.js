const express = require("express");
const { requireAdmin, requireOwnerOrStaff, requireSelfOrStaff } = require("../middleware/auth-middleware");
const router = express.Router();
const appointmentController = require("../controller/appointment-controller");

router.post("/bookAppointment", appointmentController.bookAppointment);
router.put("/cancelAppointment/:id", requireAdmin, appointmentController.cancelAppointment);
router.put(
    "/rescheduleAppointment/:id",
    requireOwnerOrStaff(async (req) => {
        const Appointment = require("../model/appointment-model");
        const appt = await Appointment.findById(req.params.id).select("custId").lean();
        return appt?.custId || null;
    }),
    appointmentController.rescheduleAppointment
);
router.get("/getAllAppointments", requireAdmin, appointmentController.getAllAppointments);
router.get("/myAppointments/:custId", requireSelfOrStaff("custId"), appointmentController.getMyAppointments);

module.exports = router;