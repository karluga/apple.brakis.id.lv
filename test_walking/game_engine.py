#!/usr/bin/env python3
import logging
import random

ALL_CHESS_CARDS = [
    "b_kingcard", "b_queencard", "b_rookcard", "b_bishopcard", "b_knightcard", "b_pawncard",
    "w_kingcard", "w_queencard", "w_rookcard", "w_bishopcard", "w_knightcard", "w_pawncard"
]

def generate_deck():
    deck = list(ALL_CHESS_CARDS)
    random.shuffle(deck)
    return deck

def is_enemy_card_obj(c, pid):
    if c is None:
        return False
    if isinstance(c, dict):
        return c.get("owner") != pid
    return True

def is_valid_piece_move(base_piece, slot_idx, from_row, target_slot, target_row, played_you, played_opp, pid):
    cur_lawn = played_you if from_row == "you" else played_opp
    other_lawn = played_opp if from_row == "you" else played_you
    cur_lawn_name = from_row
    other_lawn_name = "opp" if from_row == "you" else "you"

    target_lawn = played_you if target_row == "you" else played_opp

    if "pawn" in base_piece:
        if target_row == other_lawn_name and target_slot == slot_idx and 0 <= target_slot < 6 and other_lawn[target_slot] is None:
            return True
        diag_left = slot_idx - 1
        diag_right = slot_idx + 1
        if target_row == other_lawn_name and target_slot == diag_left and 0 <= diag_left < 6 and is_enemy_card_obj(other_lawn[diag_left], pid):
            return True
        if target_row == other_lawn_name and target_slot == diag_right and 0 <= diag_right < 6 and is_enemy_card_obj(other_lawn[diag_right], pid):
            return True
        return False

    elif "rook" in base_piece:
        if target_row == other_lawn_name and target_slot == slot_idx and 0 <= target_slot < 6:
            c = other_lawn[slot_idx]
            return c is None or is_enemy_card_obj(c, pid)

        if target_slot < slot_idx:
            for s in range(slot_idx - 1, -1, -1):
                c = target_lawn[s]
                if s == target_slot:
                    return c is None or is_enemy_card_obj(c, pid)
                if c is not None:
                    break
        elif target_slot > slot_idx:
            for s in range(slot_idx + 1, 6):
                c = target_lawn[s]
                if s == target_slot:
                    return c is None or is_enemy_card_obj(c, pid)
                if c is not None:
                    break
        return False

    elif "knight" in base_piece:
        valid_knights = [slot_idx - 2, slot_idx + 2]
        if target_slot in valid_knights and 0 <= target_slot < 6:
            c = target_lawn[target_slot]
            return c is None or is_enemy_card_obj(c, pid)
        return False

    elif "bishop" in base_piece:
        valid_bishops = [slot_idx - 1, slot_idx + 1]
        if target_slot in valid_bishops and 0 <= target_slot < 6:
            c = target_lawn[target_slot]
            return c is None or is_enemy_card_obj(c, pid)
        return False

    elif "queen" in base_piece or "king" in base_piece:
        valid_kq = [slot_idx - 1, slot_idx, slot_idx + 1]
        if target_slot in valid_kq and 0 <= target_slot < 6:
            c = target_lawn[target_slot]
            return c is None or is_enemy_card_obj(c, pid)
        return False

    return False

def execute_card_effect(g, pid, opp_id, slot_idx, target_slot, card_key, target_row="opp", from_row="you"):
    if not opp_id:
        return False

    played_you = g["playedCards"].get(pid, [None]*6)
    played_opp = g["playedCards"].get(opp_id, [None]*6)

    src_lawn = played_you if from_row == "you" else played_opp
    target_lawn = played_you if target_row == "you" else played_opp

    card_obj = src_lawn[slot_idx]
    if card_obj is None or not isinstance(card_obj, dict):
        return False

    # Player must own the card
    if card_obj.get("owner") != pid:
        logging.info(f"[UNAUTHORIZED] {pid} tried to move card at slot {slot_idx} owned by {card_obj.get('owner')}")
        return False

    # Check Summoning Sickness: Card must have been on table for at least 1 turn
    turns_on_table = card_obj.get("turnsOnTable", 0)
    if turns_on_table < 1:
        logging.info(f"[SUMMONING SICKNESS] {pid}'s card at slot {slot_idx} was placed this turn and must wait 1 turn before activating effect.")
        return False

    base_piece = card_key.split("_")[1] if "_" in card_key else card_key
    target = target_slot if target_slot is not None else slot_idx

    # Validate piece move
    if not is_valid_piece_move(base_piece, slot_idx, from_row, target, target_row, played_you, played_opp, pid):
        logging.info(f"[INVALID MOVE BLOCKED] {pid} tried invalid {base_piece} move from ({from_row}, {slot_idx}) to ({target_row}, {target})")
        return False

    target_obj = target_lawn[target]

    # Block friendly fire (attacking your own card)
    if target_obj is not None and isinstance(target_obj, dict) and target_obj.get("owner") == pid:
        logging.info(f"[FRIENDLY FIRE BLOCKED] {pid} tried to attack own card at target slot {target}")
        return False

    # Check King Capture
    if target_obj is not None:
        check_king_death(g, target_obj, pid, opp_id if target_row == "opp" else pid)

    target_lawn[target] = {
        "key": card_key,
        "owner": pid,
        "turnsOnTable": turns_on_table,
        "converted": (target_row == "opp")
    }
    src_lawn[slot_idx] = None
    return True

def check_king_death(g, target_card_obj, attacker_id, victim_id):
    if target_card_obj is not None:
        key = target_card_obj if isinstance(target_card_obj, str) else target_card_obj.get("key", "")
        if "kingcard" in key:
            logging.info(f"[KING DEATH DEBUG] 👑 ☠️ Attacker '{attacker_id}' CAPTURED '{victim_id}'s King card ({key}) in match '{g.get('gameId')}'! Match Ended.")
            print(f"[KING DEATH DEBUG] 👑 ☠️ Attacker '{attacker_id}' CAPTURED '{victim_id}'s King card ({key}) in match '{g.get('gameId')}'! Match Ended.")
            g["gameEnded"] = True
            g["winner"] = attacker_id
            g["loser"] = victim_id
            g["rematchRequests"] = set()
            return True
    return False
