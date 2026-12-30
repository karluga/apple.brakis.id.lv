import { withVersion } from "../version.js";

export function getRoomData(roomName, worldWidth, worldHeight) {
    if (roomName === "main") {
        const tableW = 260;
        const tableH = 140;
        const tableX = Math.round((worldWidth - tableW) / 2);
        const tableY = Math.round((worldHeight - tableH) / 2);

        const doorW = 40;
        const doorH = 120;
        const doorX = worldWidth - doorW - 10;
        const doorY = Math.round((worldHeight - doorH) / 2);

        return {
            name: "main",
            background: withVersion("apple_animation/floors.png"),
            backgroundColor: "#2b2b36",
            obstacles: [
                {
                    id: "main_table",
                    x: tableX,
                    y: tableY,
                    w: tableW,
                    h: tableH,
                    image: null,
                    color: "#6e4726",
                    label: "Table",
                    hitbox: { offsetX: 0, offsetY: 0, w: tableW, h: tableH }
                }
            ],
            door: {
                id: "door_to_right",
                x: doorX,
                y: doorY,
                w: doorW,
                h: doorH,
                targetRoom: "right",
                label: "Door"
            }
        };
    } else if (roomName === "right") {
        const doorW = 40;
        const doorH = 120;
        const doorX = 10;
        const doorY = Math.round((worldHeight - doorH) / 2);

        return {
            name: "right",
            background: null,
            backgroundColor: "#1e1e28",
            obstacles: [],
            door: {
                id: "door_to_main",
                x: doorX,
                y: doorY,
                w: doorW,
                h: doorH,
                targetRoom: "main",
                label: "Door"
            }
        };
    }
}

export function renderWorld(roomData) {
    const bgElement = document.getElementById("background");
    const obstaclesLayer = document.getElementById("obstacles-layer");
    const doorLayer = document.getElementById("door-layer");

    obstaclesLayer.innerHTML = "";
    doorLayer.innerHTML = "";

    if (roomData.background) {
        bgElement.style.backgroundImage = `url("${roomData.background}")`;
        bgElement.style.backgroundColor = "transparent";
        bgElement.style.backgroundRepeat = "repeat";
        bgElement.style.backgroundSize = "auto";
    } else {
        bgElement.style.backgroundImage = "none";
        bgElement.style.backgroundColor = roomData.backgroundColor || "#1e1e28";
    }

    for (const obstacle of roomData.obstacles) {
        const el = document.createElement("div");
        el.className = "obstacle-element";
        if (obstacle.id) {
            el.id = obstacle.id;
        }

        Object.assign(el.style, {
            left: `${obstacle.x}px`,
            top: `${obstacle.y}px`,
            width: `${obstacle.w}px`,
            height: `${obstacle.h}px`
        });

        if (obstacle.image) {
            el.style.background = `url("${withVersion(obstacle.image)}") center / 100% 100% no-repeat`;
        } else {
            el.style.backgroundColor = obstacle.color || "#6e4726";
            el.style.border = "3px solid #4a2e16";
        }

        obstaclesLayer.appendChild(el);
    }

    if (roomData.door) {
        const doorEl = document.createElement("div");
        doorEl.className = "door-rect";
        doorEl.id = roomData.door.id;

        Object.assign(doorEl.style, {
            left: `${roomData.door.x}px`,
            top: `${roomData.door.y}px`,
            width: `${roomData.door.w}px`,
            height: `${roomData.door.h}px`
        });

        doorEl.innerText = roomData.door.label;
        doorLayer.appendChild(doorEl);
    }
}
