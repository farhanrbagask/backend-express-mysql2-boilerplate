const authService = require('../services/userService');

const register = async (req, res) => {
    try {
        const newUser = await authService.registerUser(req.body);

        // ✨ BERUBAH: Response sekarang juga memberitahu bahwa OTP sudah dikirim
        res.status(201).json({ 
            success: true, 
            message: "Registrasi berhasil! Kode OTP telah dikirim ke email Anda untuk verifikasi", 
            data: newUser 
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? "Internal server error" : error.message;
        
        if (statusCode === 500) console.error("Detail Error:", error);

        res.status(statusCode).json({ success: false, message: message });
    }
};

const login = async (req, res) => {
    try {
        const loginData = await authService.loginUser(req.body);

        // ✨ BERUBAH: Response sekarang bukan token, tapi info bahwa OTP sudah dikirim
        // Token baru diberikan setelah user verifikasi OTP di /api/otp/verify-login
        res.status(200).json({
            success: true,
            message: loginData.message,  // "Kode OTP telah dikirim ke email Anda"
            data: { email: loginData.email }
        });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? "Internal server error" : error.message;
        
        if (statusCode === 500) console.error("Detail Error:", error);

        res.status(statusCode).json({ success: false, message: message });
    }
};

module.exports = { register, login };
