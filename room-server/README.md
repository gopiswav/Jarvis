# Jarvis Room Relay (24/7 Cloud Deploy)

## Deploy Gratis ke Render.com
1. Push folder `room-server` ke repository GitHub kamu.
2. Buka https://render.com → **New +** → **Web Service** → pilih repo GitHub tersebut.
3. Atur:
   - **Root Directory:** `room-server` (jika satu repo dengan project utama)
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. Klik **Create Web Service** dan tunggu ~1 menit sampai status **Live**.
5. Salin URL service-nya (misal `https://jarvis-room-relay.onrender.com`), lalu ubah `https://` menjadi `wss://`:
   `wss://jarvis-room-relay.onrender.com`
6. Tempel URL `wss://...` tersebut di **Online Room Chat → Relay Server URL** (atau kirim ke developer untuk dijadikan URL default di aplikasi).

