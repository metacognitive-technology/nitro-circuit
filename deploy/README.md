# TURBO RACE — Hostinger VPS Deployment Guide

Port: **3004**  
Stack: Node.js (single bundled file) + static frontend  
No database required — all game state is in-memory.

---

## 1. Build on your dev machine (or Replit)

```bash
bash deploy/build.sh
```

This produces `deploy/dist/` containing:

```
dist/
├── server.cjs          ← bundled Node.js server (Express + WebSocket)
├── public/             ← built React/Three.js frontend
│   ├── index.html
│   └── assets/
├── ecosystem.config.cjs  ← PM2 process config
├── package.json
└── logs/               ← created automatically on first run
```

---

## 2. Transfer to your VPS

```bash
# From your local machine or Replit shell:
scp -r deploy/dist/ user@your-vps-ip:/var/www/turbo-race
```

Or use Hostinger's File Manager to upload the `dist/` folder.

---

## 3. First-time VPS setup

SSH into the VPS and run once:

```bash
# Install Node.js 20+ (if not already installed)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
sudo npm install -g pm2
```

---

## 4. Start the server

```bash
cd /var/www/turbo-race

# Option A — PM2 (recommended, auto-restarts on crash/reboot)
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # follow the printed command to enable on boot

# Option B — plain Node.js (foreground)
PORT=3004 NODE_ENV=production node server.cjs
```

The game is now live at `http://your-vps-ip:3004`

---

## 5. Open firewall port 3004

In Hostinger VPS control panel → Firewall, add an inbound rule:

| Protocol | Port | Source |
|----------|------|--------|
| TCP      | 3004 | Any    |

Or via UFW on the server:

```bash
sudo ufw allow 3004/tcp
sudo ufw reload
```

---

## 6. (Optional) Nginx reverse proxy on port 80/443

If you want `http://yourdomain.com` instead of `:3004`, install Nginx:

```bash
sudo apt install nginx -y
```

Create `/etc/nginx/sites-available/turbo-race`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3004;
        proxy_http_version 1.1;

        # WebSocket support (multiplayer)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/turbo-race /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

For HTTPS, add a Let's Encrypt certificate:

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d yourdomain.com
```

---

## 7. Useful PM2 commands

```bash
pm2 status              # see running processes
pm2 logs turbo-race     # live log stream
pm2 restart turbo-race  # restart after an update
pm2 stop turbo-race     # stop the server
```

---

## Updating the game

1. Run `bash deploy/build.sh` again on your dev machine
2. Upload the new `deploy/dist/` to the VPS (overwrite old files)
3. `pm2 restart turbo-race`

---

## Architecture notes

- **server.cjs** — Express serves the frontend at `/` and handles WebSocket
  connections at `/api/ws` for multiplayer. All bundled into a single file by
  esbuild with zero runtime npm dependencies.
- **public/** — The complete React + Three.js game, fully bundled by Vite.
  All JavaScript, CSS, and 3D assets are inlined or in `public/assets/`.
- **Multiplayer** — The WebSocket server runs inside the same process on the
  same port. No separate services needed.
- **Memory** — Each active race room uses ~1 KB of RAM. The server comfortably
  handles hundreds of concurrent games on a 1 GB VPS.
