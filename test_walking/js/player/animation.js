import { CONFIG } from "../config.js";
import { images } from "../assets.js";

const animations = {
    walk: ["walk1", "walk2"],
    idle: ["stand1", "stand2", "stand3"]
};

export function createAnimation(element) {
    let currentAnimation = "idle";
    let frame = 2;
    let timer = 0;

    function update(type, dt, facingLeft = false) {
        if (currentAnimation !== type) {
            currentAnimation = type;
            frame = 0;
            timer = 0;
        }

        timer += dt * 1000;

        const frameDuration = type === "walk"
            ? CONFIG.animation.walkSpeed
            : CONFIG.animation.idleSpeed;

        if (timer >= frameDuration) {
            timer -= frameDuration;

            if (type === "walk") {
                frame = (frame + 1) % animations.walk.length;
            } else {
                frame = Math.min(frame + 1, animations.idle.length - 1);
            }
        }

        const imageKey = animations[type][frame];

        element.style.backgroundImage = `url("${images[imageKey].src}")`;

        // Flip every animation frame, including idle frames
        element.style.transformOrigin = "center";
        element.style.transform = facingLeft ? "scaleX(-1)" : "scaleX(1)";
    }

    function getCurrentSprite() {
        return animations[currentAnimation][frame];
    }

    return { update, getCurrentSprite };
}
