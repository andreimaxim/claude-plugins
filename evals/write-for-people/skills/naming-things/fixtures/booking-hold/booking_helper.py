from dataclasses import dataclass
from datetime import datetime, timedelta, timezone


@dataclass
class TemporaryLock:
    lock_id: str
    room_id: str
    member_id: str
    expires_at: datetime
    extended: bool = False


class BookingHelper:
    def __init__(self, store):
        self.store = store

    def apply_temporary_lock(self, room_id: str, member_id: str, minutes: int = 10) -> TemporaryLock:
        if self.store.has_active_lock_or_booking(room_id):
            raise ValueError(f"Room {room_id} is currently unavailable")
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=minutes)
        return self.store.insert_lock(room_id=room_id, member_id=member_id, expires_at=expires_at)

    def extend_temporary_lock(self, lock_id: str, extra_minutes: int = 5) -> TemporaryLock:
        lock = self.store.get_lock(lock_id)
        if lock.extended:
            raise ValueError("Temporary lock can only be extended once")
        return self.store.update_lock(
            lock_id=lock_id,
            expires_at=lock.expires_at + timedelta(minutes=extra_minutes),
            extended=True,
        )

    def confirm_temporary_lock(self, lock_id: str, catering_options: dict) -> str:
        lock = self.store.get_lock(lock_id)
        if lock.expires_at <= datetime.now(timezone.utc):
            raise ValueError("Temporary lock has expired")
        booking_id = self.store.create_booking(
            room_id=lock.room_id,
            member_id=lock.member_id,
            catering_options=catering_options,
        )
        self.store.delete_lock(lock_id)
        return booking_id

    def clear_stale_locks(self) -> int:
        return self.store.delete_locks_expired_before(datetime.now(timezone.utc))
