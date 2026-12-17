const express = require("express");
require("dotenv").config();
const path = require("path");
const cors = require("cors");
const mongoose = require("mongoose");
const http = require("http");
const { initChatSocket } = require("./middleware/chatSocket");
const { initTrackingJob } = require("./corn/loomistrackingjob");
const { initEndOfDayJob } = require("./corn/loomisendofdayjob");
const { initAppointmentReminderJob } = require("./corn/appointmentReminderJob");


// ***************** Routes ****************
const faq = require("./routes/faq-Routes");
const categoryRoutes = require("./routes/category-route");
const prodcutRoutes = require("./routes/product-routes");
const review = require("./routes/review-route");
const serviceRoutes = require("./routes/service-route");
const subcategoryroute = require("./routes/subcategory-route");
const eyeCheckRoutes = require("./routes/eyeCheck-routes");
const vendorRoutes = require("./routes/vendor-route");
const customerRegistrationRoutes = require("./routes/Customer-register-routes");
const loginRoute = require("./routes/login-routes");
const adminRoute = require("./routes/auth-routes");
const wishlistRoute = require("./routes/wishlist-route");
const testimonialRoutes = require("./routes/testimonial-route");
const eyewearTipsRouter = require("./routes/eyewearTips-route");
const inquiryRoutes = require("./routes/inquiry-routes");
const userRoutes = require("./routes/user-route");
const disclaimerRoute = require("./routes/disclaimer-routes");
const eyeServicesRoute = require("./routes/our-eye-services-routes");
const companyRoutes = require("./routes/company-route");
const frameShapesRoutes = require("./routes/frame-shapes-route");
const eyeExamRoutes = require("./routes/eye-exam-route");
const adminRoutes = require("./routes/admin-routes");
const orderRoutes = require("./routes/order-routes");
const invoiceRoutes = require("./routes/invoice-routes");
const examRoutes = require("./routes/exam-routes");
const doctorRoutes = require("./routes/doctor-routes");
const clinicRoutes = require("./routes/clinic-routes");
const appointmentRoutes = require("./routes/appointment-routes");
const couponRoutes = require("./routes/coupon-code-router");
const insurancePolicy = require("./routes/insurancePolicyRoutes");
const insuranceClaim = require("./routes/insuranceClaimRoutes");
const chatRoute = require("./routes/chat-routes");
const uploadRoutes = require("./routes/uploadRoutes");
const discountRoutes = require("./routes/discount-routes");
const brandRoutes = require("./routes/brand-routes");
const supportChatRoutes = require("./routes/supportChatRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const stripeWebhookRoutes = require("./routes/stripeWebhook");
const community = require("./routes/frame-donation.routes");
const inventoryRoutes = require("./routes/inventory.routes");
const inventoryHistory = require("./routes/inventory-history-routes");
const loomisRoutes = require("./routes/loomisRoutes");
const freeEyeCheckup = require("./routes/freeEyeCheckup-routes")
const locationRoutes = require("./routes/locationRoutes")
const policyRoutes = require("./routes/policy-routes")

require("./corn/PolicyExpiryJob");

const app = express();

// The API runs behind a reverse proxy; trust it so rate limits see the real client IP.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));
const server = http.createServer(app);

// Init Socket.IO
initChatSocket(server);

// -------------------- CORS SETUP --------------------
const allowedOrigins = [
  // "http://localhost:5173",
  // "http://localhost:5176",
  "https://ataloptical.org",
  "https://www.ataloptical.org",
  "https://dashboard.ataloptical.org"
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// -------------------- SECURITY HEADERS --------------------
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  next();
});

// -------------------- STATIC FILES --------------------
app.use(
  "/uploads",
  express.static(path.join(__dirname, "/uploads"), {
    index: false,
    dotfiles: "deny",
    setHeaders: (res) => {
      // Stop uploaded files (prescriptions, IDs) being indexed or sniffed as HTML
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    },
  })
);
app.use(express.static("public"));

// -------------------- STRIPE WEBHOOK (MUST BE FIRST) --------------------
app.use(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookRoutes
);

// -------------------- BODY PARSERS --------------------
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(require("./middleware/sanitize"));

// -------------------- BASIC ROUTE --------------------
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Server is up and running....",
  });
});

// -------------------- API ROUTES --------------------
app.use("/api", faq);
app.use("/api", categoryRoutes);
app.use("/api", prodcutRoutes);
app.use("/api", serviceRoutes);
app.use("/api", subcategoryroute);
app.use("/api", review);
app.use("/api", eyeCheckRoutes);
app.use("/api", vendorRoutes);
app.use("/api", customerRegistrationRoutes);
app.use("/api", loginRoute);
app.use("/api", adminRoute);
app.use("/api", wishlistRoute);
app.use("/api", testimonialRoutes);
app.use("/api", eyewearTipsRouter);
app.use("/api", inquiryRoutes);
app.use("/api", userRoutes);
app.use("/api", disclaimerRoute);
app.use("/api", eyeServicesRoute);
app.use("/api", companyRoutes);
app.use("/api", frameShapesRoutes);
app.use("/api", eyeExamRoutes);
app.use("/api", adminRoutes);
app.use("/api", orderRoutes);
app.use("/api", invoiceRoutes);
app.use("/api", examRoutes);
app.use("/api", doctorRoutes);
app.use("/api", clinicRoutes);
app.use("/api", appointmentRoutes);
app.use("/api", couponRoutes);
app.use("/api", insurancePolicy);
app.use("/api", insuranceClaim);
app.use("/api", chatRoute);
app.use("/api", uploadRoutes);
app.use("/api", discountRoutes);
app.use("/api", brandRoutes);
app.use("/api", supportChatRoutes);
app.use("/api", paymentRoutes);
app.use("/api", community);
app.use("/api/inventory", inventoryRoutes);
app.use("/api", inventoryHistory);
app.use("/api/shipping", loomisRoutes);
app.use("/api", freeEyeCheckup);
app.use("/api/location", locationRoutes);
app.use("/api", policyRoutes);

// -------------------- DATABASE CONNECTION --------------------
const PORT = process.env.PORT || 4000;

mongoose
  .connect(process.env.MONGODB_URL)
  .then(() => {
    console.log("Connected to MongoDB Database");

    initTrackingJob();
    initEndOfDayJob();
    initAppointmentReminderJob();

    server.listen(PORT, () => {
      console.log(`Server started on Port: ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });
