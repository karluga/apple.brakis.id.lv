import { CONFIG } from "../config.js";
import { createMovement, movePlayer } from "./movement.js";
import { createAnimation } from "./animation.js";

export function createPlayer(element) {
    const position = {
        x: CONFIG.player.startX,
        y: CONFIG.player.startY
    };

    let facingLeft = false;

    const movement = createMovement();
    const animation = createAnimation(element);

    function update(dt, obstacles, worldWidth, worldHeight) {
        const direction = movement.getDirection();
        const moving = direction.dx !== 0 || direction.dy !== 0;

        if (direction.dx < 0) facingLeft = true;
        if (direction.dx > 0) facingLeft = false;

        movePlayer(position, direction, obstacles, worldWidth, worldHeight, dt);

        element.style.left = `${position.x}px`;
        element.style.top = `${position.y}px`;

        animation.update(
            moving ? "walk" : "idle",
            dt,
            facingLeft
        );
    }

    function setPosition(x, y) {
        position.x = x;
        position.y = y;
        element.style.left = `${x}px`;
        element.style.top = `${y}px`;
    }

    return {
        update,
        position,
        setPosition,
        getCurrentSprite: () => animation.getCurrentSprite(),
        isFacingLeft: () => facingLeft
    };
}
