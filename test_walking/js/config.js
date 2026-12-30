export const CONFIG = {
    player: {
        spriteWidth: 100,
        spriteHeight: 100,
        // Hitbox located at the feet/bottom of the sprite
        hitbox: {
            width: 36,
            height: 24,
            offsetX: 32,
            offsetY: 74
        },
        speed: 350,
        startX: 50,
        startY: 50
    },

    world: {
        width: window.innerWidth || 1000,
        height: window.innerHeight || 700
    },

    chair: {
        width: 180,
        height: 180,
        proximityDistance: 160
    },

    door: {
        teleportTime: 1.0 // seconds required on threshold to teleport
    },

    animation: {
        walkSpeed: 150,
        idleSpeed: 250
    }
};
