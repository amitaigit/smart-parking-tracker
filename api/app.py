import os
import time

import redis
from flask import Flask, jsonify, request

app = Flask(__name__)

r = redis.Redis(
    host=os.environ.get("REDIS_HOST", "redis"),
    port=int(os.environ.get("REDIS_PORT", "6379")),
    decode_responses=True,
)

PARKED_KEY = "parked"        # sorted set: member = plate, score = entry time (unix seconds)
TOTAL_KEY = "total_entries"  # counter of every entry ever recorded


@app.errorhandler(redis.exceptions.RedisError)
def handle_redis_error(_error):
    return jsonify(error="database unavailable"), 503


@app.get("/health")
def health():
    r.ping()
    return jsonify(status="ok")


@app.post("/entries")
def add_entry():
    """Called by the camera when a vehicle enters the lot."""
    data = request.get_json(silent=True) or {}
    plate = data.get("plate")

    if not isinstance(plate, str) or not plate.strip():
        return jsonify(error="'plate' is required"), 400

    plate = plate.strip().upper()
    if len(plate) > 15:
        return jsonify(error="plate is too long"), 400

    entered_at = int(time.time())
    # nx=True: only add if the plate is not already in the lot
    added = r.zadd(PARKED_KEY, {plate: entered_at}, nx=True)
    if added == 0:
        return jsonify(error="vehicle is already in the lot", plate=plate), 409

    r.incr(TOTAL_KEY)
    return jsonify(plate=plate, entered_at=entered_at), 201


@app.get("/entries")
def list_entries():
    """Called by the dashboard: vehicles currently in the lot, newest first."""
    rows = r.zrevrange(PARKED_KEY, 0, -1, withscores=True)
    entries = [{"plate": plate, "entered_at": int(score)} for plate, score in rows]
    return jsonify(
        count=len(entries),
        total_entries=int(r.get(TOTAL_KEY) or 0),
        entries=entries,
    )


@app.delete("/entries/<path:plate>")
def release_entry(plate):
    """Release a vehicle: remove it from the lot and report how long it stayed."""
    plate = plate.strip().upper()

    entered_at = r.zscore(PARKED_KEY, plate)
    # zrem returns how many members it removed (0 if someone else released it first)
    if entered_at is None or r.zrem(PARKED_KEY, plate) == 0:
        return jsonify(error="vehicle is not in the lot", plate=plate), 404

    entered_at = int(entered_at)
    released_at = int(time.time())
    return jsonify(
        plate=plate,
        entered_at=entered_at,
        released_at=released_at,
        duration_seconds=released_at - entered_at,
    )
