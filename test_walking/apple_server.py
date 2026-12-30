#!/usr/bin/env python3
import asyncio
import json
import logging
import websockets

from server_config import SERVER_CONFIG, USER_SKINS, save_user_skins
from game_engine import generate_deck, execute_card_effect, check_king_death

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

CLIENTS = {}
NEXT_PLAYER_NUM = 1
NEXT_GAME_NUM = 1
READY_PLAYERS = set()
ACTIVE_GAMES = {}  # game_id -> game_data_dict

async def broadcast_state():
    global NEXT_GAME_NUM

    # 1. Identify players waiting near table (who are not in an active table game)
    waiting_near_players = [
        p["id"] for p in CLIENTS.values()
        if p["nearTable"] and p["room"] == "main" and p["gameId"] is None
    ]

    # 2. Start a new game if 2 or more waiting near-table players are all ready
    if len(waiting_near_players) >= 2 and all(pid in READY_PLAYERS for pid in waiting_near_players):
        new_game_id = f"game_{NEXT_GAME_NUM}"
        NEXT_GAME_NUM += 1

        pids = list(waiting_near_players)
        p1 = pids[0]
        p2 = pids[1] if len(pids) > 1 else pids[0]

        deck = generate_deck()
        p1_hand = [deck.pop() for _ in range(min(3, len(deck)))]
        p2_hand = [deck.pop() for _ in range(min(3, len(deck)))]

        ACTIVE_GAMES[new_game_id] = {
            "gameId": new_game_id,
            "players": pids,
            "currentTurn": p1,
            "turnNumber": 1,
            "deck": deck,
            "playedCards": {
                p1: [None, None, None, None, None, None],
                p2: [None, None, None, None, None, None]
            },
            "hands": {
                p1: p1_hand,
                p2: p2_hand
            },
            "cardsPlayedThisTurn": {
                p1: 0,
                p2: 0
            },
            "effectsActivatedThisTurn": {
                p1: 0,
                p2: 0
            },
            "gameEnded": False,
            "winner": None,
            "loser": None,
            "rematchRequests": set()
        }

        logging.info(f"[NEW GAME STARTED] Created {new_game_id} for players: {pids}")

        for pid in pids:
            READY_PLAYERS.discard(pid)
            for p in CLIENTS.values():
                if p["id"] == pid:
                    p["gameId"] = new_game_id

    # 3. Disband any active game with fewer than 2 active players
    disbanded_games = []
    for gid, gdata in list(ACTIVE_GAMES.items()):
        pids = gdata.get("players", [])
        active_pids = {pid for pid in pids if any(p["id"] == pid for p in CLIENTS.values())}
        if len(active_pids) < 2:
            disbanded_games.append(gid)
            for pid in active_pids:
                for p in CLIENTS.values():
                    if p["id"] == pid:
                        p["gameId"] = None
                        READY_PLAYERS.discard(pid)
            logging.info(f"[GAME ENDED] Disbanded {gid} due to player leaving or disconnect")

    for gid in disbanded_games:
        if gid in ACTIVE_GAMES:
            del ACTIVE_GAMES[gid]

    # Re-calculate waiting near players after possible disbands
    waiting_near_players = [
        p["id"] for p in CLIENTS.values()
        if p["nearTable"] and p["room"] == "main" and p["gameId"] is None
    ]

    # 4. Broadcast customized state packet to each connected client
    all_players = [
        {
            "id": p["id"],
            "name": p["name"],
            "x": p["x"],
            "y": p["y"],
            "room": p["room"],
            "facingLeft": p["facingLeft"],
            "anim": p["anim"],
            "nearTable": p["nearTable"],
            "chairSkin": p.get("chairSkin", "chair.png"),
            "ready": p["id"] in READY_PLAYERS,
            "gameId": p["gameId"]
        }
        for p in CLIENTS.values()
    ]

    to_remove = []
    for ws, player in list(CLIENTS.items()):
        self_game_id = player["gameId"]

        if self_game_id is not None and self_game_id in ACTIVE_GAMES:
            gdata = ACTIVE_GAMES[self_game_id]
            pids = gdata.get("players", [])
            opp_id = next((pid for pid in pids if pid != player["id"]), None)

            table_state = {
                "gameStarted": True,
                "gameEnded": gdata.get("gameEnded", False),
                "winner": gdata.get("winner"),
                "isWinner": (gdata.get("winner") == player["id"]),
                "rematchRequests": list(gdata.get("rematchRequests", set())),
                "gameId": self_game_id,
                "turnNumber": gdata.get("turnNumber", 1),
                "currentTurn": gdata.get("currentTurn"),
                "isYourTurn": (gdata.get("currentTurn") == player["id"]),
                "playedCards": {
                    "you": gdata["playedCards"].get(player["id"], [None, None, None, None, None, None]),
                    "opponent": gdata["playedCards"].get(opp_id, [None, None, None, None, None, None]) if opp_id else [None, None, None, None, None, None]
                },
                "hand": gdata["hands"].get(player["id"], []),
                "opponentHandCount": len(gdata["hands"].get(opp_id, [])) if opp_id else 0,
                "deckCount": len(gdata.get("deck", [])),
                "cardsPlayedThisTurn": gdata["cardsPlayedThisTurn"].get(player["id"], 0),
                "effectsActivatedThisTurn": gdata.get("effectsActivatedThisTurn", {}).get(player["id"], 0),
                "nearCount": len(pids),
                "nearPlayers": pids,
                "readyPlayers": [],
            }
        else:
            table_state = {
                "gameStarted": False,
                "gameId": None,
                "nearCount": len(waiting_near_players),
                "nearPlayers": waiting_near_players,
                "readyPlayers": [pid for pid in waiting_near_players if pid in READY_PLAYERS]
            }

        payload = json.dumps({
            "type": "state",
            "players": all_players,
            "tableState": table_state
        })

        try:
            await ws.send(payload)
        except Exception:
            to_remove.append(ws)

    for ws in to_remove:
        await remove_client(ws)

