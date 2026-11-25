"""Shambhavi backend (FastAPI on Vercel).

Login by one-time code (OTP):
- a new random 6-digit code for every login attempt; asking again cancels the old one
- valid for 5 minutes, works once, 5 wrong tries and it is blocked
- 30 seconds before a new code can be asked for, at most 5 codes an hour per person
- codes are stored only as an HMAC (never in plain text)
- a correct code gives a login token (30 days), stored only as a hash

Until real SMS is connected, OTP_TEST_MODE=1 returns the code in the reply so the
app can show it on screen. Turn it off (0) once SMS delivery is plugged in.
"""
import hashlib
import hmac
import os
import re
import secrets
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

import psycopg
from psycopg.rows import dict_row
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

OTP_TTL = timedelta(minutes=5)
RESEND_AFTER = timedelta(seconds=30)
MAX_PER_HOUR = 5
MAX_TRIES = 5
SESSION_TTL = timedelta(days=30)
ROLES = {"admin", "agent", "godown", "delivery", "customer"}

app = FastAPI(title="Shambhavi API", docs_url=None, redoc_url=None, openapi_url=None)


# ---------- helpers ----------
def now() -> datetime:
    return datetime.now(timezone.utc)


def pepper() -> bytes:
    p = os.environ.get("OTP_PEPPER")
    if not p:
        raise HTTPException(500, "Server is not set up (OTP_PEPPER missing)")
    return p.encode()


def code_hash(user_id: str, code: str) -> str:
    return hmac.new(pepper(), f"otp:{user_id}:{code}".encode(), hashlib.sha256).hexdigest()


def token_hash(token: str) -> str:
    return hmac.new(pepper(), f"session:{token}".encode(), hashlib.sha256).hexdigest()


def test_mode() -> bool:
    return os.environ.get("OTP_TEST_MODE", "0") == "1"


@contextmanager
def db():
    urls = [u for u in os.environ.get("DATABASE_URL", "").split() if u]
    if not urls:
        raise HTTPException(500, "Server is not set up (DATABASE_URL missing)")
    last = None
    for url in urls:  # first one that answers
        try:
            conn = psycopg.connect(url, row_factory=dict_row, connect_timeout=8, prepare_threshold=None)
            break
        except psycopg.OperationalError as e:
            last = e
    else:
        raise HTTPException(503, f"Database not reachable: {type(last).__name__}")
    try:
        with conn.transaction():
            yield conn
    finally:
        conn.close()


def mask(phone: str | None) -> str:
    return f"+91 {phone[:2]}xxx xx{phone[-3:]}" if phone else ""


