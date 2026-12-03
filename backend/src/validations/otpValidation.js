// src/validations/otpValidation.js

const { z } = require('zod');

/**
 * Validasi untuk request kirim OTP
 * 
 * Body harus berisi:
 * - email: format email valid
 * - purpose: harus salah satu dari "verify-email" atau "login"
 *   (z.enum memastikan hanya 2 nilai ini yang diterima)
 */
const sendOtpSchema = z.object({
    body: z.object({
        email: z.string().email("Format email tidak valid"),
        purpose: z.enum(['verify-email', 'login'], {
            errorMap: () => ({ message: "Purpose harus 'verify-email' atau 'login'" })
        })
    })
});

/**
 * Validasi untuk request verifikasi OTP
 * 
 * Body harus berisi:
 * - email: format email valid
 * - otp: string tepat 6 karakter (kode OTP)
 */
const verifyOtpSchema = z.object({
    body: z.object({
        email: z.string().email("Format email tidak valid"),
        otp: z.string().length(6, "Kode OTP harus 6 digit")
    })
});

module.exports = { sendOtpSchema, verifyOtpSchema };
