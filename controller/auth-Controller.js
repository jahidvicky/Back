const User = require("../model/user-model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer")

// Register customer
exports.register = async (req, res) => {
    const { name, email, password, role } = req.body;
    try {
        if (!["admin", "vendor", "company"].includes(role)) {
            return res.status(400).json({ message: "Invalid role" });
        }
        if (!password || String(password).length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }
        const userExists = await User.findOne({ email });
        if (userExists) return res.status(400).json({ message: "Email already registered" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({ name, email, password: hashedPassword, role });
        await user.save();
        res.status(201).json({ message: "User registered successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Login
exports.login = async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                role: user.role,
                email: user.email,
            },
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};




exports.loginNew = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });

        if (!user) return res.status(400).json({ message: "User not found" });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

        // Create JWT payload
        const payload = {
            id: user._id,
            role: user.role,
        };

        // Add role-specific data
        if (user.role === "company") {
            payload.companyId = user._id;
            payload.companyName = user.companyName;
        } else if (user.role === "vendor") {
            payload.vendorId = user._id;
            payload.vendorName = user.vendorName;
        }

        // Sign JWT
        const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1d" });

        res.json({ message: "Login successful", token, user });
    } catch (error) {
        res.status(500).json({ message: "Login error", error: error.message });
    }
};



//----------------------------------------------------------------------------------------
// PASSWORD RESET FOR DASHBOARD USERS (admin / vendor / company)
// The OTP is stored hashed on the user record, expires after 10 minutes,
// allows at most 5 wrong guesses, and must be sent again with the new password.

const crypto = require("crypto");

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp)).digest("hex");
const GENERIC_SENT = { message: "If this email is registered, an OTP has been sent." };

// Checks the OTP against the stored hash. Returns an error message or null.
const checkOtp = async (user, otp) => {
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
        return "OTP expired or not found";
    }
    if (user.resetOtpExpiresAt.getTime() < Date.now()) {
        user.resetOtpHash = null;
        user.resetOtpExpiresAt = null;
        await user.save();
        return "OTP expired or not found";
    }
    if (user.resetOtpAttempts >= OTP_MAX_ATTEMPTS) {
        return "Too many wrong attempts. Please request a new OTP.";
    }
    const a = Buffer.from(hashOtp(otp));
    const b = Buffer.from(user.resetOtpHash);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        user.resetOtpAttempts += 1;
        await user.save();
        return "Invalid OTP";
    }
    return null;
};

// SEND OTP
exports.sendOtp = async (req, res) => {
    try {
        const email = String(req.body.email || "").trim();
        if (!email) return res.status(400).json({ message: "Email is required" });

        const user = await User.findOne({ email });
        // Same answer whether or not the account exists, so emails can't be probed.
        if (!user) return res.json(GENERIC_SENT);

        const otp = crypto.randomInt(100000, 1000000).toString();
        user.resetOtpHash = hashOtp(otp);
        user.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
        user.resetOtpAttempts = 0;
        user.resetOtpVerified = false;
        await user.save();

        const transporter = require("../utils/mailer");
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: user.email,
            subject: "Password Reset OTP",
            text: `Your OTP for password reset is ${otp}. It will expire in 10 minutes. If you did not request this, please ignore this email.`,
        });

        res.json(GENERIC_SENT);
    } catch (err) {
        console.error("Send OTP error:", err);
        res.status(500).json({ message: "Failed to send OTP" });
    }
};

// VERIFY OTP (step 2 of the dashboard form; the OTP is checked again on reset)
exports.verifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const user = await User.findOne({ email: String(email || "").trim() });
        const error = await checkOtp(user, otp);
        if (error) return res.status(400).json({ message: error });

        user.resetOtpVerified = true;
        await user.save();
        res.json({ message: "OTP verified successfully" });
    } catch (err) {
        console.error("Verify OTP error:", err);
        res.status(500).json({ message: "OTP verification failed" });
    }
};

// RESET PASSWORD (requires the same valid OTP)
exports.resetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;

        if (!newPassword || String(newPassword).length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }

        const user = await User.findOne({ email: String(email || "").trim() });
        const error = await checkOtp(user, otp);
        if (error) return res.status(400).json({ message: error });

        user.password = await bcrypt.hash(String(newPassword), 10);
        user.resetOtpHash = null;
        user.resetOtpExpiresAt = null;
        user.resetOtpAttempts = 0;
        user.resetOtpVerified = false;
        await user.save();

        res.json({ message: "Password reset successfully" });
    } catch (err) {
        console.error("Reset password error:", err);
        res.status(500).json({ message: "Failed to reset password" });
    }
};
