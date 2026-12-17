const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();
const examController = require("../controller/exam-controller");

router.post("/createExam", requireAdmin, examController.createExam);
router.get("/getExam", examController.getExams);
router.put("/updateExam/:id", requireAdmin, examController.updateExam);
router.delete("/deleteExam/:id", requireAdmin, examController.deleteExam);

module.exports = router;
