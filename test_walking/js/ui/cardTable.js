import { CONFIG } from "../config.js";
import { getCardImageUrl, getValidTargetSlots } from "../cards.js";
import { sendReady, sendPlayCard, sendActivateCardEffect, sendEndTurn, sendRematch, sendLeaveGame } from "../network.js";
import { withVersion } from "../version.js";

let lastLoggedTableState = "";
let remoteHasVisitedTable = {};
let selectedCardIndex = null;
let selectedPlacedSlotIndex = null;
let selectedPlacedRow = "you";

export function updateMultiplayerUI(latestNetworkState, currentRoomName, roomData, elements) {
    const { playersBar, remotePlayersLayer, remoteChairsLayer, doorLayer, leaveGameBtn } = elements;
    const { selfId, players, tableState } = latestNetworkState;

    // 1. Update Top Row of Players
    if (playersBar) {
        playersBar.innerHTML = "";
        players.forEach(p => {
            const isSelf = p.id === selfId;
            const inGame = Boolean(p.gameId);

            const badge = document.createElement("div");
            badge.className = `player-badge ${isSelf ? "is-you" : ""} ${inGame ? "in-game" : ""}`;

            const icon = document.createElement("div");
            icon.className = "player-badge-icon";

            const label = document.createElement("span");
            let labelText = isSelf ? `${p.name} (You)` : p.name;
            if (inGame) labelText += " 🎮";
            label.innerText = labelText;

            badge.appendChild(icon);
            badge.appendChild(label);
            playersBar.appendChild(badge);
        });
    }

    // 2. Render / Reconcile Remote Players
    const selfPlayerObj = players.find(p => p.id === selfId);
    const selfGameId = selfPlayerObj ? selfPlayerObj.gameId : null;

    if (remotePlayersLayer) {
        const activeRemoteIds = new Set();

        players.forEach(p => {
            if (p.id !== selfId && p.room === currentRoomName && p.gameId === selfGameId) {
                activeRemoteIds.add(p.id);

                let remoteEl = remotePlayersLayer.querySelector(`.remote-player[data-id="${p.id}"]`);
                if (!remoteEl) {
                    remoteEl = document.createElement("div");
                    remoteEl.className = "remote-player";
                    remoteEl.setAttribute("data-id", p.id);

                    const nameTag = document.createElement("div");
                    nameTag.className = "remote-player-label";
                    remoteEl.appendChild(nameTag);

                    remotePlayersLayer.appendChild(remoteEl);
                }

                remoteEl.style.left = `${p.x}px`;
                remoteEl.style.top = `${p.y}px`;
                remoteEl.style.transformOrigin = "center";
                remoteEl.style.transform = p.facingLeft ? "scaleX(-1)" : "scaleX(1)";

                const spriteKey = p.anim || "stand3";
                remoteEl.style.backgroundImage = `url("${withVersion(`apple_animation/${spriteKey}.png`)}")`;

                const nameTag = remoteEl.querySelector(".remote-player-label");
                if (nameTag) {
                    nameTag.innerText = p.name;
                    nameTag.style.transform = p.facingLeft ? "translateX(-50%) scaleX(-1)" : "translateX(-50%)";
                }
            }
        });

        const allRemoteEls = remotePlayersLayer.querySelectorAll(".remote-player");
        allRemoteEls.forEach(el => {
            const id = el.getAttribute("data-id");
            if (!activeRemoteIds.has(id)) el.remove();
        });
    }

    // 2b. Render / Reconcile Remote Players' Chairs
    if (remoteChairsLayer) {
        const activeChairIds = new Set();

        if (currentRoomName === "main") {
            const table = roomData ? roomData.obstacles.find(o => o.id === "main_table") : null;
            const tableCenterX = table ? (table.x + table.w / 2 - CONFIG.chair.width / 2) : 0;
            const tableCenterY = table ? (table.y + table.h / 2 - CONFIG.chair.height / 2) : 0;

            players.forEach(p => {
                if (p.id !== selfId && p.room === "main" && p.gameId === selfGameId) {
                    const pcx = p.x + CONFIG.player.spriteWidth / 2;
                    const pcy = p.y + CONFIG.player.spriteHeight / 2;

                    const chairX = pcx - CONFIG.chair.width / 2;
                    const chairY = pcy - CONFIG.chair.height / 2;

                    const chairSkin = p.chairSkin || "redpillow.png";
                    const isRemoteMoving = p.anim && (p.anim.startsWith("walk") || p.anim === "walk");
                    const isRemoteFacingLeft = Boolean(p.facingLeft);

                    let moveClass = "";
                    if (isRemoteMoving) {
                        moveClass = isRemoteFacingLeft ? "moving-left" : "moving-right";
                    }

                    const visited = Boolean(remoteHasVisitedTable[p.id]);

                    if (p.nearTable) {
                        activeChairIds.add(p.id);

                        let remoteChair = remoteChairsLayer.querySelector(`.remote-chair[data-id="${p.id}"]`);
                        if (!remoteChair) {
                            remoteChair = document.createElement("div");
                            remoteChair.setAttribute("data-id", p.id);

                            if (!visited) {
                                remoteHasVisitedTable[p.id] = true;
                                remoteChair.className = `remote-chair slide-from-table visible ${moveClass}`;
                                remoteChair.style.left = `${tableCenterX}px`;
                                remoteChair.style.top = `${tableCenterY}px`;
                                remoteChair.style.backgroundImage = `url("${withVersion(`apple_animation/${chairSkin}`)}")`;
                                remoteChairsLayer.appendChild(remoteChair);

                                void remoteChair.offsetWidth;
                            } else {
                                remoteChair.className = `remote-chair visible ${moveClass}`;
                                remoteChair.style.left = `${chairX}px`;
                                remoteChair.style.top = `${chairY}px`;
                                remoteChair.style.backgroundImage = `url("${withVersion(`apple_animation/${chairSkin}`)}")`;
                                remoteChairsLayer.appendChild(remoteChair);
                            }
                        }

                        remoteChair.className = `remote-chair visible ${moveClass}`;
                        remoteChair.style.left = `${chairX}px`;
                        remoteChair.style.top = `${chairY}px`;
                        remoteChair.style.backgroundImage = `url("${withVersion(`apple_animation/${chairSkin}`)}")`;

                    } else if (visited) {
                        activeChairIds.add(p.id);
                        let remoteChair = remoteChairsLayer.querySelector(`.remote-chair[data-id="${p.id}"]`);
                        if (remoteChair) {
                            remoteChair.className = "remote-chair shrinking";
                            remoteChair.style.left = `${chairX}px`;
                            remoteChair.style.top = `${chairY}px`;
                            remoteChair.style.backgroundImage = `url("${withVersion(`apple_animation/${chairSkin}`)}")`;
                        }
                    }
                }
            });
        }

        const allChairEls = remoteChairsLayer.querySelectorAll(".remote-chair");
        allChairEls.forEach(el => {
            const id = el.getAttribute("data-id");
            if (!activeChairIds.has(id)) el.remove();
        });
    }

    // 3. Update Table Div Mechanics & Fullscreen Game State
    const tableEl = document.getElementById("main_table");
    if (!tableEl || currentRoomName !== "main") return;

    if (tableState.gameStarted) {
        if (tableState.gameEnded) {
            if (lastLoggedTableState !== `gameEnded_${tableState.winner}`) {
                lastLoggedTableState = `gameEnded_${tableState.winner}`;
                console.log(`%c[KING DEATH DEBUG] 👑 ☠️ KING CAPTURED! Match Ended. Winner: ${tableState.winner} | Result: ${tableState.isWinner ? "VICTORY" : "DEFEAT"}`, "color: #FF1744; font-weight: bold; font-size: 16px; background: #220000; padding: 6px 12px; border-radius: 6px; border: 2px solid #FF1744;");
            }
        } else if (lastLoggedTableState !== "gameStarted") {
            lastLoggedTableState = "gameStarted";
            console.log("%c[TABLE DEBUG] Game STARTED! Fullscreen table activated.", "color: #E91E63; font-weight: bold; font-size: 14px;");
        }

        tableEl.classList.add("fullscreen-table");
        if (doorLayer) doorLayer.classList.add("hidden-doors");
        if (leaveGameBtn) leaveGameBtn.classList.remove("hidden");

        let uiBox = tableEl.querySelector(".table-ui-box");
        if (uiBox) uiBox.remove();

        renderCardGameTable(tableEl, tableState, () => updateMultiplayerUI(latestNetworkState, currentRoomName, roomData, elements), selfId);
    } else {
        tableEl.classList.remove("fullscreen-table");
        if (doorLayer) doorLayer.classList.remove("hidden-doors");
        if (leaveGameBtn) leaveGameBtn.classList.add("hidden");

        let cardLayout = tableEl.querySelector(".card-table-layout");
        if (cardLayout) cardLayout.remove();
        selectedCardIndex = null;

        let uiBox = tableEl.querySelector(".table-ui-box");
        if (!uiBox) {
            uiBox = document.createElement("div");
            uiBox.className = "table-ui-box";
            tableEl.appendChild(uiBox);
        }

        const totalPlayers = players.length;
        const nearCount = tableState.nearCount || 0;
        const selfObj = players.find(p => p.id === selfId);
        const isSelfNear = selfObj ? Boolean(selfObj.nearTable) : false;
        const isSelfReady = Boolean(selfId && (tableState.readyPlayers || []).includes(selfId));

        if (totalPlayers <= 1 || nearCount < 2) {
            const existingBtn = uiBox.querySelector("#ready-btn");
            if (existingBtn) existingBtn.remove();

            let textEl = uiBox.querySelector(".table-status-text");
            if (!textEl) {
                textEl = document.createElement("div");
                textEl.className = "table-status-text";
                uiBox.appendChild(textEl);
            }

            const msgText = totalPlayers <= 1
                ? "waiting for other players"
                : (isSelfNear ? "Wait for others to come" : "Come closer to table to play");

            if (textEl.innerText !== msgText) {
                textEl.innerText = msgText;
            }
        } else {
            let statusEl = uiBox.querySelector(".table-status-text");
            if (!statusEl) {
                statusEl = document.createElement("div");
                statusEl.className = "table-status-text";
                uiBox.appendChild(statusEl);
            }

            const readyCount = (tableState.readyPlayers || []).length;
            const statusMsg = `Players Ready: ${readyCount}/${nearCount}`;
            if (statusEl.innerText !== statusMsg) {
                statusEl.innerText = statusMsg;
            }

            if (isSelfNear) {
                let btn = uiBox.querySelector("#ready-btn");
                if (!btn) {
                    btn = document.createElement("button");
                    btn.id = "ready-btn";
                    btn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        sendReady(!isSelfReady);
                    });
                    uiBox.appendChild(btn);
                }
                btn.className = `ready-btn ${isSelfReady ? "is-ready" : ""}`;
                btn.innerText = isSelfReady ? "Cancel Ready" : "Ready";
            } else {
                const existingBtn = uiBox.querySelector("#ready-btn");
                if (existingBtn) existingBtn.remove();
            }
        }
    }
}

