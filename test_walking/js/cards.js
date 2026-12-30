import { withVersion } from "./version.js";

/**
 * Example JSON structure in `cards.json`:
 * {
 *   "b_kingcard": {
 *     "id": "b_kingcard",
 *     "name": "Black King",
 *     "image": "apple_animation/cards/chess_cards/b_kingcard.png",
 *     "effect": null
 *   },
 *   "b_queencard": {
 *     "id": "b_queencard",
 *     "name": "Black Queen",
 *     "image": "apple_animation/cards/chess_cards/b_queencard.png",
 *     "effect": null
 *   },
 *   "w_pawncard": {
 *     "id": "w_pawncard",
 *     "name": "White Pawn",
 *     "image": "apple_animation/cards/chess_cards/w_pawncard.png",
 *     "effect": null
 *   }
 * }
 */

let cardDefinitions = {};

export async function loadCardDefinitions() {
    try {
        const response = await fetch(withVersion("cards.json"));
        if (response.ok) {
            cardDefinitions = await response.json();
        }
    } catch (e) {
        console.warn("Failed to load cards.json:", e);
    }
    return cardDefinitions;
}

export function getCardDefinitions() {
    return cardDefinitions;
}

export function getCardImageUrl(cardKey) {
    if (!cardKey) return withVersion("apple_animation/cards/cardback.png");
    if (cardDefinitions[cardKey] && cardDefinitions[cardKey].image) {
        return withVersion(cardDefinitions[cardKey].image);
    }
    return withVersion("apple_animation/cards/cardback.png");
}

function isEnemyCard(cardData, selfId) {
    if (!cardData) return false;
    if (typeof cardData === "object") {
        return cardData.owner !== selfId;
    }
    return true;
}

export function getValidTargetSlots(cardKey, fromSlot, fromRow = "you", youPlayed = [], oppPlayed = [], selfId = null) {
    if (!cardKey || fromSlot === null || fromSlot === undefined) return [];

    const basePiece = cardKey.split("_")[1] || cardKey;
    const valid = [];

    // Flipped table perspective depending on card's current row
    const currentLawn = (fromRow === "you") ? youPlayed : oppPlayed;
    const otherLawn   = (fromRow === "you") ? oppPlayed : youPlayed;
    const currentLawnName = fromRow;
    const otherLawnName   = (fromRow === "you") ? "opp" : "you";

    if (basePiece.includes("pawn")) {
        // Pawns:
        // 1. Straight forward to otherLawn[fromSlot] ONLY IF empty
        if (fromSlot >= 0 && fromSlot < 6 && !otherLawn[fromSlot]) {
            valid.push({ row: otherLawnName, slot: fromSlot });
        }
        // 2. Diagonal up-left (fromSlot - 1) ONLY IF otherLawn[fromSlot - 1] has enemy card
        if (fromSlot - 1 >= 0 && otherLawn[fromSlot - 1] && isEnemyCard(otherLawn[fromSlot - 1], selfId)) {
            valid.push({ row: otherLawnName, slot: fromSlot - 1 });
        }
        // 3. Diagonal up-right (fromSlot + 1) ONLY IF otherLawn[fromSlot + 1] has enemy card
        if (fromSlot + 1 < 6 && otherLawn[fromSlot + 1] && isEnemyCard(otherLawn[fromSlot + 1], selfId)) {
            valid.push({ row: otherLawnName, slot: fromSlot + 1 });
        }
    } else if (basePiece.includes("rook")) {
        // Rooks: Line-of-sight raycasting left/right on currentLawn, plus straight forward/backward to otherLawn.

        // 1. Horizontal Raycast on currentLawn
        for (let s = fromSlot - 1; s >= 0; s--) {
            const card = currentLawn[s];
            if (!card) {
                valid.push({ row: currentLawnName, slot: s });
            } else if (isEnemyCard(card, selfId)) {
                valid.push({ row: currentLawnName, slot: s });
                break;
            } else {
                break; // Blocked by own card
            }
        }
        for (let s = fromSlot + 1; s < 6; s++) {
            const card = currentLawn[s];
            if (!card) {
                valid.push({ row: currentLawnName, slot: s });
            } else if (isEnemyCard(card, selfId)) {
                valid.push({ row: currentLawnName, slot: s });
                break;
            } else {
                break; // Blocked by own card
            }
        }

        // 2. Straight Forward/Backward to otherLawn at same slot index
        const oppCardStraight = otherLawn[fromSlot];
        if (!oppCardStraight) {
            valid.push({ row: otherLawnName, slot: fromSlot });
        } else if (isEnemyCard(oppCardStraight, selfId)) {
            valid.push({ row: otherLawnName, slot: fromSlot });
        }
    } else if (basePiece.includes("knight")) {
        // Knights: 2 left 1 forward (fromSlot - 2), 2 right 1 forward (fromSlot + 2) to otherLawn
        if (fromSlot - 2 >= 0) {
            const card = otherLawn[fromSlot - 2];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot - 2 });
        }
        if (fromSlot + 2 < 6) {
            const card = otherLawn[fromSlot + 2];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot + 2 });
        }
    } else if (basePiece.includes("bishop")) {
        // Bishops: Diagonal to otherLawn at fromSlot - 1 and fromSlot + 1
        if (fromSlot - 1 >= 0) {
            const card = otherLawn[fromSlot - 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot - 1 });
        }
        if (fromSlot + 1 < 6) {
            const card = otherLawn[fromSlot + 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot + 1 });
        }
    } else if (basePiece.includes("queen") || basePiece.includes("king")) {
        // Kings & Queens: Straight forward to otherLawn, Diagonals to otherLawn, Sideways on currentLawn
        if (fromSlot >= 0 && fromSlot < 6) {
            const card = otherLawn[fromSlot];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot });
        }
        if (fromSlot - 1 >= 0) {
            const card = otherLawn[fromSlot - 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot - 1 });
        }
        if (fromSlot + 1 < 6) {
            const card = otherLawn[fromSlot + 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: otherLawnName, slot: fromSlot + 1 });
        }

        // Sideways on currentLawn
        if (fromSlot - 1 >= 0) {
            const card = currentLawn[fromSlot - 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: currentLawnName, slot: fromSlot - 1 });
        }
        if (fromSlot + 1 < 6) {
            const card = currentLawn[fromSlot + 1];
            if (!card || isEnemyCard(card, selfId)) valid.push({ row: currentLawnName, slot: fromSlot + 1 });
        }
    }

    return valid;
}
