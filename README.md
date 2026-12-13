# RENDAL Vessel Ops — PT Indonesia Kendaraan Terminal Tbk (IPCC)

Sistem manajemen operasi kapal RoRo / PCC terpadu untuk Terminal Kendaraan Tanjung Priok (TPT II), mencakup:
- **Dashboard Eksekutif & Grafik Realisasi** (sinkronisasi KPI bulanan, USH, ET/BT, dan standar KSOP)
- **Sheet Kapal Dinamis** (per kapal realisasi bulanan + impor & ekspor Excel `.xlsx`)
- **Track & Trace Near-Miss HSSE** (pengelompokan bulanan Jan–Des, tampilan Horizontal & Vertical timeline, pelacakan kendala & tindak lanjut 5 tahap)
- **Studio Presentasi PPT** (6 tema eksekutif, kustomisasi dual logo Danantara & Pelindo, multi-slide Information, dan ekspor `.pptx`)
- **Manajemen Pengguna & Hak Akses** (`Admin`, `Operator`, `Viewer`)

---

## Cara Deploy ke Railway (dengan Database SQLite Permanen)

Aplikasi ini sudah dilengkapi `Dockerfile`, `railway.json`, endpoint `/api/health`, dan dukungan otomatis `RAILWAY_VOLUME_MOUNT_PATH` untuk penyimpanan database SQLite permanen.

1. Buka [Railway](https://railway.com) → klik **New Project** → **Deploy from GitHub repo** → pilih repository ini.
2. **Pasang Persistent Volume (WAJIB agar data tidak hilang saat redeploy):**
   - Klik service aplikasi Anda di Railway → buka tab **Volumes** (atau klik kanan canvas → **Add Volume**).
   - Isi **Mount Path**: `/data`
   - Railway akan otomatis menyuntikkan variabel `RAILWAY_VOLUME_MOUNT_PATH=/data`, dan database `vessel_ops.db` otomatis disimpan permanen di `/data/vessel_ops.db`.
3. **Atur Environment Variables** di tab **Variables**:
   - `SESSION_SECRET` = string acak panjang (minimal 32 karakter) untuk keamanan cookie & token login.
4. **Generate Domain Publik:**
   - Buka tab **Settings** → **Networking** → klik **Generate Domain** untuk mendapatkan URL HTTPS publik.

## Cara Update Aplikasi ke Depan

- **Update Data Operasional** (kapal, realisasi, Near-Miss, master, user): langsung dilakukan melalui web yang sudah online tanpa perlu redeploy.
- **Update Fitur / Kode:** cukup `git push` ke branch `main` di GitHub — Railway akan otomatis membangun ulang dan men-deploy versi terbaru tanpa kehilangan data di Volume `/data`.

---

## Akun Demo Bawaan

| Role | Username | Password |
| :--- | :--- | :--- |
| Admin | `admin` | `admin123` |
| Operator | `operator` | `operator123` |
| Viewer | `viewer` | `viewer123` |

> Segera ubah password akun bawaan melalui menu **Manajemen Pengguna** setelah aplikasi online.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.
