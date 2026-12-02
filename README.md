# Graveyard Shift: self-hosted with online co-op

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/asweck/graveyard-shift)

The button creates a free Render web service from `render.yaml` (`npm install`, then `node server.js`).

This folder runs the whole game on your own server. Co-op goes through your server instead of Claude, so anyone who can open your server's address can host or join. They don't need a Claude account.

## What's inside

| Path | What it is |
|---|---|
| `public/index.html` | The game. Same as the claude.ai version (v82), with co-op pointed at this server. |
| `public/three.min.js` | The 3D library, served locally. |
| `server.js` | A small Node.js server. It serves the game and relays co-op rooms over a WebSocket at `/ws`. |
| `package.json` | Lists the one dependency (`ws`). |

## Run it

You need **Node.js 18 or newer** (`node -v` to check).

```bash
cd graveyard-shift-server
npm install
node server.js            # or: PORT=3000 node server.js
```

The server prints `Graveyard Shift running: http://localhost:8080`.

## Play together

**Same Wi-Fi or local network:**
1. Find your server's local IP. On Linux, run `hostname -I`. On Windows, run `ipconfig`.
2. Everyone opens `http://<that-ip>:8080` in a browser, for example `http://192.168.1.50:8080`.
3. One person taps **Co-op**, then **Host a game**, and reads out the 4-letter code.
4. The others tap **Co-op**, type the code, and tap **Join**. The host presses **Start**.

**Over the internet:** the port must be reachable from outside your network. Pick one of these:
- **Port forward:** forward TCP port 8080 on your router to the server, then share `http://<your-public-ip>:8080`.
- **A domain with HTTPS (recommended):** put the server behind nginx or Caddy. The game switches to `wss://` automatically when the page is served over https. For nginx:

  ```nginx
  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
  }
  ```

  Caddy needs only one line: `reverse_proxy 127.0.0.1:8080`.

## Keep it running (optional)

- With pm2: `npm i -g pm2 && pm2 start server.js --name graveyard && pm2 save`
- Or with a systemd service that runs `node /path/to/server.js`.

## Notes

- Each player's progress, cash and settings are saved in their own browser, as before.
- Co-op works the same as on claude.ai: everyone plays the host's day against the same horde. Boss Mode is solo.
- The headline fonts load from Google Fonts. Without internet access the game falls back to plain fonts and otherwise works the same.
- Limits: each player's state is capped at 16 KB per update, and a browser can be in at most 4 rooms. Run `DEBUG=1 node server.js` to log room traffic.
- If you change the game later, replace `public/index.html`. Keep the co-op block that starts with `/* self-hosted co-op` and the local `three.min.js` script tag.
