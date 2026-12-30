let socket = null;
let selfId = null;
let selfName = null;
let players = [];
let tableState = {
    nearCount: 0,
    nearPlayers: [],
    readyPlayers: [],
    gameStarted: false
};
let isConnected = false;
let onStateChangeCallback = null;

export function initNetwork(onStateChange) {
    onStateChangeCallback = onStateChange;
    connect();
}

function getUserToken() {
    let token = localStorage.getItem("apple_user_token");
    if (!token) {
        token = "usr_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
        localStorage.setItem("apple_user_token", token);
    }
    return token;
}

function connect() {
    const isHttps = location.protocol === 'https:';
    const wsProtocol = isHttps ? 'wss:' : 'ws:';

    // Use reverse proxy path if available, or fallback to direct port for local dev
    let wsUrl = `${wsProtocol}//${location.host}/test_walking/ws`;
    if (!location.host || location.protocol === 'file:') {
        wsUrl = 'ws://localhost:8766';
    }

    try {
        socket = new WebSocket(wsUrl);
    } catch (err) {
        console.warn("WebSocket creation failed, retrying in 3s...", err);
        setTimeout(connect, 3000);
        return;
    }

    socket.onopen = () => {
        console.log("Connected to Multiplayer WebSocket Server:", wsUrl);
        isConnected = true;

        // Authenticate userToken for persistent skin tracking
        const token = getUserToken();
        socket.send(JSON.stringify({
            type: "auth",
            userToken: token
        }));
    };

    socket.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            if (data.type === "welcome") {
                selfId = data.selfId;
                selfName = data.selfName;
            } else if (data.type === "state") {
                players = data.players || [];
                tableState = data.tableState || tableState;
                if (onStateChangeCallback) {
                    onStateChangeCallback({ selfId, selfName, players, tableState });
                }
            }
        } catch (err) {
            console.error("Error parsing WebSocket message:", err);
        }
    };

    socket.onclose = () => {
        isConnected = false;
        console.log("WebSocket disconnected. Retrying in 3 seconds...");
        setTimeout(connect, 3000);
    };

    socket.onerror = (err) => {
        console.warn("WebSocket error:", err);
    };
}

export function sendPlayerUpdate(x, y, room, facingLeft, anim, nearTable) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    socket.send(JSON.stringify({
        type: "update",
        x: Math.round(x),
        y: Math.round(y),
        room: room,
        facingLeft: facingLeft,
        anim: anim,
        nearTable: nearTable
    }));
}

export function sendReady(ready) {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        console.warn("[NET WARN] Cannot send ready: WebSocket not open!", socket ? socket.readyState : "no socket");
        return;
    }

    console.log(`%c[NET SEND] Sending ready packet -> ready: ${ready}`, "color: #00BCD4; font-weight: bold;");
    socket.send(JSON.stringify({
        type: "ready",
        ready: ready
    }));
}

export function sendPlayCard(handIndex, slotIndex) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    console.log(`[NET SEND] Playing card -> handIndex: ${handIndex}, slotIndex: ${slotIndex}`);
    socket.send(JSON.stringify({
        type: "play_card",
        handIndex: handIndex,
        slotIndex: slotIndex
    }));
}

export function sendActivateCardEffect(slotIndex, targetSlotIndex = null, targetRow = "opp", fromRow = "you") {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    console.log(`[NET SEND] Activating card effect -> slotIndex: ${slotIndex}, targetSlotIndex: ${targetSlotIndex}, targetRow: ${targetRow}, fromRow: ${fromRow}`);
    socket.send(JSON.stringify({
        type: "activate_card_effect",
        slotIndex: slotIndex,
        targetSlotIndex: targetSlotIndex,
        targetRow: targetRow,
        fromRow: fromRow
    }));
}

export function sendEndTurn() {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    console.log(`[NET SEND] Ending turn`);
    socket.send(JSON.stringify({
        type: "end_turn"
    }));
}

export function sendLeaveGame() {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    socket.send(JSON.stringify({
        type: "leave_game"
    }));
}

export function sendRematch() {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    console.log(`[NET SEND] Sending rematch request`);
    socket.send(JSON.stringify({
        type: "rematch"
    }));
}

export function getSelfId() {
    return selfId;
}

export function getPlayers() {
    return players;
}

export function getTableState() {
    return tableState;
}

export function getIsConnected() {
    return isConnected;
}
