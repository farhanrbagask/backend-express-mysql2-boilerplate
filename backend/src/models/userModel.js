const pool = require('../config/database');

const findUserByEmail = async (email) => {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0];
};

const createUser = async (name, email, hashedPassword) => {
    const [result] = await pool.execute(
        'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
        [name, email, hashedPassword]
    );
    return {
        id: result.insertId, 
        name: name, 
        email: email
    };
};

/**
 * Set is_verified = true untuk user dengan email tertentu
 * 
 * Dipanggil setelah user berhasil verifikasi OTP email (saat register).
 * Setelah ini, user baru boleh login.
 */
const verifyUser = async (email) => {
    await pool.execute(
        'UPDATE users SET is_verified = TRUE WHERE email = ?',
        [email]
    );
};

/**
 * Cari user berdasarkan ID
 * 
 * Dipakai saat verify-login: setelah OTP valid, kita perlu data user
 * untuk membuat JWT token.
 */
const findUserById = async (id) => {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0];
};

module.exports = { findUserByEmail, createUser, verifyUser, findUserById };