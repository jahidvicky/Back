const mongoose = require("mongoose");

const CustomerSchema = new mongoose.Schema(
    {
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, required: true, trim: true },
        dateOfBirth: { type: Date, required: true },
        mobilePhone: { type: String, required: true, unique: true },
        profileImage: { type: String },
        email: { type: String, required: true, unique: true, lowercase: true },
        password: { type: String, required: true },

        address: {
            street: { type: String, required: true },
            city: { type: String, required: true },
            province: { type: String, required: false },
            postalCode: { type: String, required: true },
            country: { type: String, required: false },
        },

        otpCode: { type: String, default: null },
        otpExpiresAt: { type: Date, default: null },

        prescriptionFile: { type: String, required: false },
    },
    { timestamps: true }
);

// Never send password hashes or reset codes back in API responses.
CustomerSchema.set("toJSON", {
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

module.exports = mongoose.model("Customer", CustomerSchema);