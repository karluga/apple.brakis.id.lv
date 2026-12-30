import { CONFIG } from "../config.js";
import { getPlayerHitbox, hits } from "./collision.js";

let doorStandTimer = 0;

export function handleDoorTeleport(player, dt, roomData, currentRoomName, teleportUi, teleportText, teleportProgress, onRoomChange) {
    const door = roomData ? roomData.door : null;

    if (!door) {
        doorStandTimer = 0;
        if (teleportUi) teleportUi.classList.add("hidden");
        return;
    }

    const playerHb = getPlayerHitbox(player.position.x, player.position.y);
    const doorHb = { x: door.x, y: door.y, w: door.w, h: door.h };
    const doorElement = document.getElementById(door.id);

    if (hits(playerHb, doorHb)) {
        doorStandTimer += dt;

        if (doorElement) doorElement.classList.add("active");
        if (teleportUi) teleportUi.classList.remove("hidden");

        const timeLeft = Math.max(0, CONFIG.door.teleportTime - doorStandTimer);
        if (teleportText) teleportText.innerText = `Teleporting in ${timeLeft.toFixed(1)}s`;

        const progressPercent = Math.min(100, (doorStandTimer / CONFIG.door.teleportTime) * 100);
        if (teleportProgress) teleportProgress.style.width = `${progressPercent}%`;

        if (doorStandTimer >= CONFIG.door.teleportTime) {
            doorStandTimer = 0;
            if (teleportUi) teleportUi.classList.add("hidden");
            if (doorElement) doorElement.classList.remove("active");

            const nextRoom = door.targetRoom;
            if (onRoomChange) onRoomChange(nextRoom);
        }
    } else {
        doorStandTimer = 0;
        if (doorElement) doorElement.classList.remove("active");
        if (teleportUi) teleportUi.classList.add("hidden");
    }
}
