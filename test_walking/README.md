# Walking Game & Multiplayer Table Environment

A 2D web-based exploratory game engine and real-time multiplayer table card game built with HTML5, CSS3, JavaScript (ES Modules), and Python WebSockets.

Live Demo: `https://apple.brakis.id.lv/test_walking/`

---

## Key Features & Architecture

### 1. Screen & Layout Adaptability

- **Responsive Viewport**: Scales dynamically to fill computer monitors as well as landscape mobile screens.
- **Dynamic Boundaries**: Automatically recalculates world dimensions and obstacle positioning on window resize.
- **Tiled Background**: Floor texture (`apple_animation/floors.png`) repeats seamlessly across room viewports.

### 2. Player Mechanics & Hitbox

- **Foot-Level Hitbox**: The character's collision box is constrained to a small square at the feet (`36x24` pixels offset at the bottom of the `100x100` sprite). This allows the upper body to naturally overlap depth elements like tables and doors.
- **Direction & Animation**: Idle and walking animations automatically flip horizontally (`scaleX(-1)`) based on movement direction. Initial state begins reliably on `stand3.png`.
- **Controls**: `W`, `A`, `S`, `D` or Arrow Keys for smooth 8-directional walking.

### 3. Room & Obstacle System

- **Main Room**: Features a repeating tiled floor pattern (`floors.png`).
- **Central Interactive Table**: A large central table (`#main_table`) with collision physics and interactive multiplayer mechanics.
- **Second Room (Right Room)**: Connected via a doorway on the right.

### 4. Interactive Pillow & Rotation Mechanics

- **Pillow Pickup & Elevation**: Approaching the central table slides out a pillow skin beneath the character, scaled to 90%.
- **Directional Rotation (90° / 270°)**:
  - **Walking Left**: Pillow rotates 90° to the right and scales down to 80% (`translateY(-15px) scale(0.8) rotate(90deg)`).
  - **Walking Right**: Pillow rotates to 270°/ -90° (`translateY(-15px) scale(0.8) rotate(-90deg)`).
  - **Stopping**: Smoothly rotates back to 0° over 0.5s along a short clockwise path.
- **Session Table Visits**:
  - **1st Visit**: Pillow slides out from under the table to player's feet.
  - **Walking Away**: Pillow scales down to 0% and fades out under character's feet.
  - **2nd+ Visit**: Pillow expands smoothly directly from beneath character's feet.

### 5. Door & Room Teleportation System

- **Door Thresholds**: Positioned at room boundaries.
- **1-Second Teleport Countdown**: Standing on a door threshold triggers a 1-second countdown with an interactive progress bar.
- **Room Switching**: Completing the 1-second timer transitions the player into the adjacent room.

---

## Real-Time Multiplayer & Table Card Game System

### 1. Global Connected Players Bar
- **Top Apple Badge Row**: All connected visitors across the site are displayed in a row at the top left (`#players-bar`).
- **Status Badges**: Your avatar is highlighted in green (`You`), and players actively participating in a table minigame display a purple badge with a **`🎮`** icon.

### 2. Isolated Game Instance Architecture
- **Parallel Game Sessions**: The backend Python server (`apple_server.py`) manages multiple concurrent game sessions (`ACTIVE_GAMES`).
- **Non-Intrusive Lobby**: When 2 players start a table game, new visitors arriving later do not see the enlarged table game overlay; their table remains in normal walking mode.

### 3. Ready System & Table Expansion
- **Proximity Detection**: Standing near the central table displays a `"Ready"` button for players at the table.
- **Synchronized Match Start**: When both players at the table click `"Ready"`, the game match triggers simultaneously for both players:
  - The table smoothly scales up to cover **`85vw × 80vh`** at the center of the screen (`.fullscreen-table`).
  - Room doors disappear (`#door-layer.hidden-doors`).
  - Player character movement freezes while sitting at the table.
  - A red **"Leave Game"** button appears in the top right corner.

### 4. Multiplayer Card Game Engine & Chess Mechanics

- **12 Unique Chess Cards**:
  - **White Pieces (`w_`)**: `w_kingcard`, `w_queencard`, `w_rookcard`, `w_bishopcard`, `w_knightcard`, `w_pawncard`
  - **Black Pieces (`b_`)**: `b_kingcard`, `b_queencard`, `b_rookcard`, `b_bishopcard`, `b_knightcard`, `b_pawncard`
- **1-to-1 Unique Card Deck**: Each match generates a shuffled 12-card deck (1 card per unique piece image).
- **6 Lawn Slots per Player**: 6 slots for Player (bottom row) and 6 slots for Opponent (top row).
- **Turn Sequence & Rules**:
  - **Turn 1 (Start of Game)**: Starting player can only place 1 card from hand onto an empty lawn slot.
  - **Turn 2+**: During your turn, you can place 1 card from hand AND activate 1 placed card's effect on the lawn.
  - **Summoning Sickness**: A card placed from hand receives `turnsOnTable = 0` and must wait 1 full turn on the lawn before activating its written effect.
  - **Card Conversion Borders**:
    - **Red Border (`border: 3px solid #f44336`)**: Enemy card converted/placed on your lawn.
    - **Green Border (`border: 3px solid #4CAF50`)**: Your card converted/placed on opponent's lawn.

### 5. Piece Movement & Raycasting Rules
- **Pawns**: Move 1 slot forward if empty, or attack diagonally left/right if an enemy card is present.
- **Rooks**: Line-of-sight raycasting horizontally along lawn rows (stops at first enemy card to attack; blocked by own card), or straight forward to opponent lawn.
- **Knights**: L-shaped jump to `s - 2` or `s + 2` on opponent lawn.
- **Bishops**: Diagonal attacks/moves to `s - 1` or `s + 1` on opponent lawn.
- **Kings & Queens**: Move/attack adjacent slots (`s - 1`, `s`, `s + 1`).

### 6. King Capture & Rematch System
- **King Capture Defeat**: When a player's King card is captured and destroyed, match ends immediately.
- **Game End Modal**: Displays **"🏆 VICTORY!"** for the winner and **"☠️ DEFEAT!"** for the loser with two buttons:
  - **"Rematch"**: Both players clicking Rematch restarts the game with a freshly dealt 12-card deck.
  - **"Leave Table"**: Returns player to normal room walking mode.

---

## Server Deployment & Architecture

- **Backend**: Python WebSocket server (`apple_server.py`) listening on port `8766`.
- **Systemd Service**: Managed as `apple.service` using `/opt/dots/venv/bin/python`.
- **Server Config**: Configured via `server_config.json` (`next_reward_skin`, `default_skin`).
- **Apache ProxyPass**: Reverse-proxied via `ProxyPass /test_walking/ws ws://127.0.0.1:8766/`.
