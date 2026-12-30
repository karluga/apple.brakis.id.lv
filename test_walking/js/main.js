import { CONFIG } from "./config.js";
import { preloadImages } from "./assets.js";
import { getRoomData, renderWorld } from "./world/world.js";
import { createPlayer } from "./player/player.js";
import { initNetwork, sendPlayerUpdate, sendLeaveGame } from "./network.js";
import { handleChairInteraction } from "./world/chair.js";
import { handleDoorTeleport } from "./world/door.js";
import { updateMultiplayerUI } from "./ui/cardTable.js";
import { loadCardDefinitions } from "./cards.js";

const playerElement = document.getElementById("player");
const chairElement = document.getElementById("chair");
const teleportUi = document.getElementById("teleport-ui");
const teleportText = document.getElementById("teleport-text");
const teleportProgress = document.getElementById("teleport-progress");
const playersBar = document.getElementById("players-bar");
const remotePlayersLayer = document.getElementById("remote-players-layer");
const remoteChairsLayer = document.getElementById("remote-chairs-layer");
const leaveGameBtn = document.getElementById("leave-game-btn");
const doorLayer = document.getElementById("door-layer");

let currentRoomName = "main";
let roomData = null;
let isNearTable = false;
let player = null;

let latestNetworkState = {
    selfId: null,
    selfName: null,
    players: [],
    tableState: { nearCount: 0, nearPlayers: [], readyPlayers: [], gameStarted: false }
};

let worldWidth = window.innerWidth;
let worldHeight = window.innerHeight;

function getUIElements() {
    return {
        playersBar,
        remotePlayersLayer,
        remoteChairsLayer,
        doorLayer,
        leaveGameBtn
    };
}

function refreshUI() {
    updateMultiplayerUI(latestNetworkState, currentRoomName, roomData, getUIElements());
}

async function startGame() {
    await loadCardDefinitions();
    await preloadImages();

    // Setup world dimensions
    updateWorldSize();

    // Load initial room (Main room)
    roomData = getRoomData(currentRoomName, worldWidth, worldHeight);
    renderWorld(roomData);
    refreshUI();

    // Create player instance at start position
    player = createPlayer(playerElement);
    player.setPosition(CONFIG.player.startX, CONFIG.player.startY);

    // Initialize Multiplayer WebSocket
    initNetwork((state) => {
        latestNetworkState = state;
        refreshUI();
    });

    // Leave Game Button handler
    if (leaveGameBtn) {
        leaveGameBtn.addEventListener("click", () => {
            sendLeaveGame();
        });
    }

    // Window resize handler
    window.addEventListener("resize", () => {
        updateWorldSize();
        roomData = getRoomData(currentRoomName, worldWidth, worldHeight);
        renderWorld(roomData);
        refreshUI();
    });

    let last = performance.now();

    function gameLoop(now) {
        const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
        last = now;

        const isGameActive = latestNetworkState.tableState && latestNetworkState.tableState.gameStarted;

        if (!isGameActive) {
            // 1. Update Player Movement & Animation
            player.update(dt, roomData.obstacles, worldWidth, worldHeight);

            const currentSprite = player.getCurrentSprite() || "stand3";
            const isMoving = currentSprite.startsWith("walk");
            const isFacingLeft = player.isFacingLeft();

            // 2. Handle Interactive Chair & Table Mechanics
            isNearTable = handleChairInteraction(
                player.position,
                isMoving,
                isFacingLeft,
                roomData,
                currentRoomName,
                chairElement,
                latestNetworkState,
                (near) => {
                    isNearTable = near;
                }
            );

            // 3. Handle Door Stand & Teleportation Mechanics
            handleDoorTeleport(
                player,
                dt,
                roomData,
                currentRoomName,
                teleportUi,
                teleportText,
                teleportProgress,
                (nextRoom) => {
                    currentRoomName = nextRoom;
                    roomData = getRoomData(currentRoomName, worldWidth, worldHeight);
                    renderWorld(roomData);
                    refreshUI();

                    let spawnX = 50;
                    let spawnY = 50;

                    if (currentRoomName === "right") {
                        spawnX = roomData.door.x + roomData.door.w + 15;
                        spawnY = roomData.door.y + (roomData.door.h - CONFIG.player.spriteHeight) / 2;
                    } else if (currentRoomName === "main") {
                        spawnX = roomData.door.x - CONFIG.player.spriteWidth - 15;
                        spawnY = roomData.door.y + (roomData.door.h - CONFIG.player.spriteHeight) / 2;
                    }

                    player.setPosition(spawnX, spawnY);
                }
            );

            // 4. Send continuous position & proximity update to server
            sendPlayerUpdate(
                player.position.x,
                player.position.y,
                currentRoomName,
                player.isFacingLeft(),
                player.getCurrentSprite() || "stand3",
                isNearTable
            );
        } else {
            // Table game is active: freeze player sitting at table and pause continuous updates
            if (teleportUi) teleportUi.classList.add("hidden");
        }

        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
}

function updateWorldSize() {
    worldWidth = window.innerWidth;
    worldHeight = window.innerHeight;
    CONFIG.world.width = worldWidth;
    CONFIG.world.height = worldHeight;
}

startGame().catch(error => {
    console.error("The game could not be started:", error);
});
