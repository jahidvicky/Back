const express = require("express");
const {
  loginCustomer,
  sendResetOTP,
  verifyAndResetPassword,
} = require("../controller/login-controller");

const router = express.Router();

const rateLimit = require("express-rate-limit");

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: "Too many OTP requests. Please wait 15 minutes.",
});

//  Customer login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: "Too many login attempts. Please try again in 15 minutes." },
});

const otpCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { message: "Too many attempts. Please wait 15 minutes." },
});

router.post("/customer-login", loginLimiter, loginCustomer);

//  Send OTP to email for password reset
router.post("/customer-forgot-password", otpLimiter, sendResetOTP);

// Verify OTP and reset password
router.post("/customer-verify-otp", otpCheckLimiter, verifyAndResetPassword);

module.exports = router;
