const express = require("express");
const { requireAdmin } = require("../middleware/auth-middleware");
const rateLimit = require("express-rate-limit");
const router = express.Router();

// Slow down password guessing and OTP brute force
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: "Too many login attempts. Please try again in 15 minutes." } });
const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: { message: "Too many OTP requests. Please wait 15 minutes." } });
const otpCheckLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, message: { message: "Too many attempts. Please wait 15 minutes." } });
const { register, login, loginNew, sendOtp, verifyOtp, resetPassword, } = require("../controller/auth-Controller");

router.post("/register", requireAdmin, register);
router.post("/login", loginLimiter, login);

//new login route vai auto generated pass
router.post("/loginNew", loginLimiter, loginNew);

router.post("/auth/send-otp", otpLimiter, sendOtp);
router.post("/auth/verify-otp", otpCheckLimiter, verifyOtp);
router.post("/auth/reset-password", otpCheckLimiter, resetPassword);

module.exports = router;
