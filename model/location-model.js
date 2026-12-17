const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        address: { type: String, required: true, trim: true },
        mapQuery: { type: String, required: true, trim: true },
        image: { type: String, required: true },
        // Shown on the Locations page and in the site footer
        phone: { type: String, trim: true, default: "" },
        hours: { type: String, trim: true, default: "10:00 AM – 6:00 PM" },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Location", locationSchema);