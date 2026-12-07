const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const otpService = require('./otpService'); // Import OTP service
require('dotenv').config();

// REGISTER — Sekarang dengan OTP!

const registerUser = async (data) => {
    const { name, email, password, confirmPassword } = data;

    // Validasi input dasar
    if (!name || !email || !password || !confirmPassword) {
        const error = new Error("Data tidak valid: Semua field harus diisi");
        error.statusCode = 400;
        throw error;
    }

    // Validasi konfirmasi password
    if (password !== confirmPassword) {
        const error = new Error("Data tidak valid: Password tidak cocok");
        error.statusCode = 400;
        throw error;
    }

    // Cek email sudah terdaftar
    const existingUser = await userModel.findUserByEmail(email);
    if (existingUser) {
        const error = new Error("Email sudah terdaftar");
        error.statusCode = 400;
        throw error;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Simpan user baru is_verified masih false
    const newUser = await userModel.createUser(name, email, hashedPassword);

    // BARU: Kirim OTP ke email untuk verifikasi
    // Kita panggil sendOtp dari otpService dengan purpose "verify-email"
    await otpService.sendOtp(email, 'verify-email');

    return newUser;
};


// LOGIN — Sekarang dengan 2FA (OTP)!

// PERUBAHAN BESAR:
// password benar → langsung dapat JWT token
// password benar → kirim OTP → user verifikasi OTP → baru dapat JWT
const loginUser = async (data) => {
    const { email, password } = data;

    // Cari user berdasarkan email
    const user = await userModel.findUserByEmail(email);
    if (!user) {
        const error = new Error("Email atau password salah");
        error.statusCode = 400;
        throw error;
    }

    // Cek password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        const error = new Error("Email atau password salah");
        error.statusCode = 400;
        throw error;
    }

    // BARU: Cek apakah email sudah diverifikasi
    // User yang belum verifikasi email TIDAK boleh login
    if (!user.is_verified) {
        const error = new Error("Email belum diverifikasi. Silakan cek email untuk kode OTP");
        error.statusCode = 403;
        throw error;
    }

    // BARU: Kirim OTP untuk login (2FA)
    // JWT TIDAK diberikan di sini! User harus verifikasi OTP dulu.
    await otpService.sendOtp(email, 'login');

    // Kembalikan info bahwa OTP sudah dikirim (TANPA token!)
    return {
        message: "Kode OTP telah dikirim ke email Anda",
        email: user.email
    };
};

module.exports = { registerUser, loginUser };
