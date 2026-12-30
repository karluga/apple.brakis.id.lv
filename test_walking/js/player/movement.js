import { CONFIG } from "../config.js";
import { blocked } from "../world/collision.js";

export function createMovement() {
    const keys = {};

    window.addEventListener("keydown", event => {
        if (event.code.startsWith("Arrow")) {
            event.preventDefault();
        }
        keys[event.code] = true;
    });

    window.addEventListener("keyup", event => {
        keys[event.code] = false;
    });

    window.addEventListener("blur", () => {
        for (const key in keys) {
            keys[key] = false;
        }
    });

    function getDirection() {
        let dx =
            Number(Boolean(keys.ArrowRight || keys.KeyD)) -
            Number(Boolean(keys.ArrowLeft || keys.KeyA));

        let dy =
            Number(Boolean(keys.ArrowDown || keys.KeyS)) -
            Number(Boolean(keys.ArrowUp || keys.KeyW));

        if (dx && dy) {
            dx *= Math.SQRT1_2;
            dy *= Math.SQRT1_2;
        }

        return { dx, dy };
    }

    return { getDirection };
}

export function movePlayer(position, direction, obstacles, worldWidth, worldHeight, dt) {
    const speed = CONFIG.player.speed;

    let x = position.x;
    let y = position.y;

    const dx = direction.dx * speed * dt;
    const dy = direction.dy * speed * dt;

    let remaining = Math.max(Math.abs(dx), Math.abs(dy));
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);

    while (remaining > 0) {
        const step = Math.min(1, remaining);

        if (sx && !blocked(x + sx * step, y, obstacles, worldWidth, worldHeight)) {
            x += sx * step;
        }

        if (sy && !blocked(x, y + sy * step, obstacles, worldWidth, worldHeight)) {
            y += sy * step;
        }

        remaining -= step;
    }

    position.x = x;
    position.y = y;
}
