# Special Pillow Skin Award & Server Config System

This document explains how special pillow skins (e.g. `greenpillow.png`, `yellowpillow.png`, `redpillow.png`) are configured, awarded to new players, and persisted across server restarts.

---

## 1. Server Configuration (`server_config.json`)

You can control which skin the next new player receives by editing **`server_config.json`**:

```json
{
  "next_reward_skin": "greenpillow.png",
  "default_skin": "redpillow.png"
}
```

- **`next_reward_skin`**: The skin filename (`greenpillow.png`, `yellowpillow.png`, `redpillow.png`, etc.) that will be awarded to the **very next new player** who logs in.
- **`default_skin`**: The fallback skin filename assigned to all subsequent new players.

---

## 2. How to Award a Specific Skin to the Next Player

To award `greenpillow.png` (or any other skin) to the next player who logs in:

1. **Edit `server_config.json`**:
   Set `"next_reward_skin"` to `"greenpillow.png"` (or `"yellowpillow.png"`):
   ```json
   {
     "next_reward_skin": "greenpillow.png",
     "default_skin": "redpillow.png"
   }
   ```

2. **Restart the Server Service**:
   ```bash
   sudo systemctl restart apple
   ```

3. **Log in as a New Player**:
   The next new user (or browser with cleared `localStorage`) that connects will automatically claim `greenpillow.png`!

---

## 3. How Skin Persistence Works (`user_skins.json`)

1. **Client Identity (`localStorage`)**:
   Each browser generates a unique persistent token (`apple_user_token`) stored in `localStorage`.

2. **Disk Persistence (`user_skins.json`)**:
   Once a skin is awarded to a `userToken`, the server saves the mapping into `user_skins.json`:
   ```json
   {
     "usr_x8k2m9a1": "greenpillow.png",
     "usr_y3p7b4c2": "redpillow.png"
   }
   ```
   Because assignments are saved to `user_skins.json` on disk, users permanently keep their awarded skin across page refreshes, disconnects, and server restarts.

---

## 4. How to Reset Skin Records

To wipe all previous player skin assignments so new visitors can claim `next_reward_skin` again:

```bash
sudo rm -f /var/www/apple.brakis.id.lv/test_walking/user_skins.json
sudo systemctl restart apple
```
