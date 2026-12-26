# Balap Mandalika

Game balap 3D untuk browser, bisa dimainkan bareng sampai 8 orang tanpa akun. Folder ini berisi game dan server multiplayer-nya.

Game penggemar, bukan produk resmi sirkuit. Sponsor dan pembalap fiktif.

## Pasang di internet lewat Render

Kamu perlu akun GitHub dan akun Render.

1. Ekstrak berkas ZIP ini di komputer.
2. Di GitHub, buat repositori baru, misalnya `balap-mandalika`. Pilih **uploading an existing file**, lalu seret **isi** folder ini, termasuk folder `public`. Tekan **Commit changes**.
3. Pastikan `package.json` dan `server.js` terlihat di halaman depan repositori, bukan di dalam folder lain.
4. Di Render, pilih **New > Web Service**, lalu hubungkan repositori tadi.
5. Isi pengaturannya:
   - Language: `Node`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Region: `Singapore`
   - Instance Type: `Free`
6. Tekan tombol deploy dan tunggu sampai statusnya **Live**.

Render memberi alamat seperti `https://nama-kamu.onrender.com`. Bagikan alamat itu dengan tambahan `/main`:

    https://nama-kamu.onrender.com/main

Siapa pun yang membukanya langsung masuk ke ruang yang sama.

### Batas paket gratis

- Server tidur setelah 15 menit tanpa pemain. Pembuka berikutnya menunggu sekitar satu menit.
- Kuota data keluar per bulan terbatas. Pantau di halaman Metrics.
- Bila server dimulai ulang saat balapan, game menyambung lagi sendiri.

## Coba di komputer sendiri

Perlu Node.js versi 18 atau lebih baru.

    npm install
    npm start

Buka `http://localhost:3000/main`. Teman di Wi-Fi yang sama bisa membuka `http://ALAMAT-IP-KOMPUTERMU:3000/main`.

## Hosting lain

`Dockerfile` sudah tersedia untuk hosting yang menerima Docker. Syaratnya: mendukung WebSocket dan menjalankan **satu** salinan server saja, karena daftar ruang disimpan di memori. Hosting yang hanya menyajikan berkas statis tidak cukup untuk main bareng.

## Isi folder

| Berkas | Fungsi |
|---|---|
| `server.js` | Menyajikan game dan meneruskan posisi antar pemain |
| `public/index.html` | Game |
| `public/net.js` | Sambungan pemain ke server |
| `public/three.min.js` | Mesin 3D Three.js, lisensi MIT |

## Keamanan

Siapa pun yang punya alamatnya bisa ikut bermain, dan tidak ada kata sandi. Server tidak menyimpan data ke disk. Posisi mobil dihitung di perangkat tiap pemain, jadi game ini cocok untuk main santai, bukan lomba berhadiah.
