// src/controllers/otpController.js

const otpService = require('../services/otpService');

/**
 * Controller: Kirim OTP ke email
 * 
 * Endpoint: POST /api/otp/send
 * Body: { email, purpose }
 * 
 * purpose bisa:
 * - "verify-email" → untuk verifikasi email setelah register
 * - "login" → untuk 2FA saat login
 */
const sendOtp = async (req, res) => {
    try {
        const { email, purpose } = req.body;
        
        await otpService.sendOtp(email, purpose);

        res.status(200).json({
            success: true,
            message: "Kode OTP berhasil dikirim ke email"
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? "Internal server error" : error.message;
        
        if (statusCode === 500) console.error("Detail Error:", error);

        res.status(statusCode).json({ success: false, message: message });
    }
};

/**
 * Controller: Verifikasi OTP Email (setelah register)
 * 
 * Endpoint: POST /api/otp/verify-email
 * Body: { email, otp }
 */
const verifyEmail = async (req, res) => {
    try {
        const { email, otp } = req.body;
        
        const result = await otpService.verifyEmailOtp(email, otp);

        res.status(200).json({
            success: true,
            message: result.message
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? "Internal server error" : error.message;
        
        if (statusCode === 500) console.error("Detail Error:", error);

        res.status(statusCode).json({ success: false, message: message });
    }
};

/**
 * Controller: Verifikasi OTP Login (2FA)
 * 
 * Endpoint: POST /api/otp/verify-login
 * Body: { email, otp }
 * 
 * Kalau OTP valid → baru kirim JWT token ke client
 */
const verifyLogin = async (req, res) => {
    try {
        const { email, otp } = req.body;
        
        const result = await otpService.verifyLoginOtp(email, otp);

        res.status(200).json({
            success: true,
            message: "Login berhasil",
            data: result  // { user, token }
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? "Internal server error" : error.message;
        
        if (statusCode === 500) console.error("Detail Error:", error);

        res.status(statusCode).json({ success: false, message: message });
    }
};

module.exports = { sendOtp, verifyEmail, verifyLogin };
