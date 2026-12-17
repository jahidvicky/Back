//new user model vai auto generated pass

const mongoose = require("mongoose");
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  profileImage: { type: String },
  photo: { type: String, default: "" },
  password: { type: String, required: true }, // will be hashed
  role: { type: String, enum: ["admin", "vendor", "company"], required: true },

  // Admin/vendor/company password-reset OTP (stored hashed, never in plain text)
  resetOtpHash: { type: String, default: null },
  resetOtpExpiresAt: { type: Date, default: null },
  resetOtpAttempts: { type: Number, default: 0 },
  resetOtpVerified: { type: Boolean, default: false },

  profile: {
    address: String,
    phone: String,
    website: String,
  }
}, { timestamps: true });

// Never send password hashes or reset codes back in API responses.
UserSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.otpCode;
    delete ret.otpExpiresAt;
    delete ret.resetOtpHash;
    delete ret.resetOtpExpiresAt;
    delete ret.resetOtpAttempts;
    delete ret.resetOtpVerified;
    return ret;
  },
});

module.exports = mongoose.model("User", UserSchema);
