const router = require("express").Router();
const { requireStaff } = require("../middleware/auth-middleware");
const ctrl = require("../controller/supportChatController");

router.post("/support/start", ctrl.startSupportChat);
router.get("/support/:chatId", requireStaff, ctrl.getChatMessages);
router.get("/support", requireStaff, ctrl.getAllChats);
router.patch("/support/:chatId/close", ctrl.closeChat);
router.patch("/support/:chatId/rating", ctrl.submitRating);
router.patch("/support/:chatId/assign", requireStaff, ctrl.assignChat);

module.exports = router;
