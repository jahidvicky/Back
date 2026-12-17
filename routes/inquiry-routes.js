const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const { getAllInquiry, addInquiry, sendResponse, sendResponseAndRegister, rejectInquiry } = require("../controller/inquiry-controller");
const router = express.Router();
const upload = require("../middleware/multer")

router.get("/getAllInquiry", requireAdmin, getAllInquiry);
router.post("/addInquiry", upload.single("uploadDocument"), addInquiry);
router.post("/sendResponse", requireAdmin, sendResponse);
router.post("/sendResponseAndRegister", requireAdmin, sendResponseAndRegister);
router.post("/inquiry/reject", requireAdmin, rejectInquiry);

module.exports = router;