function renderCardGameTable(tableEl, tableState, triggerUpdate, selfId = null) {
    let cardLayout = tableEl.querySelector(".card-table-layout");
    if (!cardLayout) {
        cardLayout = document.createElement("div");
        cardLayout.className = "card-table-layout";
        tableEl.appendChild(cardLayout);
    }

    cardLayout.innerHTML = "";

    const isYourTurn = Boolean(tableState.isYourTurn);
    const turnNum = tableState.turnNumber || 1;
    const cardsPlayed = tableState.cardsPlayedThisTurn || 0;
    const effectsActivated = tableState.effectsActivatedThisTurn || 0;

    const canPlayCard = isYourTurn && cardsPlayed < 1;
    const canActivateEffect = isYourTurn && turnNum > 1 && effectsActivated < 1;

    // 1. Turn Banner
    const turnBanner = document.createElement("div");
    turnBanner.className = `card-turn-banner ${isYourTurn ? "your-turn" : ""}`;

    let bannerText = "OPPONENT'S TURN...";
    if (isYourTurn) {
        if (turnNum === 1) {
            bannerText = "YOUR TURN — Place 1 Card";
        } else if (cardsPlayed < 1 && effectsActivated < 1) {
            bannerText = "YOUR TURN — Place Card or Activate Effect";
        } else if (cardsPlayed >= 1 && effectsActivated < 1) {
            bannerText = "YOUR TURN — Activate Placed Card Effect";
        } else if (cardsPlayed < 1 && effectsActivated >= 1) {
            bannerText = "YOUR TURN — Place 1 Card from Hand";
        } else {
            bannerText = "YOUR TURN — Ready to End Turn";
        }
    }
    turnBanner.innerText = bannerText;
    cardLayout.appendChild(turnBanner);

    // 2. Opponent Hand
    const oppHandArea = document.createElement("div");
    oppHandArea.className = "opponent-hand-area";
    const oppCount = tableState.opponentHandCount || 0;
    for (let i = 0; i < oppCount; i++) {
        const cardEl = document.createElement("div");
        cardEl.className = "card-element face-down";
        oppHandArea.appendChild(cardEl);
    }
    cardLayout.appendChild(oppHandArea);

    // 3. Table Slots (6 Slots for Opponent & Player)
    const slotsContainer = document.createElement("div");
    slotsContainer.className = "table-slots-container";

    const oppPlayed = (tableState.playedCards && tableState.playedCards.opponent) || [null, null, null, null, null, null];
    const youPlayed = (tableState.playedCards && tableState.playedCards.you) || [null, null, null, null, null, null];

    let validTargets = [];
    if (canActivateEffect && selectedPlacedSlotIndex !== null) {
        const srcLawn = (selectedPlacedRow === "you") ? youPlayed : oppPlayed;
        const cardData = srcLawn[selectedPlacedSlotIndex];
        if (cardData) {
            const cardKey = (typeof cardData === "object") ? (cardData.key || cardData.id) : cardData;
            validTargets = getValidTargetSlots(cardKey, selectedPlacedSlotIndex, selectedPlacedRow, youPlayed, oppPlayed, selfId);
        }
    }

    // Opponent Row
    const oppRow = document.createElement("div");
    oppRow.className = "table-slots-row";
    for (let s = 0; s < 6; s++) {
        const slotEl = document.createElement("div");
        const cardData = oppPlayed[s];
        const isTargetHighlight = canActivateEffect && selectedPlacedSlotIndex !== null && validTargets.some(t => t.row === "opp" && t.slot === s);

        slotEl.className = `card-slot ${isTargetHighlight ? "highlight" : ""}`;

        if (cardData) {
            const cardKey = (typeof cardData === "object") ? (cardData.key || cardData.id) : cardData;
            const cardEl = document.createElement("div");
            const isPlacedSelected = selectedPlacedSlotIndex === s && selectedPlacedRow === "opp";
            cardEl.className = `card-element ${isPlacedSelected ? "selected" : ""}`;

            const isYourCardOnOppLawn = (typeof cardData === "object") && (cardData.owner === selfId);

            if (isYourCardOnOppLawn) {
                cardEl.classList.add("converted-yours");
            } else if (typeof cardData === "object" && cardData.converted) {
                cardEl.classList.add("converted-enemy");
            }

            cardEl.style.backgroundImage = `url("${getCardImageUrl(cardKey)}")`;

            if (isTargetHighlight) {
                cardEl.onclick = (e) => {
                    e.stopPropagation();
                    if (selectedPlacedSlotIndex !== null) {
                        sendActivateCardEffect(selectedPlacedSlotIndex, s, "opp", selectedPlacedRow);
                        selectedPlacedSlotIndex = null;
                        if (triggerUpdate) triggerUpdate();
                    }
                };
            } else if (canActivateEffect && isYourCardOnOppLawn) {
                cardEl.onclick = (e) => {
                    e.stopPropagation();
                    selectedCardIndex = null;
                    selectedPlacedSlotIndex = isPlacedSelected ? null : s;
                    selectedPlacedRow = "opp";
                    if (triggerUpdate) triggerUpdate();
                };
            }
            slotEl.appendChild(cardEl);
        }

        if (isTargetHighlight) {
            slotEl.onclick = (e) => {
                e.stopPropagation();
                if (selectedPlacedSlotIndex !== null) {
                    sendActivateCardEffect(selectedPlacedSlotIndex, s, "opp", selectedPlacedRow);
                    selectedPlacedSlotIndex = null;
                    if (triggerUpdate) triggerUpdate();
                }
            };
        }
        oppRow.appendChild(slotEl);
    }
    slotsContainer.appendChild(oppRow);

    // Player Row
    const playerRow = document.createElement("div");
    playerRow.className = "table-slots-row";
    for (let s = 0; s < 6; s++) {
        const slotEl = document.createElement("div");
        const cardData = youPlayed[s];
        const slotEmpty = !cardData;

        const isHandHighlight = canPlayCard && selectedCardIndex !== null && selectedPlacedSlotIndex === null && slotEmpty;
        const isPlacedTargetHighlight = canActivateEffect && selectedPlacedSlotIndex !== null && validTargets.some(t => t.row === "you" && t.slot === s);

        slotEl.className = `card-slot ${isHandHighlight || isPlacedTargetHighlight ? "highlight" : ""}`;

        if (cardData) {
            const cardKey = (typeof cardData === "object") ? (cardData.key || cardData.id) : cardData;
            const cardEl = document.createElement("div");
            const isPlacedSelected = selectedPlacedSlotIndex === s && selectedPlacedRow === "you";
            cardEl.className = `card-element ${isPlacedSelected ? "selected" : ""}`;

            const isOwnCardOnYourLawn = (typeof cardData === "object") ? (cardData.owner === selfId) : true;

            if (!isOwnCardOnYourLawn) {
                cardEl.classList.add("converted-enemy");
            } else if (typeof cardData === "object" && cardData.converted) {
                cardEl.classList.add("converted-yours");
            }

            cardEl.style.backgroundImage = `url("${getCardImageUrl(cardKey)}")`;

            if (isPlacedTargetHighlight) {
                cardEl.onclick = (e) => {
                    e.stopPropagation();
                    if (selectedPlacedSlotIndex !== null) {
                        sendActivateCardEffect(selectedPlacedSlotIndex, s, "you", selectedPlacedRow);
                        selectedPlacedSlotIndex = null;
                        if (triggerUpdate) triggerUpdate();
                    }
                };
            } else if (canActivateEffect && isOwnCardOnYourLawn) {
                cardEl.onclick = (e) => {
                    e.stopPropagation();
                    selectedCardIndex = null;
                    selectedPlacedSlotIndex = isPlacedSelected ? null : s;
                    selectedPlacedRow = "you";
                    if (triggerUpdate) triggerUpdate();
                };
            }
            slotEl.appendChild(cardEl);
        } else if (isHandHighlight) {
            slotEl.onclick = (e) => {
                e.stopPropagation();
                if (selectedCardIndex !== null) {
                    sendPlayCard(selectedCardIndex, s);
                    selectedCardIndex = null;
                    selectedPlacedSlotIndex = null;
                }
            };
        } else if (isPlacedTargetHighlight) {
            slotEl.onclick = (e) => {
                e.stopPropagation();
                if (selectedPlacedSlotIndex !== null) {
                    sendActivateCardEffect(selectedPlacedSlotIndex, s, "you", selectedPlacedRow);
                    selectedPlacedSlotIndex = null;
                    if (triggerUpdate) triggerUpdate();
                }
            };
        }
        playerRow.appendChild(slotEl);
    }
    slotsContainer.appendChild(playerRow);
    cardLayout.appendChild(slotsContainer);

    // 4. Draw Pile
    const drawPileArea = document.createElement("div");
    drawPileArea.className = "draw-pile-area";
    const drawCard = document.createElement("div");
    drawCard.className = "draw-pile-card";
    const drawLabel = document.createElement("div");
    drawLabel.className = "draw-pile-label";
    const deckCount = tableState.deckCount !== undefined ? tableState.deckCount : 10;
    drawLabel.innerText = `Draw Deck (${deckCount})`;
    drawPileArea.appendChild(drawCard);
    drawPileArea.appendChild(drawLabel);
    cardLayout.appendChild(drawPileArea);

    // 5. Player Hand
    const playerHandArea = document.createElement("div");
    playerHandArea.className = "player-hand-area";
    const myHand = tableState.hand || [];
    myHand.forEach((cardKey, index) => {
        const cardEl = document.createElement("div");
        const isSelected = selectedCardIndex === index;
        cardEl.className = `card-element ${isSelected ? "selected" : ""}`;
        cardEl.style.backgroundImage = `url("${getCardImageUrl(cardKey)}")`;

        if (canPlayCard) {
            cardEl.onclick = (e) => {
                e.stopPropagation();
                selectedCardIndex = isSelected ? null : index;
                if (triggerUpdate) triggerUpdate();
            };
        }
        playerHandArea.appendChild(cardEl);
    });
    cardLayout.appendChild(playerHandArea);

    // 6. End Turn Button
    const endTurnBtn = document.createElement("button");
    endTurnBtn.className = `end-turn-btn ${isYourTurn ? "" : "disabled"}`;
    endTurnBtn.innerText = "End Turn";
    if (isYourTurn) {
        endTurnBtn.onclick = (e) => {
            e.stopPropagation();
            selectedCardIndex = null;
            selectedPlacedSlotIndex = null;
            sendEndTurn();
        };
    }
    cardLayout.appendChild(endTurnBtn);

    // 7. Game End Modal (Rematch / Leave Table)
    if (tableState.gameEnded) {
        const overlay = document.createElement("div");
        overlay.className = "game-end-overlay";

        const title = document.createElement("div");
        title.className = "game-end-title";
        title.innerText = tableState.isWinner ? "🏆 VICTORY!" : "☠️ DEFEAT!";

        const subtitle = document.createElement("div");
        subtitle.className = "game-end-subtitle";
        subtitle.innerText = tableState.isWinner
            ? "You captured the Enemy King!"
            : "Your King was captured!";

        const btnBox = document.createElement("div");
        btnBox.className = "game-end-buttons";

        const rematches = tableState.rematchRequests || [];
        const hasRequestedRematch = rematches.includes(selfId);

        const rematchBtn = document.createElement("button");
        rematchBtn.className = `rematch-btn ${hasRequestedRematch ? "waiting" : ""}`;
        rematchBtn.innerText = hasRequestedRematch ? "Waiting for Opponent..." : "Rematch";
        if (!hasRequestedRematch) {
            rematchBtn.onclick = (e) => {
                e.stopPropagation();
                sendRematch();
            };
        }

        const leaveBtn = document.createElement("button");
        leaveBtn.className = "leave-table-btn";
        leaveBtn.innerText = "Leave Table";
        leaveBtn.onclick = (e) => {
            e.stopPropagation();
            sendLeaveGame();
        };

        btnBox.appendChild(rematchBtn);
        btnBox.appendChild(leaveBtn);

        overlay.appendChild(title);
        overlay.appendChild(subtitle);
        overlay.appendChild(btnBox);
        cardLayout.appendChild(overlay);
    }
}
