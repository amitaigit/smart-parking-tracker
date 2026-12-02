import math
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

# Pricing, set from docker-compose.yml
HOURLY_RATE = float(os.environ.get("HOURLY_RATE", "10"))
BILLING_STEP_MINUTES = max(1, int(os.environ.get("BILLING_STEP_MINUTES", "60")))


def calculate_fee(duration_seconds):
    """Charge per started billing step (default: per started hour), minimum one step."""
    steps = max(1, math.ceil(duration_seconds / (BILLING_STEP_MINUTES * 60)))
    return round(steps * HOURLY_RATE * BILLING_STEP_MINUTES / 60, 2)


def build_entry(plate, entered_at, now):
    duration = max(0, now - entered_at)
    return {
        "plate": plate,
        "entered_at": entered_at,
        "duration_seconds": duration,
        "fee": calculate_fee(duration),
    }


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
    return jsonify(build_entry(plate, entered_at, entered_at)), 201


@app.get("/entries")
def list_entries():
    """Called by the dashboard: vehicles currently in the lot, newest first, with running fees."""
    now = int(time.time())
    rows = r.zrevrange(PARKED_KEY, 0, -1, withscores=True)
    entries = [build_entry(plate, int(score), now) for plate, score in rows]
    return jsonify(
        count=len(entries),
        total_entries=int(r.get(TOTAL_KEY) or 0),
        hourly_rate=HOURLY_RATE,
        billing_step_minutes=BILLING_STEP_MINUTES,
        entries=entries,
    )


@app.delete("/entries/<path:plate>")
def release_entry(plate):
    """Release a vehicle: remove it from the lot and return its stay and final fee."""
    plate = plate.strip().upper()

    entered_at = r.zscore(PARKED_KEY, plate)
    # zrem returns how many members it removed (0 if someone else released it first)
    if entered_at is None or r.zrem(PARKED_KEY, plate) == 0:
        return jsonify(error="vehicle is not in the lot", plate=plate), 404

    now = int(time.time())
    return jsonify(**build_entry(plate, int(entered_at), now), released_at=now)
