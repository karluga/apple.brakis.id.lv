# Card Effects & Piece Movement Rules

This document describes the real-time multiplayer card table engine, piece movement, combat, lawn switching, and King capture mechanics.

---

## Game Overview

- **Table Grid**: Each player has 6 Lawn Slots:
  - **Player Row (`"you"`)**: Slots 0 through 5 at the bottom of the table.
  - **Opponent Row (`"opp"`)**: Slots 0 through 5 at the top of the table.
- **Deck & Hands**:
  - Each match starts with a shuffled **12-card deck** containing 6 White and 6 Black chess piece cards (`King`, `Queen`, `Rook`, `Bishop`, `Knight`, `Pawn`).
  - Players start with a 3-card hand and draw 1 card at the end of each turn.

---

## Turn Structure & Summoning Sickness

1. **Turn 1 (Opening Turn)**:
   - The starting player can only place 1 card from hand onto an empty lawn slot (`cardsPlayedThisTurn = 1`). Card effect activations are disabled.
2. **Turn 2+ (Subsequent Turns)**:
   - Active player can place 1 card from hand AND activate 1 placed card's effect on the lawn.
3. **Summoning Sickness (1-Turn Lawn Wait)**:
   - Cards placed from hand start with `turnsOnTable = 0`.
   - Ending turn (`sendEndTurn`) increments `turnsOnTable += 1` for all placed cards on both lawns.
   - A placed card can **only activate its effect once `turnsOnTable >= 1`**.

---

## Symmetrical Table-Flipped Movement Model

Movement rules for every piece are 100% symmetrical and perspective-based depending on where the card is currently standing:

### Perspective Definition
- **When card is on Your Lawn (`"you"` row)**:
  - **Forward**: Moves towards the Opponent Lawn (`"opp"` row).
  - **Sideways**: Moves horizontally along Your Lawn (`"you"` row).
- **When card is on Opponent Lawn (`"opp"` row)**:
  - **Forward**: Moves back towards Your Lawn (`"you"` row) to return to safety or attack/kill enemy cards on your lawn!
  - **Sideways**: Moves horizontally along the Opponent Lawn (`"opp"` row).

---

## Individual Piece Movements & Attacks

### 1. Pawns (`w_pawncard`, `b_pawncard`)
- **Forward Move (Empty Slot)**: Moves 1 step straight forward to the opposite lawn (`slot_idx`) ONLY IF that target slot is empty.
- **Diagonal Attack (Enemy Card)**: Attacks 1 step diagonally forward (`slot_idx - 1` or `slot_idx + 1`) to the opposite lawn ONLY IF an enemy card is present in that slot.

### 2. Rooks (`w_rookcard`, `b_rookcard`)
- **Straight Forward / Backward**: Moves or attacks 1 step straight forward to the opposite lawn (`slot_idx`).
- **Horizontal Line-of-Sight Raycast**:
  - Scans left (`slot_idx - 1` down to `0`) and right (`slot_idx + 1` up to `5`) along current or target lawn.
  - **Empty Slots**: Valid movement destination.
  - **First Enemy Card**: Valid attack target (raycast stops immediately after).
  - **Own Card**: Blocked (raycast stops immediately; friendly fire is impossible).

### 3. Knights (`w_knightcard`, `b_knightcard`)
- **L-Shaped Jump**: Jumps 2 slots sideways + 1 step forward (`slot_idx - 2` or `slot_idx + 2`) to empty slots or enemy cards on either lawn.

### 4. Bishops (`w_bishopcard`, `b_bishopcard`)
- **Diagonal Moves / Attacks**: Moves or attacks 1 step diagonally (`slot_idx - 1` or `slot_idx + 1`) to empty slots or enemy cards on either lawn.

### 5. Kings & Queens (`w_kingcard`, `b_kingcard`, `w_queencard`, `b_queencard`)
- **Adjacent Moves / Attacks**: Moves or attacks any adjacent slot (`slot_idx - 1`, `slot_idx`, `slot_idx + 1`) to empty slots or enemy cards on either lawn.

---

## Combat & King Death Rules

1. **Card Ownership**:
   - `owner == selfId`: Your card. Highlighted in green when on enemy lawn (`converted-yours`).
   - `owner != selfId`: Enemy card. Highlighted in red when on your lawn (`converted-enemy`).
2. **Friendly Fire Prevention**:
   - You can NEVER attack or kill your own cards. Attempting to target your own card is blocked on both client and server.
3. **King Capture Victory**:
   - If a piece attacks and captures an enemy King card (`kingcard`), match ends immediately.
   - Winner sees **"🏆 VICTORY!"** and Loser sees **"☠️ DEFEAT!"**.
   - Players can click **"Rematch"** to start a new match with a freshly shuffled 12-card deck or **"Leave Table"** to return to walking mode.