def clean_identifier(role: str, identifier: str) -> tuple[str, str]:
    """Returns (column, value): agents may log in by Agent ID, everyone by 10-digit number."""
    raw = identifier.strip()
    if role == "agent" and re.fullmatch(r"[A-Za-z]{2}\d{1,4}", raw):
        return "login_id", raw.upper()
    digits = re.sub(r"\D", "", raw)[-10:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise HTTPException(400, "Enter a 10-digit mobile number")
    return "phone", digits


def find_user(conn, role: str, identifier: str):
    col, val = clean_identifier(role, identifier)
    user = conn.execute(
        f"select * from users where {col} = %s and role = %s for update", (val, role)
    ).fetchone()
    if not user:
        who = {"customer": "shop", "agent": "agent"}.get(role, "staff member")
        raise HTTPException(404, f"This number is not registered as a {who}. Ask the admin.")
    if user["status"] == "pending":
        raise HTTPException(403, "Your account is waiting for the admin's approval.")
    if user["status"] in ("rejected", "off"):
        raise HTTPException(403, "This account is switched off. Ask the admin.")
    return user


def public_user(u) -> dict:
    return {k: u[k] for k in ("id", "role", "phone", "login_id", "name", "godown_id", "status")}


# ---------- routes ----------
class OtpRequest(BaseModel):
    role: str
    identifier: str = Field(min_length=2, max_length=20)


class OtpVerify(OtpRequest):
    code: str = Field(min_length=6, max_length=6)


@app.get("/api/health")
def health():
    with db() as conn:
        conn.execute("select 1")
    return {"ok": True, "test_mode": test_mode()}


@app.post("/api/auth/request-otp")
def request_otp(body: OtpRequest):
    if body.role not in ROLES:
        raise HTTPException(400, "Unknown role")
    with db() as conn:
        user = find_user(conn, body.role, body.identifier)
        t = now()
        recent = conn.execute(
            "select created_at from otp_codes where user_id = %s and created_at > %s order by created_at desc",
            (user["id"], t - timedelta(hours=1)),
        ).fetchall()
        if recent and t - recent[0]["created_at"] < RESEND_AFTER:
            wait = int((RESEND_AFTER - (t - recent[0]["created_at"])).total_seconds()) + 1
            return JSONResponse({"detail": f"Please wait {wait} seconds before asking again.", "retry_after": wait}, 429)
        if len(recent) >= MAX_PER_HOUR:
            return JSONResponse({"detail": "Too many codes asked for. Try again after an hour.", "retry_after": 3600}, 429)
        last = conn.execute(
            "select code_hash from otp_codes where user_id = %s order by created_at desc limit 1", (user["id"],)
        ).fetchone()
        while True:  # a new code every time, never the same as the last one
            code = f"{secrets.randbelow(1_000_000):06d}"
            if not last or not hmac.compare_digest(last["code_hash"], code_hash(user["id"], code)):
                break
        conn.execute(
            "update otp_codes set replaced_at = %s where user_id = %s and used_at is null and replaced_at is null",
            (t, user["id"]),
        )
        conn.execute(
            "insert into otp_codes (user_id, code_hash, expires_at) values (%s, %s, %s)",
            (user["id"], code_hash(user["id"], code), t + OTP_TTL),
        )
    out = {"ok": True, "sent_to": mask(user["phone"]), "expires_in": int(OTP_TTL.total_seconds()),
           "resend_in": int(RESEND_AFTER.total_seconds())}
    if test_mode():
        out["test_code"] = code
    return out


@app.post("/api/auth/verify-otp")
def verify_otp(body: OtpVerify):
    if body.role not in ROLES or not body.code.isdigit():
        raise HTTPException(400, "Enter the 6-digit code")
    with db() as conn:
        user = find_user(conn, body.role, body.identifier)
        t = now()
        otp = conn.execute(
            "select * from otp_codes where user_id = %s and used_at is null and replaced_at is null "
            "order by created_at desc limit 1 for update",
            (user["id"],),
        ).fetchone()
        if not otp:
            raise HTTPException(400, "No code is active. Tap Resend to get a new code.")
        if otp["expires_at"] <= t:
            raise HTTPException(400, "This code has expired (5 minutes). Tap Resend to get a new code.")
        if otp["attempts"] >= MAX_TRIES:
            raise HTTPException(400, "Too many wrong tries. Tap Resend to get a new code.")
        if not hmac.compare_digest(otp["code_hash"], code_hash(user["id"], body.code)):
            conn.execute("update otp_codes set attempts = attempts + 1 where id = %s", (otp["id"],))
            left = MAX_TRIES - otp["attempts"] - 1
            msg = f"Wrong code. {left} {'try' if left == 1 else 'tries'} left." if left else \
                "Too many wrong tries. Tap Resend to get a new code."
            # commit the attempt count, then report the error
            return JSONResponse({"detail": msg, "tries_left": left}, 400)
        conn.execute("update otp_codes set used_at = %s where id = %s", (t, otp["id"]))
        token = secrets.token_urlsafe(32)
        conn.execute(
            "insert into sessions (token_hash, user_id, expires_at) values (%s, %s, %s)",
            (token_hash(token), user["id"], t + SESSION_TTL),
        )
    return {"ok": True, "token": token, "user": public_user(user)}


def current_user(authorization: str = Header(default="")):
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(401, "Not logged in")
    with db() as conn:
        row = conn.execute(
            "select u.* from sessions s join users u on u.id = s.user_id "
            "where s.token_hash = %s and s.revoked_at is null and s.expires_at > now()",
            (token_hash(token),),
        ).fetchone()
    if not row or row["status"] in ("rejected", "off", "pending"):
        raise HTTPException(401, "Login expired. Please log in again.")
    return row


@app.get("/api/auth/me")
def me(user=Depends(current_user)):
    return {"user": public_user(user)}


@app.post("/api/auth/logout")
def logout(authorization: str = Header(default="")):
    token = authorization.removeprefix("Bearer ").strip()
    if token:
        with db() as conn:
            conn.execute("update sessions set revoked_at = now() where token_hash = %s", (token_hash(token),))
    return {"ok": True}


class UserIn(BaseModel):
    id: str = Field(min_length=1, max_length=40)
    role: str
    phone: str | None = None
    login_id: str | None = None
    name: str = Field(min_length=1, max_length=120)
    godown_id: str | None = None
    status: str = "active"


@app.post("/api/users/sync")
def sync_users(users: list[UserIn], me=Depends(current_user)):
    """Admin adds or updates who may log in. Agents may only add shops, which stay pending."""
    if me["role"] not in ("admin", "agent"):
        raise HTTPException(403, "Only the admin or an agent can do this")
    saved = []
    with db() as conn:
        for u in users[:200]:
            if u.role not in ROLES or u.status not in ("active", "pending", "rejected", "hold", "off"):
                raise HTTPException(400, f"Bad role or status for {u.id}")
            if me["role"] == "agent" and (u.role != "customer" or u.status != "pending"):
                raise HTTPException(403, "Agents can only add new shops for approval")
            if u.id == me["id"] and u.status != "active":
                raise HTTPException(400, "You cannot switch yourself off")
            phone = re.sub(r"\D", "", u.phone or "")[-10:] or None
            if phone and not re.fullmatch(r"[6-9]\d{9}", phone):
                raise HTTPException(400, f"Bad phone number for {u.name}")
            if me["role"] == "agent":
                existing = conn.execute("select id from users where id = %s", (u.id,)).fetchone()
                if existing:
                    raise HTTPException(403, "Agents cannot change an existing account")
            try:
                conn.execute(
                    "insert into users (id, role, phone, login_id, name, godown_id, status) "
                    "values (%(id)s, %(role)s, %(phone)s, %(login_id)s, %(name)s, %(godown_id)s, %(status)s) "
                    "on conflict (id) do update set role = excluded.role, phone = excluded.phone, "
                    "login_id = excluded.login_id, name = excluded.name, godown_id = excluded.godown_id, "
                    "status = excluded.status, updated_at = now()",
                    {**u.model_dump(), "phone": phone, "login_id": (u.login_id or None)},
                )
            except psycopg.errors.UniqueViolation:
                raise HTTPException(409, f"The number {phone} is already used by another account")
            if u.status in ("rejected", "off"):
                conn.execute("update sessions set revoked_at = now() where user_id = %s and revoked_at is null", (u.id,))
            saved.append(u.id)
    return {"ok": True, "saved": saved}
