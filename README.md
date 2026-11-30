# AutoPayroll & Rekap Absensi Nasional

Aplikasi web rekap absensi massal (ribuan baris Excel/CSV) dan perhitungan payroll lintas kota besar di seluruh Indonesia, di-hosting melalui **GitHub Pages** dengan dukungan penyimpanan cloud **Google Sheets + Google Apps Script**.

## Aturan Perhitungan Terpasang
1. **PKWT & PKWTT:**
   - Upah harian = `UMK Kota / 21`
   - Jam kerja standar = `9 jam` (kelebihan di atas 9 jam dihitung lembur dengan tarif `UMK / 173` per jam)
2. **Mitra Kerja:**
   - Upah harian = `Rp175.000` (standar `12 jam` kerja)
   - Lembur = `Rp50.000 / jam` untuk kelebihan di atas `12 jam`
   - Insentif pengganti UMK = `Rp1.500.000` jika total `Izin/Alpha <= 3` kali dalam periode rekap (`> 3` kali = `Rp0`)
3. **Mitra Crew:**
   - Upah = `Jumlah Ritase x Rp50.000`
   - Insentif pengganti UMK = `Rp1.500.000` jika total `Izin/Alpha <= 3` kali dalam periode rekap (`> 3` kali = `Rp0`)

## Isi Paket ZIP
- `index.html`
- `style.css`
- `app.js`
- `google-apps-script.gs`
- `README.md`
