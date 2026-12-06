from booking_helper import BookingHelper


def start_room_checkout(store, room_id: str, member_id: str) -> dict:
    helper = BookingHelper(store)
    lock = helper.apply_temporary_lock(room_id, member_id)
    return {
        "lock_id": lock.lock_id,
        "room_id": lock.room_id,
        "expires_at": lock.expires_at.isoformat(),
    }


def finish_room_checkout(store, lock_id: str, catering_options: dict) -> dict:
    helper = BookingHelper(store)
    booking_id = helper.confirm_temporary_lock(lock_id, catering_options)
    return {"booking_id": booking_id}
