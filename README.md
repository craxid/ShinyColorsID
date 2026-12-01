# ShinyColorsID

Patch Bahasa Indonesia untuk game THE IDOLM@STER Shiny Colors (https://shinycolors.enza.fun/) dalam bentuk script Tampermonkey.

Berdasarkan proyek ShinyColorsEng (https://github.com/snowyivu/ShinyColors) karya biuuu dan snowyivu, yang sendiri berakar dari proyek Hanization ShinyGroup. Script asli berlisensi MIT; data terjemahan memakai lisensi CC BY-NC-SA 4.0 (atribusi, nonkomersial, berbagi serupa).

## Cara pasang

1. Pasang ekstensi Tampermonkey di browser (di Android bisa pakai Firefox atau Kiwi Browser).
2. Buka https://craxid.github.io/ShinyColorsID/ShinyColors.user.js dan Tampermonkey akan menawarkan pemasangan script.
3. Muat ulang halaman game. Patch aktif otomatis.
4. Bila sebelumnya pernah bermain tanpa patch, bersihkan cache dan cookie situs game supaya file Jepang lama hilang. Pastikan akun sudah terikat ke akun enza/Bandai Namco sebelum membersihkan cookie, karena cookie yang terhapus bisa menghilangkan akses akun tamu.

## Cakupan versi ini

Fase 1: teks antarmuka dan sistem (phrase, common, item, skill, misi, judul kartu, profil, nama). Teks story masih bahasa Jepang atau mengikuti ketersediaan data; penggantian gambar berteks Jepang belum termasuk.

## Opsi lewat alamat game

Tambahkan di akhir alamat game:
- `#auto=on` untuk menyalakan terjemahan mesin bagi teks yang belum diterjemahkan, `#auto=off` untuk mematikan.
- `#bgm=on` supaya musik tetap bunyi saat jendela kehilangan fokus.

## Peringatan

Alat yang memodifikasi game seperti ini tidak diizinkan oleh ketentuan layanan game. Gunakan dengan risiko sendiri.