async def remove_client(ws):
    if ws in CLIENTS:
        player_id = CLIENTS[ws]["id"]
        logging.info(f"Player disconnected: {player_id}")
        READY_PLAYERS.discard(player_id)

        gid = CLIENTS[ws]["gameId"]
        if gid and gid in ACTIVE_GAMES:
            pids = ACTIVE_GAMES[gid].get("players", [])
            if player_id in pids:
                pids.remove(player_id)

        del CLIENTS[ws]
        await broadcast_state()

async def handler(websocket):
    global NEXT_PLAYER_NUM

    player_id = f"player_{NEXT_PLAYER_NUM}"
    player_name = f"Apple #{NEXT_PLAYER_NUM}"
    NEXT_PLAYER_NUM += 1

    CLIENTS[websocket] = {
        "id": player_id,
        "name": player_name,
        "userToken": None,
        "x": 50,
        "y": 50,
        "room": "main",
        "facingLeft": False,
        "anim": "idle",
        "nearTable": False,
        "chairSkin": "redpillow.png",
        "gameId": None
    }

    logging.info(f"New client connected: {player_id}")

    welcome_payload = json.dumps({
        "type": "welcome",
        "selfId": player_id,
        "selfName": player_name
    })
    try:
        await websocket.send(welcome_payload)
    except Exception:
        return

    await broadcast_state()

    try:
        async for message in websocket:
            try:
                data = json.loads(message)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")

            if msg_type == "auth":
                if websocket in CLIENTS:
                    user_token = str(data.get("userToken", "")).strip()
                    if user_token:
                        c = CLIENTS[websocket]
                        c["userToken"] = user_token

                        if user_token in USER_SKINS:
                            c["chairSkin"] = USER_SKINS[user_token]
                            logging.info(f"[AUTH] Existing user {user_token} logged in with pillow skin '{c['chairSkin']}'")
                        else:
                            reward_skin = SERVER_CONFIG.get("next_reward_skin", "greenpillow.png")
                            default_skin = SERVER_CONFIG.get("default_skin", "redpillow.png")

                            if reward_skin and not any(skin == reward_skin for skin in USER_SKINS.values()):
                                c["chairSkin"] = reward_skin
                                logging.info(f"[SPECIAL SKIN AWARDED] User {user_token} awarded reward skin '{reward_skin}'!")
                            else:
                                c["chairSkin"] = default_skin

                            USER_SKINS[user_token] = c["chairSkin"]
                            save_user_skins(USER_SKINS)

                        await broadcast_state()

            elif msg_type == "update":
                if websocket in CLIENTS:
                    c = CLIENTS[websocket]
                    new_x = round(data.get("x", c["x"]))
                    new_y = round(data.get("y", c["y"]))
                    new_room = data.get("room", c["room"])
                    new_facing = bool(data.get("facingLeft", c["facingLeft"]))
                    new_anim = data.get("anim", c["anim"])
                    new_near = bool(data.get("nearTable", c["nearTable"]))

                    changed = (c["x"] != new_x or c["y"] != new_y or c["room"] != new_room or
                               c["facingLeft"] != new_facing or c["anim"] != new_anim or
                               c["nearTable"] != new_near)

                    if c["nearTable"] != new_near:
                        logging.info(f"[TABLE DEBUG] {player_id} nearTable changed: {c['nearTable']} -> {new_near}")

                    c["x"] = new_x
                    c["y"] = new_y
                    c["room"] = new_room
                    c["facingLeft"] = new_facing
                    c["anim"] = new_anim
                    c["nearTable"] = new_near

                    if changed:
                        await broadcast_state()

            elif msg_type == "ready":
                if websocket in CLIENTS and CLIENTS[websocket]["gameId"] is None:
                    is_ready = bool(data.get("ready", True))
                    if is_ready:
                        READY_PLAYERS.add(player_id)
                    else:
                        READY_PLAYERS.discard(player_id)
                    logging.info(f"[READY TOGGLE] {player_id} set ready={is_ready}. Current READY_PLAYERS={list(READY_PLAYERS)}")
                    await broadcast_state()

            elif msg_type == "play_card":
                if websocket in CLIENTS:
                    pid = player_id
                    gid = CLIENTS[websocket]["gameId"]
                    if gid and gid in ACTIVE_GAMES:
                        g = ACTIVE_GAMES[gid]
                        hand_idx = data.get("handIndex")
                        slot_idx = data.get("slotIndex")

                        if g["currentTurn"] == pid and g["cardsPlayedThisTurn"].get(pid, 0) < 1:
                            hand = g["hands"].get(pid, [])
                            played = g["playedCards"].get(pid, [None, None, None, None, None, None])

                            if isinstance(hand_idx, int) and 0 <= hand_idx < len(hand) and \
                               isinstance(slot_idx, int) and 0 <= slot_idx < 6 and \
                               played[slot_idx] is None:

                                card = hand.pop(hand_idx)
                                played[slot_idx] = {
                                    "key": card,
                                    "owner": pid,
                                    "turnsOnTable": 0,
                                    "converted": False
                                }
                                g["cardsPlayedThisTurn"][pid] = g["cardsPlayedThisTurn"].get(pid, 0) + 1
                                logging.info(f"[CARD PLAYED] {pid} played {card} to slot {slot_idx} in {gid}")
                                await broadcast_state()

            elif msg_type == "activate_card_effect":
                if websocket in CLIENTS:
                    pid = player_id
                    gid = CLIENTS[websocket]["gameId"]
                    if gid and gid in ACTIVE_GAMES:
                        g = ACTIVE_GAMES[gid]
                        slot_idx = data.get("slotIndex")
                        target_slot = data.get("targetSlotIndex")
                        target_row = data.get("targetRow", "opp")
                        from_row = data.get("fromRow", "you")

                        if g["currentTurn"] == pid and g.get("effectsActivatedThisTurn", {}).get(pid, 0) < 1:
                            pids = g.get("players", [])
                            opp_id = next((p for p in pids if p != pid), None)
                            src_lawn = g["playedCards"].get(pid, [None]*6) if from_row == "you" else g["playedCards"].get(opp_id, [None]*6)

                            if isinstance(slot_idx, int) and 0 <= slot_idx < 6 and src_lawn[slot_idx] is not None:
                                card_data = src_lawn[slot_idx]
                                card_key = card_data if isinstance(card_data, str) else card_data.get("key", "")

                                # Execute card effect
                                success = execute_card_effect(g, pid, opp_id, slot_idx, target_slot, card_key, target_row, from_row)
                                if success:
                                    if "effectsActivatedThisTurn" not in g:
                                        g["effectsActivatedThisTurn"] = {}
                                    g["effectsActivatedThisTurn"][pid] = g["effectsActivatedThisTurn"].get(pid, 0) + 1
                                    logging.info(f"[EFFECT ACTIVATED] {pid} activated effect for {card_key} at slot {slot_idx} (fromRow: {from_row}, targetRow: {target_row})")
                                    await broadcast_state()

            elif msg_type == "end_turn":
                if websocket in CLIENTS:
                    pid = player_id
                    gid = CLIENTS[websocket]["gameId"]
                    if gid and gid in ACTIVE_GAMES:
                        g = ACTIVE_GAMES[gid]
                        if g["currentTurn"] == pid:
                            # Draw 1 card from deck if deck is not empty
                            deck = g.get("deck", [])
                            hand = g["hands"].get(pid, [])
                            if len(deck) > 0:
                                drawn_card = deck.pop()
                                hand.append(drawn_card)
                                logging.info(f"[CARD DRAW] {pid} drew {drawn_card} from deck (Remaining deck: {len(deck)})")

                            # Increment turnsOnTable for all placed cards on both lawns
                            for p_key in g.get("playedCards", {}):
                                for i in range(len(g["playedCards"][p_key])):
                                    c_item = g["playedCards"][p_key][i]
                                    if c_item is not None:
                                        if isinstance(c_item, str):
                                            g["playedCards"][p_key][i] = {
                                                "key": c_item,
                                                "owner": p_key,
                                                "turnsOnTable": 1,
                                                "converted": False
                                            }
                                        elif isinstance(c_item, dict):
                                            c_item["turnsOnTable"] = c_item.get("turnsOnTable", 0) + 1

                            g["cardsPlayedThisTurn"][pid] = 0
                            if "effectsActivatedThisTurn" not in g:
                                g["effectsActivatedThisTurn"] = {}
                            g["effectsActivatedThisTurn"][pid] = 0

                            g["turnNumber"] = g.get("turnNumber", 1) + 1

                            pids = g.get("players", [])
                            opp_id = next((p for p in pids if p != pid), pid)
                            g["currentTurn"] = opp_id
                            g["cardsPlayedThisTurn"][opp_id] = 0
                            g["effectsActivatedThisTurn"][opp_id] = 0

                            logging.info(f"[END TURN] {pid} ended turn {g['turnNumber']} in {gid}. Next turn: {opp_id}")
                            await broadcast_state()

            elif msg_type == "rematch":
                if websocket in CLIENTS:
                    pid = player_id
                    gid = CLIENTS[websocket]["gameId"]
                    if gid and gid in ACTIVE_GAMES:
                        g = ACTIVE_GAMES[gid]
                        if g.get("gameEnded"):
                            rematches = g.setdefault("rematchRequests", set())
                            rematches.add(pid)
                            pids = g.get("players", [])
                            logging.info(f"[REMATCH REQUEST] {pid} requested rematch in {gid}. Total requests: {len(rematches)}/{len(pids)}")

                            if len(rematches) >= len(pids) and len(pids) >= 2:
                                deck = generate_deck()
                                p1 = pids[0]
                                p2 = pids[1]
                                p1_hand = [deck.pop() for _ in range(min(3, len(deck)))]
                                p2_hand = [deck.pop() for _ in range(min(3, len(deck)))]

                                g["currentTurn"] = p1
                                g["turnNumber"] = 1
                                g["deck"] = deck
                                g["playedCards"] = {
                                    p1: [None, None, None, None, None, None],
                                    p2: [None, None, None, None, None, None]
                                }
                                g["hands"] = {
                                    p1: p1_hand,
                                    p2: p2_hand
                                }
                                g["cardsPlayedThisTurn"] = { p1: 0, p2: 0 }
                                g["effectsActivatedThisTurn"] = { p1: 0, p2: 0 }
                                g["gameEnded"] = False
                                g["winner"] = None
                                g["loser"] = None
                                g["rematchRequests"] = set()

                                logging.info(f"[REMATCH STARTED] Reset match {gid} for players {pids}!")

                            await broadcast_state()

            elif msg_type == "leave_game":
                if websocket in CLIENTS:
                    gid = CLIENTS[websocket]["gameId"]
                    logging.info(f"[TABLE LEAVE] {player_id} left game {gid}")
                    if gid and gid in ACTIVE_GAMES:
                        pids = ACTIVE_GAMES[gid].get("players", [])
                        if player_id in pids:
                            pids.remove(player_id)
                    CLIENTS[websocket]["gameId"] = None
                    READY_PLAYERS.discard(player_id)
                    await broadcast_state()

    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        await remove_client(websocket)

async def main():
    host = "0.0.0.0"
    port = 8766
    logging.info(f"Starting Apple Walking Multiplayer Server on ws://{host}:{port}")
    async with websockets.serve(handler, host, port):
        await asyncio.Future()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Server stopped.")
