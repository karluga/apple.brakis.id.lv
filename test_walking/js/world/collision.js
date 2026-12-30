import { CONFIG } from "../config.js";

export function getPlayerHitbox(px, py) {
    const hb = CONFIG.player.hitbox;
    return {
        x: px + hb.offsetX,
        y: py + hb.offsetY,
        w: hb.width,
        h: hb.height
    };
}

export function getObstacleHitbox(obstacle) {
    if (obstacle.hitbox) {
        return {
            x: obstacle.x + obstacle.hitbox.offsetX,
            y: obstacle.y + obstacle.hitbox.offsetY,
            w: obstacle.hitbox.w,
            h: obstacle.hitbox.h
        };
    }
    return {
        x: obstacle.x,
        y: obstacle.y,
        w: obstacle.w,
        h: obstacle.h
    };
}

export function hits(box1, box2) {
    return box1.x < box2.x + box2.w &&
        box1.x + box1.w > box2.x &&
        box1.y < box2.y + box2.h &&
        box1.y + box1.h > box2.y;
}

export function blocked(px, py, obstacles, worldWidth, worldHeight) {
    const playerHb = getPlayerHitbox(px, py);

    // World bounds check using feet hitbox
    if (playerHb.x < 0 ||
        playerHb.y < 0 ||
        playerHb.x + playerHb.w > worldWidth ||
        playerHb.y + playerHb.h > worldHeight) {
        return true;
    }

    // Check collision against obstacles
    return obstacles.some(obstacle => hits(playerHb, getObstacleHitbox(obstacle)));
}
