# SOHEGI — Aplikasi Keuangan Rumah Tangga

Aplikasi web keuangan rumah tangga bernuansa **pastel minimalis** (Light & Dark mode), **bilingual (ID/EN)**, responsif untuk **HP, Tablet, dan Desktop (PWA-ready)** dengan fokus pada kebutuhan pokok (**Primer, Sekunder, Tersier**), **siklus gajian**, **multi-dompet**, **anggaran bulanan**, **transaksi berulang**, **bukti struk**, **Recycle Bin 30 hari**, **Audit Log**, serta ekspor **PDF & XLSX (multi-sheet dengan rumus Excel aktif)**.

## Fitur Utama (MVP Fase 1)
- **Role & Multi-User**: Ayah (**Admin**) & Ibu (**Member**) dengan switcher peran langsung untuk uji RBAC dan skema RLS Supabase.
- **Siklus Gajian Custom**: Default mulai tanggal **25** (bisa diubah Admin 1–28 di Pengaturan).
- **Klasifikasi & Status**: Pemasukan, Pengeluaran, Transfer antar-dompet (bebas double counting), kategori **Primer / Sekunder / Tersier**, status **Lunas / Hutang** (+ tanggal jatuh tempo & tombol 1-klik *Tandai Lunas*).
- **Sumber Dana Real-Time**: Bank, Tunai, E-Wallet, Tabungan, Kartu Kredit.
- **Kategori & Budget Siklus**: Tambah/edit/hapus kategori dinamis + progress bar budget (`Aman`, `Waspada ≥80%`, `Over Budget`).
- **Lampiran Bukti Struk**: Upload JPG/PNG/WebP/PDF (maks 2 MB) + preview lightbox & download.
- **Transaksi Berulang**: Jadwal bulanan/mingguan/tahunan + 1-klik generate ke siklus berjalan.
- **Recycle Bin 30 Hari & Audit Log**: Soft delete otomatis dengan hitungan mundur hari tersisa, Restore/Hapus Permanen khusus Admin, serta log perubahan Before/After.
- **Export Laporan**:
  - **PDF**: Laporan eksekutif siap cetak (Portrait/Landscape) berisi kop SOHEGI, KPI, proporsi Primer vs Sekunder, rekap budget kategori, dan detail transaksi.
  - **XLSX**: 5 sheet (`Ringkasan`, `Detail Transaksi`, `Rekap Kategori`, `Dompet & Saldo`, `Hutang Aktif`) dengan rumus `SUMIF` / `SUMIFS` aktif dan format `Rp #,##0`.

## Menjalankan Secara Lokal (Mode Demo Otomatis)
```bash
npm install
npm run dev
```
Aplikasi langsung berjalan dengan **Mode Demo Lokal** (`localStorage`) tanpa perlu konfigurasi kunci API apa pun.

## Menghubungkan ke Supabase (Live Cloud Sync)
1. Buat project baru di [Supabase](https://supabase.com).
2. Jalankan SQL migration di **SQL Editor**: [`supabase/migrations/0001_sohegi_schema.sql`](supabase/migrations/0001_sohegi_schema.sql).
3. Salin `.env.example` menjadi `.env.local` dan isi:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
4. (Opsional) Aktifkan `pg_cron` di Supabase untuk auto-purge Recycle Bin setiap malam:
   ```sql
   SELECT cron.schedule('sohegi-purge-bin', '0 2 * * *', $$SELECT public.purge_expired_transactions();$$);
   ```

## Deploy ke Vercel
1. Push repository ke GitHub.
2. Import project di [Vercel](https://vercel.com) (konfigurasi `vercel.json` sudah menargetkan region `sin1` Singapore).
3. Tambahkan environment variables Supabase di Vercel Project Settings, lalu klik **Deploy**.

## Roadmap Fase 2
- Undangan anggota keluarga via email / magic link lintas perangkat & role `viewer`.
- Import massal data lama dari CSV/XLSX.
- OCR otomatis foto struk belanja.
- Notifikasi pengingat jatuh tempo hutang & peringatan budget ≥80%.
- Target tabungan / dana darurat keluarga & Google OAuth.
