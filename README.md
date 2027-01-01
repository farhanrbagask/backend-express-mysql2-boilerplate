# Backend Express MySQL2 Boilerplate

Boilerplate backend **Node.js + Express 5 + MySQL2** dengan fitur autentikasi lengkap: **register, verifikasi email via OTP, login dengan 2FA (OTP), dan JWT**. Project ini dibuat sebagai media pembelajaran, sehingga README ini menjelaskan **logika dan alur setiap file** secara rinci, bukan hanya cara menjalankannya.

> Materi belajar bertahap (modul 01–15, glosarium, skema SQL, panduan pengujian API) ada di folder [docs/](docs/README.md).

---

## Daftar Isi

1. [Teknologi](#1-teknologi)
2. [Struktur Folder](#2-struktur-folder)
3. [Arsitektur & Peta Dependensi](#3-arsitektur--peta-dependensi)
4. [Skema Database](#4-skema-database)
5. [Daftar Endpoint](#5-daftar-endpoint)
6. [Alur Lengkap per Fitur (End-to-End)](#6-alur-lengkap-per-fitur-end-to-end)
7. [Penjelasan Logika Setiap File](#7-penjelasan-logika-setiap-file)
8. [Pola Penanganan Error](#8-pola-penanganan-error)
9. [Ringkasan Kompleksitas](#9-ringkasan-kompleksitas)
10. [Catatan, Bug yang Diketahui & Saran Pengembangan](#10-catatan-bug-yang-diketahui--saran-pengembangan)
11. [Cara Menjalankan Project](#11-cara-menjalankan-project)

---

## 1. Teknologi

| Library | Versi | Fungsi di project ini |
|---|---|---|
| [Express.js](https://expressjs.com/) | `^5.2.1` | Framework HTTP: routing, middleware, request/response. |
| [MySQL2](https://www.npmjs.com/package/mysql2) | `^3.24.4` | Driver MySQL versi *promise* dengan *connection pool* dan *prepared statement*. |
| [Zod](https://zod.dev/) | `^4.6.5` | Validasi skema input (`body`) sebelum masuk ke controller. |
| [bcryptjs](https://www.npmjs.com/package/bcryptjs) | `^3.0.3` | Hash password (cost factor 10) dan membandingkan password saat login. |
| [jsonwebtoken](https://www.npmjs.com/package/jsonwebtoken) | `^9.0.3` | Membuat token JWT (berlaku 24 jam) setelah OTP login valid, dan memverifikasinya di middleware. |
| [Nodemailer](https://nodemailer.com/) | `^10.6.1` | Mengirim email berisi kode OTP lewat SMTP Gmail. |
| [Helmet](https://helmetjs.github.io/) | `^8.3.0` | Menambahkan HTTP security headers secara global. |
| [express-rate-limit](https://www.npmjs.com/package/express-rate-limit) | `^8.7.0` | Membatasi jumlah request per IP pada endpoint auth & OTP. |
| [dotenv](https://www.npmjs.com/package/dotenv) | `^17.4.2` | Memuat variabel dari `backend/.env` ke `process.env`. |
| [Nodemon](https://nodemon.io/) | `^3.1.14` | *(dev)* Restart server otomatis saat file berubah. |
| `crypto` (bawaan Node) | — | Membuat angka OTP acak yang aman secara kriptografis. |

---

## 2. Struktur Folder

```
backend-express-mysql2-boilerplate/
├── backend/
│   ├── src/
│   │   ├── server.js                  # Entry point: inisialisasi Express, middleware global, mount route
│   │   ├── config/
│   │   │   └── database.js            # Connection pool MySQL
│   │   ├── routes/
│   │   │   ├── authRoutes.js          # /api/auth/register, /api/auth/login
│   │   │   └── otpRoutes.js           # /api/otp/send, /verify-email, /verify-login
│   │   ├── middlewares/
│   │   │   ├── rateLimiter.js         # Pembatas request per IP
│   │   │   ├── validate.js            # Middleware generik untuk menjalankan skema Zod
│   │   │   └── authMiddleware.js      # Verifikasi JWT (untuk route terproteksi)
│   │   ├── validations/
│   │   │   ├── authValidation.js      # Skema Zod register & login
│   │   │   └── otpValidation.js       # Skema Zod kirim & verifikasi OTP
│   │   ├── controllers/
│   │   │   ├── authController.js      # Handler HTTP register & login
│   │   │   └── otpController.js       # Handler HTTP kirim & verifikasi OTP
│   │   ├── services/
│   │   │   ├── userService.js         # Logika bisnis register & login
│   │   │   └── otpService.js          # Logika bisnis OTP & penerbitan JWT
│   │   ├── models/
│   │   │   ├── userModel.js           # Query SQL tabel users
│   │   │   └── otpModel.js            # Query SQL tabel otp_codes
│   │   ├── repositories/
│   │   │   └── userRepository.js      # (Belum dipakai, lihat bagian 10)
│   │   └── utils/
│   │       ├── generateOtp.js         # Generator kode OTP 6 digit
│   │       └── sendEmail.js           # Pengirim email via Nodemailer
│   ├── .env                           # Wajib dibuat sendiri (tidak di-commit)
│   └── package.json                   # Dependensi & script npm backend
├── docs/                              # Modul pembelajaran + lampiran (database.sql, dll)
└── package.json                       # Metadata root (tidak dipakai untuk menjalankan server)
```

---

## 3. Arsitektur & Peta Dependensi

Project memakai **Layered Architecture**. Setiap lapisan hanya boleh memanggil lapisan di bawahnya:

```
 HTTP Request
     │
     ▼
 server.js ── helmet() ── express.json()
     │
     ▼
 routes/*Routes.js
     │   ├── middlewares/rateLimiter.js   (cek kuota IP)
     │   └── middlewares/validate.js      (jalankan skema dari validations/*)
     ▼
 controllers/*Controller.js   → ambil req.body, panggil service, kirim JSON
     │
     ▼
 services/*Service.js         → aturan bisnis, hash, OTP, JWT, email
     │        └── utils/generateOtp.js, utils/sendEmail.js
     ▼
 models/*Model.js             → query SQL (prepared statement)
     │
     ▼
 config/database.js (pool) ──► MySQL
```

**Siapa memanggil siapa** (panah = `require`):

```
server.js ─► routes/authRoutes.js ─► controllers/authController.js ─► services/userService.js ─┬─► models/userModel.js ─► config/database.js
         │                                                                                      └─► services/otpService.js
         └► routes/otpRoutes.js  ─► controllers/otpController.js  ─► services/otpService.js ─┬─► models/otpModel.js  ─► config/database.js
                                                                                             ├─► models/userModel.js
                                                                                             ├─► utils/generateOtp.js
                                                                                             ├─► utils/sendEmail.js ─► nodemailer (Gmail SMTP)
                                                                                             └─► jsonwebtoken
```

> Penjelasan per function dan isi objek di setiap lapisan (`req`, `rows`, `error`, token JWT) ada di [docs/lampiran/alur-request-per-lapisan.md](docs/lampiran/alur-request-per-lapisan.md).

Perhatikan: `userService` **memanggil** `otpService` (register & login otomatis mengirim OTP), sedangkan `otpService` tidak pernah memanggil `userService`, sehingga tidak ada *circular dependency*.

---

## 4. Skema Database

File lengkap: [docs/lampiran/database.sql](docs/lampiran/database.sql) (database `db_auth_boilerplate`).

**Tabel `users`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT, PK, AUTO_INCREMENT | ID user |
| `name` | VARCHAR(100) | Nama |
| `email` | VARCHAR(255), UNIQUE | Email login |
| `password` | VARCHAR(255) | Hash bcrypt (±60 karakter) |
| `is_verified` | BOOLEAN, default FALSE | Menjadi TRUE setelah OTP email terverifikasi |
| `created_at` | TIMESTAMP | Waktu dibuat |

**Tabel `otp_codes`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | INT, PK | ID OTP |
| `email` | VARCHAR(255), INDEX | Pemilik OTP (bukan foreign key) |
| `otp_code` | VARCHAR(6) | Kode OTP disimpan sebagai string |
| `expires_at` | DATETIME | 5 menit setelah dibuat |
| `created_at` | TIMESTAMP | Waktu dibuat |

Aturan: **satu email hanya punya satu OTP aktif**. Setiap kali OTP baru dibuat, OTP lama untuk email itu dihapus lebih dulu.

**Siklus hidup status user:**

```
[belum ada] ──register──► [is_verified = FALSE] ──verify-email (OTP benar)──► [is_verified = TRUE] ──login + verify-login──► dapat JWT
```

---

## 5. Daftar Endpoint

Semua endpoint menerima & mengembalikan JSON. Format response selalu `{ success, message, data? }`.

| Method | URL | Middleware | Body | Sukses |
|---|---|---|---|---|
| GET | `/` | — | — | `200` `{ success, message: "API Berjalan Aman!" }` |
| POST | `/api/auth/register` | authLimiter, validate(registerSchema) | `name, email, password, confirmPassword` | `201` data user `{ id, name, email }` + OTP dikirim ke email |
| POST | `/api/auth/login` | authLimiter, validate(loginSchema) | `email, password` | `200` `{ email }` + OTP login dikirim (**belum ada token**) |
| POST | `/api/otp/send` | authLimiter, validate(sendOtpSchema) | `email, purpose` (`verify-email` / `login`) | `200` OTP dikirim ulang |
| POST | `/api/otp/verify-email` | authLimiter, validate(verifyOtpSchema) | `email, otp` | `200` email terverifikasi |
| POST | `/api/otp/verify-login` | authLimiter, validate(verifyOtpSchema) | `email, otp` | `200` `{ user, token }` (JWT 24 jam) |

Contoh request lengkap ada di [docs/lampiran/pengujian-api.md](docs/lampiran/pengujian-api.md).

---

## 6. Alur Lengkap per Fitur (End-to-End)

### 6.1 Register → OTP verifikasi email

```
Client                    authRoutes          authController      userService                 otpService               DB / Email
  │ POST /api/auth/register  │                     │                   │                          │                        │
  │─────────────────────────►│ authLimiter (≤5/15m)                    │                          │                        │
  │                          │ validate(registerSchema) ─ gagal ─► 400 │                          │                        │
  │                          │────────────────────►│ register()        │                          │                        │
  │                          │                     │──────────────────►│ registerUser(body)       │                        │
  │                          │                     │                   │ 1. cek field & password  │                        │
  │                          │                     │                   │ 2. findUserByEmail ──────────────────────────────►│ SELECT users
  │                          │                     │                   │    ada? → 400 "Email sudah terdaftar"             │
  │                          │                     │                   │ 3. bcrypt.hash(pw, 10)   │                        │
  │                          │                     │                   │ 4. createUser ───────────────────────────────────►│ INSERT users (is_verified=0)
  │                          │                     │                   │ 5. sendOtp(email,'verify-email') ►│               │
  │                          │                     │                   │                          │ findUserByEmail ──────►│ SELECT users
  │                          │                     │                   │                          │ generateOtp()          │
  │                          │                     │                   │                          │ createOtp ────────────►│ DELETE + INSERT otp_codes
  │                          │                     │                   │                          │ sendEmail ────────────►│ Gmail SMTP
  │◄──────────── 201 { success, message, data: {id,name,email} } ──────│                          │                        │
```

Total kerja server: **5 query DB** (SELECT, INSERT, SELECT, DELETE, INSERT), **1 hash bcrypt**, **1 pengiriman email**.

### 6.2 Verifikasi email

```
POST /api/otp/verify-email { email, otp }
  → authLimiter → validate(verifyOtpSchema: email valid, otp tepat 6 karakter)
  → otpController.verifyEmail
  → otpService.verifyEmailOtp
       1. otpModel.findValidOtp(email, otp)   SELECT ... WHERE email=? AND otp_code=? AND expires_at > NOW()
          tidak ada → 400 "Kode OTP tidak valid atau sudah kadaluarsa"
       2. userModel.verifyUser(email)         UPDATE users SET is_verified = TRUE
       3. otpModel.deleteOtpByEmail(email)    DELETE otp_codes (OTP sekali pakai)
  → 200 "Email berhasil diverifikasi!"
```

### 6.3 Login 2 tahap (password → OTP → JWT)

```
TAHAP 1 — POST /api/auth/login { email, password }
  → authLimiter → validate(loginSchema)
  → authController.login → userService.loginUser
       1. findUserByEmail           tidak ada        → 400 "Email atau password salah"
       2. bcrypt.compare            salah            → 400 "Email atau password salah"  (pesan sama, sengaja)
       3. cek is_verified           FALSE            → 403 "Email belum diverifikasi..."
       4. otpService.sendOtp(email, 'login')  → OTP baru dibuat & dikirim
  → 200 { message: "Kode OTP telah dikirim ke email Anda", data: { email } }   ← TANPA token

TAHAP 2 — POST /api/otp/verify-login { email, otp }
  → authLimiter → validate(verifyOtpSchema)
  → otpController.verifyLogin → otpService.verifyLoginOtp
       1. findValidOtp              tidak valid/expired → 400
       2. findUserByEmail           ambil id, name, email
       3. deleteOtpByEmail          OTP hangus
       4. jwt.sign({ id, email }, JWT_SECRET, { expiresIn: '24h' })
  → 200 { data: { user: {id,name,email}, token } }
```

### 6.4 Kirim ulang OTP

```
POST /api/otp/send { email, purpose }
  → validate: purpose hanya 'verify-email' | 'login'
  → otpService.sendOtp
       email tidak terdaftar                       → 404
       purpose='login'        & belum verified     → 403
       purpose='verify-email' & sudah verified     → 400
       selain itu: generate OTP → simpan (hapus lama) → kirim email
  → 200 "Kode OTP berhasil dikirim ke email"
```

### 6.5 Mengakses route terproteksi (siap pakai)

```
GET /api/<route-terproteksi>   Header: Authorization: Bearer <token>
  → authMiddleware: tidak ada token → 401; token invalid/expired → 401
  → req.user = { id, email, iat, exp } → next()
```

> `authMiddleware` sudah tersedia tetapi **belum dipasang di route mana pun**. Contoh pemakaian ada di bagian 10.

---

## 7. Penjelasan Logika Setiap File

Format tiap file: **Peran → Dependensi → Alur logika → Cabang/kondisi → Kompleksitas**.

---

### 7.1 [backend/src/server.js](backend/src/server.js) — Entry point

**Peran:** membuat aplikasi Express, memasang middleware global, mendaftarkan route, lalu menyalakan server.

**Dependensi:** `express`, `helmet`, `dotenv`, `routes/authRoutes`, `routes/otpRoutes`.

**Alur logika (urutan eksekusi saat `node src/server.js`):**
1. `require('dotenv').config()` memuat `.env` ke `process.env`.
2. `require('./routes/...')` → secara berantai memuat controller, service, model, dan `config/database.js` (pool MySQL dibuat di sini, tetapi koneksi baru dibuka saat query pertama).
3. `app.set('trust proxy', 1)` → Express mempercayai **satu** reverse proxy (mis. Nginx/Heroku), sehingga `req.ip` diambil dari header `X-Forwarded-For`. Ini penting agar rate limiter menghitung IP asli client, bukan IP proxy.
4. `app.use(helmet())` → setiap response mendapat security headers (CSP, X-Frame-Options, dll).
5. `app.use(express.json())` → body JSON di-parse ke `req.body`.
6. Mount route: `/api/auth` → `authRoutes`, `/api/otp` → `otpRoutes`.
7. `GET /` → health check sederhana.
8. `app.listen(PORT || 3000)`.

**Urutan middleware itu penting:** helmet → json parser → router. Jika `express.json()` dipasang setelah router, `req.body` akan `undefined` di validator.

**Kompleksitas:** O(1) per request untuk lapisan ini. Tidak ada error handler global (lihat bagian 10).

---

### 7.2 [backend/src/config/database.js](backend/src/config/database.js) — Connection pool

**Peran:** satu-satunya tempat konfigurasi koneksi MySQL; mengekspor objek `pool` yang dipakai semua model.

**Logika:**
- `mysql.createPool({...})` dari `mysql2/promise` → semua method mengembalikan Promise sehingga bisa `await`.
- `connectionLimit: 10` → maksimal 10 koneksi aktif sekaligus.
- `waitForConnections: true` + `queueLimit: 0` → jika 10 koneksi sedang dipakai, request berikutnya **mengantre tanpa batas** (bukan langsung error).
- Karena Node menyimpan hasil `require` di cache, pool ini **singleton**: dibuat sekali, dipakai bersama oleh `userModel` dan `otpModel`.

**Kenapa pool, bukan satu koneksi?** Request paralel bisa menjalankan query bersamaan; satu koneksi tunggal akan membuat query mengantre satu per satu.

**Kompleksitas:** pembuatan pool O(1); setiap `pool.execute` meminjam koneksi dari pool lalu mengembalikannya otomatis.

---

### 7.3 [backend/src/routes/authRoutes.js](backend/src/routes/authRoutes.js) — Route autentikasi

**Peran:** memetakan URL ke rantai middleware + controller.

```js
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login',    authLimiter, validate(loginSchema),    login);
```

**Alur rantai (kiri ke kanan):** setiap fungsi memanggil `next()` untuk lanjut, atau mengirim response untuk menghentikan rantai.

```
authLimiter ──(kuota habis)──► 429 STOP
     │ next()
validate(schema) ──(input salah)──► 400 STOP
     │ next()
controller ──► 201/200 atau error 4xx/5xx
```

Rate limit dipasang **sebelum** validasi supaya request sampah pun tetap dihitung kuotanya.

---

### 7.4 [backend/src/routes/otpRoutes.js](backend/src/routes/otpRoutes.js) — Route OTP

Struktur sama dengan `authRoutes`:

| Route | Skema | Controller |
|---|---|---|
| `POST /send` | `sendOtpSchema` | `sendOtp` |
| `POST /verify-email` | `verifyOtpSchema` | `verifyEmail` |
| `POST /verify-login` | `verifyOtpSchema` | `verifyLogin` |

`verify-email` dan `verify-login` memakai skema yang sama (`email` + `otp`); perbedaannya ada di service.

> Batas "maks 5 request" pada komentar file ini sesuai dengan konfigurasi di `rateLimiter.js`.

---

### 7.5 [backend/src/middlewares/rateLimiter.js](backend/src/middlewares/rateLimiter.js) — Pembatas request

**Logika:**
- `windowMs: 15 menit`, `max: 5` → setiap IP mendapat 5 request per jendela 15 menit.
- Penyimpanan hitungan memakai **MemoryStore** bawaan (di RAM proses Node).
- Saat kuota habis, response `429` dengan body `{ success: false, message: "Terlalu banyak percobaan..." }`.
- `standardHeaders: true` → mengirim header `RateLimit-*` (sisa kuota, waktu reset).

**Hal penting yang sering terlewat:** **satu instance `authLimiter` yang sama** dipasang di kelima route. Artinya kuota **dipakai bersama**: register + login + send + verify-email + verify-login dari satu IP totalnya hanya 5 per 15 menit. Satu siklus penuh (register → verify-email → login → verify-login) sudah memakai 4 kuota.

**Kompleksitas:** O(1) per request (lookup map berdasarkan IP). Hitungan hilang saat server restart dan tidak dibagi antar instance jika server di-scale.

---

### 7.6 [backend/src/middlewares/validate.js](backend/src/middlewares/validate.js) — Validator generik

**Peran:** *higher-order function*: menerima skema Zod lalu mengembalikan middleware Express.

```js
const validate = (schema) => (req, res, next) => { ... }
```

**Alur:**
1. `schema.safeParse({ body, query, params })` → membungkus tiga sumber input agar satu skema bisa memvalidasi semuanya. `safeParse` tidak melempar error, melainkan mengembalikan `{ success, data | error }`.
2. Gagal → ambil **hanya pesan error pertama** (`issues[0].message`) → `400`.
3. Berhasil → `req.body = result.data.body`. Efeknya: **field yang tidak didefinisikan di skema dibuang** (Zod `object` default mode *strip*), jadi controller hanya menerima data bersih.
4. `next()`.

**Kompleksitas:** O(n) terhadap jumlah field yang divalidasi (sangat kecil di sini).

---

### 7.7 [backend/src/middlewares/authMiddleware.js](backend/src/middlewares/authMiddleware.js) — Verifikasi JWT

**Alur:**
1. Ambil header `Authorization`, format yang diharapkan `Bearer <token>`.
2. `authHeader.split(' ')[1]` → ambil token. Tidak ada header/token → `401 "Unauthorized"`.
3. `jwt.verify(token, JWT_SECRET, callback)` → cek tanda tangan **dan** masa berlaku (`exp`).
   - Gagal (signature salah, expired, format rusak) → `401 "Unauthorized: Token tidak valid"`.
   - Berhasil → payload `{ id, email, iat, exp }` disimpan ke `req.user`, lalu `next()`.

Status saat ini: **diekspor tetapi belum dipakai** di route mana pun.

**Kompleksitas:** O(1), sekali verifikasi HMAC-SHA256 tanpa query database (stateless).

---

### 7.8 [backend/src/validations/authValidation.js](backend/src/validations/authValidation.js) — Skema register & login

**`registerSchema`** (membungkus `body`):

| Field | Aturan | Pesan error |
|---|---|---|
| `name` | string, min 1 | Nama tidak boleh kosong |
| `email` | format email | Format email tidak valid |
| `password` | string, min 6 | Password minimal 6 karakter |
| `confirmPassword` | string | — |
| *(refine)* | `password === confirmPassword` | Data tidak valid: Password tidak cocok |

`.refine()` dijalankan **setelah** semua field dasar lolos; ini validasi lintas-field.

**`loginSchema`**: `email` format email, `password` min 1 karakter. Login sengaja tidak mewajibkan min 6 agar tidak membocorkan aturan password.

---

### 7.9 [backend/src/validations/otpValidation.js](backend/src/validations/otpValidation.js) — Skema OTP

- **`sendOtpSchema`**: `email` valid + `purpose` berupa `z.enum(['verify-email', 'login'])`. Nilai lain langsung ditolak `400` sebelum menyentuh database.
- **`verifyOtpSchema`**: `email` valid + `otp` string **tepat 6 karakter** (`.length(6)`). Catatan: hanya panjang yang dicek, belum dipastikan semuanya digit (mis. `"abc123"` lolos validasi, lalu gagal di DB karena tidak cocok).

---

### 7.10 [backend/src/controllers/authController.js](backend/src/controllers/authController.js) — Handler register & login

**Peran:** jembatan HTTP ↔ service. Tidak ada logika bisnis di sini.

**`register(req, res)`**
1. `await userService.registerUser(req.body)`.
2. Sukses → `201` + data user baru + pesan bahwa OTP sudah dikirim.

**`login(req, res)`**
1. `await userService.loginUser(req.body)`.
2. Sukses → `200` + `{ email }`. **Token tidak dikirim di tahap ini.**

**Pola `catch` (sama di semua controller):**
```js
const statusCode = error.statusCode || 500;
const message = statusCode === 500 ? "Internal server error" : error.message;
if (statusCode === 500) console.error("Detail Error:", error);
```
- Error yang **sengaja** dilempar service (punya `statusCode`) → pesannya diteruskan ke client.
- Error **tak terduga** (DB mati, SMTP gagal, bug) → client hanya melihat "Internal server error", detail asli dicetak di terminal. Ini mencegah bocornya info internal (nama tabel, stack trace).

> Variabel import dinamai `authService`, tetapi isinya `services/userService.js`.

---

### 7.11 [backend/src/controllers/otpController.js](backend/src/controllers/otpController.js) — Handler OTP

| Fungsi | Memanggil | Response sukses |
|---|---|---|
| `sendOtp` | `otpService.sendOtp(email, purpose)` | `200` "Kode OTP berhasil dikirim ke email" |
| `verifyEmail` | `otpService.verifyEmailOtp(email, otp)` | `200` + `result.message` |
| `verifyLogin` | `otpService.verifyLoginOtp(email, otp)` | `200` "Login berhasil" + `{ user, token }` |

Pola error handling identik dengan `authController`.

---

### 7.12 [backend/src/services/userService.js](backend/src/services/userService.js) — Logika register & login

#### `registerUser(data)`

```
input: { name, email, password, confirmPassword }
│
├─ field ada yang kosong?          → throw 400 "Semua field harus diisi"
├─ password ≠ confirmPassword?     → throw 400 "Password tidak cocok"
├─ userModel.findUserByEmail       → sudah ada? throw 400 "Email sudah terdaftar"
├─ bcrypt.hash(password, 10)       → ±2^10 putaran, sengaja lambat (~50–100 ms)
├─ userModel.createUser            → INSERT, is_verified = FALSE (default DB)
├─ otpService.sendOtp(email, 'verify-email')
└─ return { id, name, email }      ← password tidak pernah dikembalikan
```

Dua pengecekan pertama sebenarnya **duplikat** dari Zod; berfungsi sebagai *defense in depth* jika service dipanggil dari tempat lain tanpa middleware.

#### `loginUser(data)`

```
input: { email, password }
│
├─ findUserByEmail tidak ada       → throw 400 "Email atau password salah"
├─ bcrypt.compare salah            → throw 400 "Email atau password salah"
├─ is_verified = FALSE             → throw 403 "Email belum diverifikasi..."
├─ otpService.sendOtp(email, 'login')
└─ return { message, email }       ← TANPA token
```

**Kenapa pesan "Email atau password salah" disamakan?** Agar penyerang tidak bisa menebak email mana yang terdaftar (*user enumeration*).

**Urutan cek penting:** `is_verified` dicek **setelah** password benar, sehingga status verifikasi hanya terlihat oleh orang yang tahu password.

**Kompleksitas:** register = 1 SELECT + 1 INSERT + 1 bcrypt hash + `sendOtp`; login = 1 SELECT + 1 bcrypt compare + `sendOtp`. Bagian paling lambat adalah **bcrypt** (CPU) dan **SMTP** (jaringan, bisa 1–3 detik).

---

### 7.13 [backend/src/services/otpService.js](backend/src/services/otpService.js) — Inti logika OTP & JWT

File dengan logika paling kompleks. Berisi 3 fungsi.

#### `sendOtp(email, purpose = 'verify-email')`

Tabel keputusan berdasarkan status user dan `purpose`:

| User ada? | `is_verified` | `purpose` | Hasil |
|---|---|---|---|
| tidak | — | apa saja | `404` Email tidak terdaftar |
| ya | FALSE | `login` | `403` Email belum diverifikasi |
| ya | TRUE | `verify-email` | `400` Email sudah diverifikasi |
| ya | FALSE | `verify-email` | ✅ kirim OTP |
| ya | TRUE | `login` | ✅ kirim OTP |

Jika lolos:
1. `generateOtp()` → string 6 digit.
2. `expiresAt = Date.now() + 5 menit`.
3. `otpModel.createOtp(email, otp, expiresAt)` → hapus OTP lama, simpan yang baru.
4. Pilih `subject` & judul HTML berdasarkan `purpose`.
5. Susun template HTML (inline CSS karena banyak klien email tidak mendukung `<style>`).
6. `sendEmail(email, subject, html)`.

**Urutan simpan-lalu-kirim:** OTP disimpan **sebelum** email dikirim. Jika email gagal, OTP tetap ada di DB tetapi user tidak menerimanya; user cukup memanggil `/api/otp/send` lagi (OTP lama akan ditimpa).

#### `verifyEmailOtp(email, otpCode)`
1. `findValidOtp` → cocokkan email + kode + belum expired (**pengecekan expired dilakukan di SQL** dengan `expires_at > NOW()`).
2. Tidak ada → `400`.
3. `userModel.verifyUser(email)` → `is_verified = TRUE`.
4. `deleteOtpByEmail` → OTP sekali pakai.

#### `verifyLoginOtp(email, otpCode)`
1. `findValidOtp` → tidak valid → `400`.
2. `findUserByEmail` → ambil data user.
3. `deleteOtpByEmail`.
4. `jwt.sign({ id, email }, JWT_SECRET, { expiresIn: '24h' })`.
5. Return `{ user: { id, name, email }, token }`.

**Inilah inti 2FA:** token hanya terbit setelah dua faktor terpenuhi, yaitu *sesuatu yang diketahui* (password, di tahap login) dan *sesuatu yang dimiliki* (akses ke inbox email, di tahap ini).

**Kompleksitas:**
- `sendOtp`: 1 SELECT + 1 DELETE + 1 INSERT + 1 SMTP.
- `verifyEmailOtp`: 1 SELECT + 1 UPDATE + 1 DELETE.
- `verifyLoginOtp`: 2 SELECT + 1 DELETE + 1 HMAC sign.

Semua lookup memakai index (`otp_codes.email` di-index, `users.email` UNIQUE), sehingga waktunya ~O(log n) terhadap jumlah baris.

---

### 7.14 [backend/src/models/userModel.js](backend/src/models/userModel.js) — Query tabel `users`

| Fungsi | SQL | Return |
|---|---|---|
| `findUserByEmail(email)` | `SELECT * FROM users WHERE email = ?` | baris pertama atau `undefined` |
| `createUser(name, email, hash)` | `INSERT INTO users (name, email, password) VALUES (?, ?, ?)` | `{ id: insertId, name, email }` |
| `verifyUser(email)` | `UPDATE users SET is_verified = TRUE WHERE email = ?` | — |
| `findUserById(id)` | `SELECT * FROM users WHERE id = ?` | baris pertama atau `undefined` (belum dipakai) |

**Keamanan:** semua query memakai **placeholder `?`** lewat `pool.execute` (prepared statement), sehingga input user tidak pernah digabung langsung ke string SQL. Ini mencegah **SQL injection**.

`pool.execute` mengembalikan `[rows, fields]`; destructuring `const [rows] = ...` mengambil elemen pertama saja.

---

### 7.15 [backend/src/models/otpModel.js](backend/src/models/otpModel.js) — Query tabel `otp_codes`

| Fungsi | SQL | Catatan |
|---|---|---|
| `createOtp(email, code, expiresAt)` | `DELETE ... WHERE email = ?` lalu `INSERT ...` | Menjamin 1 OTP aktif per email. Dua statement terpisah, **bukan transaksi**. |
| `findValidOtp(email, code)` | `SELECT * ... WHERE email = ? AND otp_code = ? AND expires_at > NOW()` | Validasi kecocokan + kadaluarsa dalam satu query. |
| `deleteOtpByEmail(email)` | `DELETE ... WHERE email = ?` | Dipanggil setelah OTP terpakai. |

`expires_at` dibuat oleh **jam Node** (`new Date(...)`), sedangkan dibandingkan dengan **jam MySQL** (`NOW()`). Pastikan zona waktu server Node dan MySQL sama, jika tidak OTP bisa langsung dianggap expired atau berlaku lebih lama.

---

### 7.16 [backend/src/repositories/userRepository.js](backend/src/repositories/userRepository.js) — Belum aktif

File ini adalah sisa rancangan *Repository pattern* dan **tidak di-`require` oleh file mana pun**. Jika dipakai sekarang akan langsung error karena:
1. `require('../config/db')` → file yang ada bernama `config/database.js`.
2. `new userModel(rows[0])` → `userModel` mengekspor objek berisi fungsi, bukan class.
3. `result.insertID` → seharusnya `result.insertId` (huruf `d` kecil).

Saat ini peran "layer akses database" dijalankan oleh folder `models/`.

---

### 7.17 [backend/src/utils/generateOtp.js](backend/src/utils/generateOtp.js) — Generator OTP

```js
crypto.randomInt(100000, 999999).toString();
```

- Memakai **CSPRNG** (`crypto.randomInt`), bukan `Math.random()` yang bisa diprediksi.
- Rentang `[100000, 999999)`: batas atas **eksklusif**, sehingga ada 899.999 kemungkinan dan selalu 6 digit tanpa angka 0 di depan. (Contoh `"048291"` di komentar file tidak akan pernah muncul.)
- Peluang menebak benar dalam satu percobaan ≈ 1 / 900.000. Dikombinasikan dengan rate limit 5/15 menit dan masa berlaku 5 menit, brute force tidak praktis.

**Kompleksitas:** O(1).

---

### 7.18 [backend/src/utils/sendEmail.js](backend/src/utils/sendEmail.js) — Pengirim email

**Logika:**
1. Saat file pertama kali di-`require`, **transporter** dibuat sekali (singleton) dengan `service: 'gmail'` dan kredensial `EMAIL_USER` / `EMAIL_PASS`.
2. `sendEmail(to, subject, html)` menyusun `mailOptions` (pengirim `"Boilerplate App" <EMAIL_USER>`) lalu `await transporter.sendMail(...)`.
3. Jika gagal (kredensial salah, jaringan mati), error dilempar ke atas sampai controller menjadi `500`.

`EMAIL_PASS` harus berupa **App Password** Gmail (16 karakter, memerlukan 2-Step Verification aktif), bukan password akun biasa.

**Kompleksitas:** O(1) di sisi kode, tetapi ini operasi **I/O jaringan paling lambat** di seluruh alur.

---

### 7.19 File konfigurasi

| File | Isi & fungsi |
|---|---|
| [backend/package.json](backend/package.json) | Dependensi yang **benar-benar dipakai** + script `start` (`node src/server.js`) dan `dev` (`nodemon src/server.js`). |
| [package.json](package.json) (root) | Metadata repository. Isi `dependencies`-nya (pg, redis, cors, dll) **tidak dipakai** oleh backend dan formatnya tidak standar (`name`/`version` ada di dalam `dependencies`). Jalankan `npm install` di folder `backend/`, bukan di root. |
| [backend/.gitignore](backend/.gitignore) | Mengabaikan `node_modules/`, log, dan semua varian `.env`. |

---

## 8. Pola Penanganan Error

Seluruh project memakai satu konvensi sederhana:

```
Service:     const error = new Error("pesan untuk client");
             error.statusCode = 400 | 403 | 404;
             throw error;

Controller:  catch (error) → statusCode ada?  ya  → kirim pesan asli
                                              tidak → 500 "Internal server error" + console.error
```

| Kode | Arti | Sumber |
|---|---|---|
| 400 | Input salah / OTP salah / email sudah terdaftar / login gagal | `validate.js`, services |
| 401 | Token tidak ada / tidak valid | `authMiddleware.js` |
| 403 | Email belum diverifikasi | `userService.loginUser`, `otpService.sendOtp` |
| 404 | Email tidak terdaftar (saat kirim OTP) | `otpService.sendOtp` |
| 429 | Kuota rate limit habis | `rateLimiter.js` |
| 500 | Error tak terduga (DB, SMTP, bug) | semua controller |

---

## 9. Ringkasan Kompleksitas

| Endpoint | Query DB | Operasi CPU berat | I/O eksternal | Bottleneck |
|---|---|---|---|---|
| `POST /api/auth/register` | 5 (SELECT, INSERT, SELECT, DELETE, INSERT) | bcrypt hash (cost 10) | 1 email | SMTP |
| `POST /api/auth/login` | 4 (SELECT, SELECT, DELETE, INSERT) | bcrypt compare | 1 email | SMTP |
| `POST /api/otp/send` | 3 (SELECT, DELETE, INSERT) | — | 1 email | SMTP |
| `POST /api/otp/verify-email` | 3 (SELECT, UPDATE, DELETE) | — | — | DB |
| `POST /api/otp/verify-login` | 3 (SELECT, SELECT, DELETE) | JWT sign | — | DB |
| route + `authMiddleware` | 0 | JWT verify | — | — |

Semua query mengakses kolom ber-index (`users.email` UNIQUE, `users.id` PK, `otp_codes.email` INDEX), jadi tetap cepat walau data bertambah. Tabel `otp_codes` tidak membesar karena OTP lama selalu dihapus.

---

## 10. Catatan, Bug yang Diketahui & Saran Pengembangan

Bagian ini sengaja dibuat sebagai bahan latihan. Setiap poin bisa menjadi tugas perbaikan.

**Keamanan**
1. **OTP tidak terikat `purpose`.** Tabel `otp_codes` tidak menyimpan tujuan OTP, dan `verifyLoginOtp` tidak mengecek `is_verified`. Akibatnya OTP dari email verifikasi (setelah register) bisa dipakai di `/api/otp/verify-login` untuk mendapat JWT **tanpa pernah memverifikasi email**. Perbaikan: tambah kolom `purpose` di `otp_codes`, cocokkan di `findValidOtp`, dan cek `user.is_verified` di `verifyLoginOtp`.
2. **Endpoint `/api/otp/send` membocorkan status email** (404 tidak terdaftar / 403 belum verifikasi / 400 sudah verifikasi), berbeda dengan login yang sengaja menyamarkan. Pertimbangkan pesan seragam.
3. Validasi OTP hanya `.length(6)`; tambahkan `.regex(/^\d{6}$/)`.

**Keandalan**
4. **Register tidak atomik.** Jika pengiriman email gagal, user sudah tersimpan tetapi client menerima `500`. Mencoba register ulang akan ditolak "Email sudah terdaftar"; solusinya memanggil `/api/otp/send` dengan `purpose: verify-email`.
5. `createOtp` menjalankan DELETE + INSERT tanpa transaksi; dua request bersamaan bisa menghasilkan dua OTP aktif.
6. Tidak ada middleware error global (`app.use((err, req, res, next) => ...)`) dan handler 404 untuk route tidak dikenal; JSON rusak akan dibalas HTML default Express.
7. Pastikan zona waktu Node dan MySQL sama (lihat 7.15).

**Kerapian kode**
8. `repositories/userRepository.js` rusak & tidak dipakai (lihat 7.16): perbaiki atau hapus.
9. Satu `authLimiter` dipakai di 5 route sehingga kuotanya dibagi bersama; buat limiter terpisah per kelompok route jika perlu.
10. `require('dotenv').config()` dipanggil di banyak file; cukup sekali di `server.js` (paling atas).
11. `package.json` root berisi dependensi yang tidak relevan.

**Contoh memakai `authMiddleware`** (mis. endpoint profil):

```js
// routes/userRoutes.js
const express = require('express');
const authenticateToken = require('../middlewares/authMiddleware');
const router = express.Router();

router.get('/me', authenticateToken, (req, res) => {
    res.json({ success: true, data: req.user }); // { id, email, iat, exp }
});

module.exports = router;

// server.js
app.use('/api/users', require('./routes/userRoutes'));
```

---

## 11. Cara Menjalankan Project

### Prasyarat
- **Node.js** 18+
- **MySQL** 8 (atau MariaDB)
- Akun **Gmail** dengan 2-Step Verification aktif + **App Password**

### Langkah

**1. Clone & install**
```bash
git clone https://github.com/farhanrbagask/backend-express-mysql2-boilerplate.git
cd backend-express-mysql2-boilerplate/backend
npm install
```

**2. Buat database**
```bash
mysql -u root -p < ../docs/lampiran/database.sql
```
atau import file tersebut lewat phpMyAdmin.

**3. Buat file `backend/.env`**
```env
# Server
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=3306          # sesuaikan jika MySQL berjalan di port lain (mis. 3307)
DB_USER=root
DB_PASSWORD=password_mysql_kamu
DB_NAME=db_auth_boilerplate

# JWT
JWT_SECRET=ganti_dengan_string_panjang_dan_acak

# Email (Gmail + App Password)
EMAIL_USER=alamat_gmail_kamu@gmail.com
EMAIL_PASS=app_password_16_karakter
```

**4. Jalankan**
```bash
npm run dev     # development (nodemon)
npm start       # production
```

Output yang diharapkan:
```
Server berjalan di http://localhost:3000
```

**5. Uji alur lengkap** (urutan): `register` → cek email → `verify-email` → `login` → cek email → `verify-login` → simpan `token`. Panduan detail: [docs/lampiran/pengujian-api.md](docs/lampiran/pengujian-api.md).

---

## Tips Belajar

- **Telusuri satu fitur secara vertikal:** `routes/authRoutes.js` → `controllers/authController.js` → `services/userService.js` → `services/otpService.js` → `models/*.js`.
- Tambahkan `console.log` di setiap lapisan untuk melihat urutan eksekusi secara nyata.
- Kerjakan poin-poin di [bagian 10](#10-catatan-bug-yang-diketahui--saran-pengembangan) sebagai latihan.
- Dokumentasi resmi: [Express](https://expressjs.com/en/api.html) · [MySQL2](https://sidorares.github.io/node-mysql2/docs) · [Zod](https://zod.dev/) · [JWT](https://jwt.io/introduction/) · [Nodemailer](https://nodemailer.com/)

---

## Lisensi

Didistribusikan untuk keperluan pembelajaran. Bebas digunakan dan dimodifikasi.
