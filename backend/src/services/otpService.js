// src/services/otpService.js

const generateOtp = require('../utils/generateOtp');
const sendEmail = require('../utils/sendEmail');
const otpModel = require('../models/otpModel');
const userModel = require('../models/userModel');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// ============================================================
// FUNGSI 1: Kirim OTP ke email
// Dipakai untuk: register (verifikasi email) & login (2FA)
// ============================================================
const sendOtp = async (email, purpose = 'verify-email') => {

    // 1. Cek apakah email terdaftar di database
    const user = await userModel.findUserByEmail(email);
    if (!user) {
        const error = new Error("Email tidak terdaftar");
        error.statusCode = 404;
        throw error;
    }

    // 2. Kalau tujuan login, pastikan email sudah diverifikasi dulu
    if (purpose === 'login' && !user.is_verified) {
        const error = new Error("Email belum diverifikasi. Silakan verifikasi email terlebih dahulu");
        error.statusCode = 403; // 403 = Forbidden (tidak diizinkan)
        throw error;
    }

    // 3. Kalau tujuan verify-email, cek apakah sudah diverifikasi
    if (purpose === 'verify-email' && user.is_verified) {
        const error = new Error("Email sudah diverifikasi sebelumnya");
        error.statusCode = 400;
        throw error;
    }

    // 4. Generate kode OTP 6 digit
    const otpCode = generateOtp();

    // 5. Hitung waktu expired: 5 menit dari sekarang
    //    Date.now() = waktu sekarang dalam milidetik
    //    + (5 * 60 * 1000) = tambah 5 menit (dalam milidetik)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 6. Simpan OTP ke database
    await otpModel.createOtp(email, otpCode, expiresAt);

    // 7. Tentukan judul & isi email berdasarkan tujuan
    const subject = purpose === 'login' 
        ? 'Kode OTP Login Anda' 
        : 'Verifikasi Email Anda';

    // 8. Buat isi email dalam HTML (biar cantik!)
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 400px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #333; text-align: center;">
                ${purpose === 'login' ? '🔐 Kode OTP Login' : '📧 Verifikasi Email'}
            </h2>
            <p style="color: #666;">Hai, berikut adalah kode OTP kamu:</p>
            <div style="background: #f4f4f4; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #333;">
                    ${otpCode}
                </span>
            </div>
            <p style="color: #999; font-size: 14px;">
                ⏰ Kode ini berlaku selama <strong>5 menit</strong>.<br>
                Jangan berikan kode ini kepada siapapun.
            </p>
        </div>
    `;

    // 9. Kirim email!
    await sendEmail(email, subject, html);
};

// ============================================================
// FUNGSI 2: Verifikasi OTP Email (setelah register)
// ============================================================
const verifyEmailOtp = async (email, otpCode) => {

    // 1. Cari OTP yang valid (cocok + belum expired)
    const validOtp = await otpModel.findValidOtp(email, otpCode);
    if (!validOtp) {
        const error = new Error("Kode OTP tidak valid atau sudah kadaluarsa");
        error.statusCode = 400;
        throw error;
    }

    // 2. Update status user: is_verified = true
    await userModel.verifyUser(email);

    // 3. Hapus OTP dari database (sudah terpakai, tidak boleh dipakai lagi)
    await otpModel.deleteOtpByEmail(email);

    return { message: "Email berhasil diverifikasi!" };
};

// ============================================================
// FUNGSI 3: Verifikasi OTP Login (2FA)
// ============================================================
const verifyLoginOtp = async (email, otpCode) => {

    // 1. Cari OTP yang valid
    const validOtp = await otpModel.findValidOtp(email, otpCode);
    if (!validOtp) {
        const error = new Error("Kode OTP tidak valid atau sudah kadaluarsa");
        error.statusCode = 400;
        throw error;
    }

    // 2. Ambil data user untuk membuat JWT
    const user = await userModel.findUserByEmail(email);

    // 3. Hapus OTP (sudah terpakai)
    await otpModel.deleteOtpByEmail(email);

    // 4. BARU SEKARANG generate JWT token!
    //    Ini yang membedakan dengan login biasa:
    //    Token baru diberikan SETELAH OTP valid (bukan langsung setelah password benar)
    const token = jwt.sign(
        { id: user.id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
    );

    return {
        user: { id: user.id, name: user.name, email: user.email },
        token: token
    };
};

module.exports = { sendOtp, verifyEmailOtp, verifyLoginOtp };
