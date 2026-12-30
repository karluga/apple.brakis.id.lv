import { CONFIG } from "../config.js";
import { withVersion } from "../version.js";

let hasVisitedTable = false;

export function handleChairInteraction(playerPosition, isMoving = false, isFacingLeft = false, roomData = null, currentRoomName = "main", chairElement = null, latestNetworkState = null, onNearTableChange = null) {
    const table = roomData ? roomData.obstacles.find(o => o.id === "main_table") : null;

    if (!table || currentRoomName !== "main" || !chairElement) {
        if (chairElement) {
            chairElement.classList.remove("visible", "moving-left", "moving-right", "slide-from-table");
            chairElement.classList.add("shrinking");
        }
        if (onNearTableChange) onNearTableChange(false);
        return false;
    }

    const pcx = playerPosition.x + CONFIG.player.spriteWidth / 2;
    const pcy = playerPosition.y + CONFIG.player.spriteHeight / 2;

    const cx = Math.max(table.x, Math.min(pcx, table.x + table.w));
    const cy = Math.max(table.y, Math.min(pcy, table.y + table.h));

    const dist = Math.hypot(pcx - cx, pcy - cy);
    const tableCenterX = table.x + table.w / 2 - CONFIG.chair.width / 2;
    const tableCenterY = table.y + table.h / 2 - CONFIG.chair.height / 2;

    const chairX = pcx - CONFIG.chair.width / 2;
    const chairY = pcy - CONFIG.chair.height / 2;

    const selfPlayerObj = latestNetworkState && latestNetworkState.players ? latestNetworkState.players.find(p => p.id === latestNetworkState.selfId) : null;
    const selfChairSkin = (selfPlayerObj && selfPlayerObj.chairSkin) ? selfPlayerObj.chairSkin : "redpillow.png";
    chairElement.style.backgroundImage = `url("${withVersion(`apple_animation/${selfChairSkin}`)}")`;

    const isNear = dist < CONFIG.chair.proximityDistance;

    if (isNear) {
        if (onNearTableChange) onNearTableChange(true);

        if (!hasVisitedTable) {
            hasVisitedTable = true;
            chairElement.style.left = `${tableCenterX}px`;
            chairElement.style.top = `${tableCenterY}px`;
            chairElement.classList.add("slide-from-table");

            void chairElement.offsetWidth; // Force layout recalculation

            chairElement.style.left = `${chairX}px`;
            chairElement.style.top = `${chairY}px`;
            chairElement.classList.remove("shrinking");
            chairElement.classList.add("visible");
        } else {
            chairElement.classList.remove("slide-from-table", "shrinking");
            chairElement.style.left = `${chairX}px`;
            chairElement.style.top = `${chairY}px`;
            chairElement.classList.add("visible");
        }

        if (isMoving) {
            if (isFacingLeft) {
                chairElement.classList.add("moving-left");
                chairElement.classList.remove("moving-right");
            } else {
                chairElement.classList.add("moving-right");
                chairElement.classList.remove("moving-left");
            }
        } else {
            chairElement.classList.remove("moving-left", "moving-right");
        }
    } else {
        if (onNearTableChange) onNearTableChange(false);

        if (hasVisitedTable) {
            chairElement.style.left = `${chairX}px`;
            chairElement.style.top = `${chairY}px`;
            chairElement.classList.remove("visible", "moving-left", "moving-right", "slide-from-table");
            chairElement.classList.add("shrinking");
        } else {
            chairElement.style.left = `${tableCenterX}px`;
            chairElement.style.top = `${tableCenterY}px`;
            chairElement.classList.remove("visible", "moving-left", "moving-right", "slide-from-table");
            chairElement.classList.add("shrinking");
        }
    }

    return isNear;
}
