// src/models/otpModel.js

const pool = require('../config/database');

/**
 * Simpan OTP baru ke database
 * 
 * @param {string} email - Email user
 * @param {string} otpCode - Kode OTP 6 digit
 * @param {Date} expiresAt - Waktu kadaluarsa OTP
 * 
 * Sebelum menyimpan OTP baru, kita HAPUS dulu OTP lama milik email yang sama.
 * Kenapa? Supaya user tidak bingung dengan banyak kode OTP.
 * Yang valid cuma 1: yang paling baru.
 */
const createOtp = async (email, otpCode, expiresAt) => {
    // 1. Hapus semua OTP lama untuk email ini
    await pool.execute('DELETE FROM otp_codes WHERE email = ?', [email]);

    // 2. Simpan OTP baru
    await pool.execute(
        'INSERT INTO otp_codes (email, otp_code, expires_at) VALUES (?, ?, ?)',
        [email, otpCode, expiresAt]
    );
};

/**
 * Cari OTP berdasarkan email dan kode OTP
 * 
 * Query ini sekaligus cek apakah OTP sudah expired atau belum:
 * - WHERE expires_at > NOW() → artinya "waktu expired HARUS masih di masa depan"
 * - Kalau expired, query ini tidak akan mengembalikan apa-apa (null)
 */
const findValidOtp = async (email, otpCode) => {
    const [rows] = await pool.execute(
        'SELECT * FROM otp_codes WHERE email = ? AND otp_code = ? AND expires_at > NOW()',
        [email, otpCode]
    );
    return rows[0]; // Kembalikan data OTP, atau undefined kalau tidak ditemukan
};

/**
 * Hapus semua OTP milik email tertentu
 * 
 * Dipanggil setelah OTP berhasil diverifikasi.
 * Kenapa dihapus? Karena OTP itu ONE-TIME (sekali pakai).
 * Kalau tidak dihapus, orang bisa pakai kode yang sama lagi.
 */
const deleteOtpByEmail = async (email) => {
    await pool.execute('DELETE FROM otp_codes WHERE email = ?', [email]);
};

module.exports = { createOtp, findValidOtp, deleteOtpByEmail };
