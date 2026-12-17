const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const router = express.Router();
const upload = require("../middleware/multer");
const { createFrameShapes, getFrameShapes, updateFrameShapes, deleteFrameShapes } = require("../controller/frame-shapes-controller");

router.post("/addFrameShapes", requireAdmin, upload.single("image"), createFrameShapes);
router.get("/getFrameShapes", getFrameShapes);
router.put("/updateFrameShapes/:id", requireAdmin, upload.single("image"), updateFrameShapes);
router.delete("/deleteFrameShapes/:id", requireAdmin, deleteFrameShapes);

module.exports = router;
