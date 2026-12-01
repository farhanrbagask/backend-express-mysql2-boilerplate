const express = require('express');
const { sendOtp, verifyEmail, verifyLogin } = require('../controllers/otpController');
const { authLimiter } = require('../middlewares/rateLimiter');
const validate = require('../middlewares/validate');
const { sendOtpSchema, verifyOtpSchema } = require('../validations/otpValidation');

const router = express.Router();

/**
 * Daftar Route OTP:
 * 
 * POST /api/otp/send          → Kirim OTP ke email (untuk verify-email atau login)
 * POST /api/otp/verify-email   → Verifikasi email setelah register
 * POST /api/otp/verify-login   → Verifikasi OTP login (2FA), dapat JWT token
 * 
 * Semua route dilindungi oleh:
 * 1. authLimiter → Mencegah spam (maks 5 request per 15 menit)
 * 2. validate()  → Memastikan input valid sebelum masuk controller
 */
router.post('/send', authLimiter, validate(sendOtpSchema), sendOtp);
router.post('/verify-email', authLimiter, validate(verifyOtpSchema), verifyEmail);
router.post('/verify-login', authLimiter, validate(verifyOtpSchema), verifyLogin);

module.exports = router;
