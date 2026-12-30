# Dots test server (Raspberry Pi)

Each visitor gets a colored dot that everyone else sees move.

URL: https://apple.brakis.id.lv/kaza_multiplayer_test/index.html

## How it works

The browser loads `index.html` from Apache and opens a WebSocket to `.../kaza_multiplayer_test/ws`. Apache forwards it to `server.py` on `127.0.0.1:8765`.

| What               | Where                                                          |
| ------------------ | -------------------------------------------------------------- |
| Page               | `/var/www/apple.brakis.id.lv/kaza_multiplayer_test/index.html` |
| Server code        | `/opt/dots/server.py`                                          |
| Python environment | `/opt/dots/venv`                                               |
| Service            | `/etc/systemd/system/dots.service`                             |
| Apache config      | `/etc/apache2/sites-enabled/apple.brakis.id.lv.conf`           |

## Setup

With `index.html` and `server.py` already in place:

1. Install `websockets` in its own environment (the system's 9.1 does not work with Python 3.10):

   ```bash
   sudo apt install python3-venv
   sudo python3 -m venv /opt/dots/venv
   sudo /opt/dots/venv/bin/pip install websockets==13.1
   ```

2. Add this inside the site's `<VirtualHost *:80>` block:

   ```apache
   ProxyPass /kaza_multiplayer_test/ws ws://127.0.0.1:8765/
   ```

3. Enable the proxy modules and restart Apache:

   ```bash
   sudo a2enmod proxy proxy_wstunnel
   sudo apache2ctl configtest && sudo systemctl restart apache2
   ```

4. Create the service:

   ```bash
   sudo tee /etc/systemd/system/dots.service <<'EOF'
   [Unit]
   Description=Two dots websocket server
   After=network.target

   [Service]
   ExecStart=/opt/dots/venv/bin/python /opt/dots/server.py
   Restart=always
   DynamicUser=yes

   [Install]
   WantedBy=multi-user.target
   EOF
   ```

5. Start it now and at every boot:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable dots
   sudo systemctl restart dots
   ```

## Everyday commands

```bash
systemctl status dots                  # is it running?
sudo journalctl -u dots -n 40          # server log
sudo tail /var/log/apache2/error.log   # Apache log
sudo systemctl restart dots            # after editing server.py
```

Changes to `index.html` only need a page reload.
