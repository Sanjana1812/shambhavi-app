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


# =====================================================================
# Shared app data: every phone reads and writes the same records.
# =====================================================================
from fastapi import Query
from psycopg.types.json import Jsonb

KINDS = ("order", "payment", "ledger", "customer", "agent", "staff", "cash", "note",
         "creditRequest", "godown", "stock", "minlevel")
# Orders first, so the money checks on customers can see what this batch did to orders.
KIND_ORDER = {k: i for i, k in enumerate(("order", "customer", "payment", "ledger", "cash", "stock", "minlevel",
                                          "creditRequest", "note", "godown", "staff", "agent"))}
PER_KG = {"rnr-raw": 52, "rnr-steam": 56, "sona-raw": 62, "sona-steam": 66, "basmati": 128}
EARLY = ("Order Placed", "Pending Approval")


def price_of(product_id: str, kg: int) -> int:
    factor = 1 if kg == 5 else 0.98 if kg == 10 else 0.95
    x = PER_KG[product_id] * kg * factor / 5
    return int(x + 0.5 if x >= 0 else x - 0.5) * 5  # same rounding as the app (Math.round)


def order_total(o: dict) -> float:
    return sum(l["price"] * l["qty"] for l in o.get("lines", []))


def deny(msg: str):
    raise HTTPException(403, msg)


def same(a: dict, b: dict, fields) -> bool:
    return all(a.get(f) == b.get(f) for f in fields)


def my_godown(user) -> str | None:
    return user["godown_id"]


def visible_sql(user) -> tuple[str, list]:
    """Which records each person may see."""
    r, me, g = user["role"], user["id"], user["godown_id"]
    if r == "admin":
        return "true", []
    if r == "customer":
        return ("(kind='customer' and id=%s) or (kind in ('order','payment','ledger','creditRequest') and data->>'customerId'=%s)"
                " or (kind='note' and data->>'to'='customer' and data->>'toId'=%s) or kind in ('godown','staff')"
                " or (kind='agent' and id=(select data->>'agentId' from records where kind='customer' and id=%s))",
                [me, me, me, me])
    if r == "agent":
        return ("(kind='customer' and data->>'agentId'=%s) or (kind='agent' and id=%s) or kind='godown'"
                " or (kind='order' and data->>'customerId' in (select id from records where kind='customer' and data->>'agentId'=%s))"
                " or (kind='note' and data->>'to'='agent' and data->>'toId'=%s)", [me, me, me, me])
    if r == "godown":
        return ("kind in ('customer','staff','godown','agent') or (kind in ('order','stock','minlevel') and data->>'godownId'=%s)"
                " or (kind='note' and data->>'to'='godown' and data->>'toId'=%s)", [g or "-", g or "-"])
    if r == "delivery":
        return ("kind in ('customer','staff','godown') or (kind='order' and data->>'deliveryId'=%s)"
                " or (kind='cash' and data->>'deliveryId'=%s) or (kind='note' and data->>'to'='delivery' and data->>'toId'=%s)",
                [me, me, me])
    return "false", []


@app.get("/api/data")
def read_data(since: int = Query(0, ge=0), me=Depends(current_user)):
    where, params = visible_sql(me)
    with db() as conn:
        top = conn.execute("select coalesce(max(rev), 0) as r from records").fetchone()["r"]
        rows = conn.execute(
            f"select kind, id, data, deleted, rev from records where rev > %s and ({where}) order by rev",
            [since, *params],
        ).fetchall()
    return {"rev": top, "items": [{"kind": x["kind"], "id": x["id"], "data": x["data"], "deleted": x["deleted"]} for x in rows]}


class Change(BaseModel):
    kind: str
    id: str = Field(min_length=1, max_length=120)
    data: dict | None = None
    deleted: bool = False


class Push(BaseModel):
    changes: list[Change] = Field(max_length=300)


def get_rec(conn, kind, id_):
    row = conn.execute("select data, deleted from records where kind=%s and id=%s for update", (kind, id_)).fetchone()
    return None if not row or row["deleted"] else row["data"]


def check_order(conn, user, old, new, ctx):
    r, me = user["role"], user["id"]
    if r == "customer":
        if old is None:
            cust = get_rec(conn, "customer", me)
            if not cust or cust.get("approval") != "Approved" or cust.get("status") != "Active":
                deny("Your account cannot place orders right now.")
            if new.get("customerId") != me or new.get("godownId") != cust.get("godownId"):
                deny("Order details do not match your account.")
            lines = new.get("lines") or []
            if not lines:
                deny("The order is empty.")
            for l in lines:
                if l.get("productId") not in PER_KG or l.get("kg") not in (5, 10, 26) or not isinstance(l.get("qty"), int) or not 1 <= l["qty"] <= 500:
                    deny("The order has an unknown rice, bag size or quantity.")
                if l.get("price") != price_of(l["productId"], l["kg"]):
                    deny("Prices have changed. Please open the cart again.")
            method, total = new.get("method"), order_total(new)
            if method not in ("advance", "cod", "credit"):
                deny("Unknown payment method.")
            if method == "credit" and not cust.get("creditLimit"):
                deny("Your account has no credit.")
            over = method == "credit" and cust.get("outstanding", 0) + total > cust.get("creditLimit", 0)
            if new.get("status") != ("Pending Approval" if over else "Order Placed"):
                deny("Order status is not right for your credit limit.")
            if new.get("invoiceNo") or new.get("deliveryId") or (new.get("charged") and over):
                deny("A new order cannot have a bill or delivery yet.")
            n = re.fullmatch(r"SO-(\d+)", new.get("orderNo", ""))
            top = conn.execute("select value from counters where name='order'").fetchone()["value"]
            if not n or int(n.group(1)) > top or conn.execute(
                    "select 1 from records where kind='order' and data->>'orderNo'=%s", (new["orderNo"],)).fetchone():
                deny("Order number is not valid. Please try again.")
        else:
            if old.get("customerId") != me or old.get("status") not in EARLY or new.get("status") != "Cancelled" \
                    or not same(old, new, ("customerId", "lines", "method", "godownId", "orderNo")):
                deny("You can only cancel an order before the godown starts on it.")
    elif r == "godown":
        g = my_godown(user)
        if old is None or old.get("godownId") != g or new.get("godownId") != g \
                or not same(old, new, ("customerId", "lines", "method", "orderNo")):
            deny("This order belongs to another godown.")
        if new.get("invoiceNo") and new.get("invoiceNo") != old.get("invoiceNo"):
            m = re.fullmatch(r"INV/\d{4}-\d{2}/(\d{5})", new["invoiceNo"])
            top = conn.execute("select value from counters where name='invoice'").fetchone()["value"]
            if old.get("invoiceNo") or not m or int(m.group(1)) > top or conn.execute(
                    "select 1 from records where kind='order' and data->>'invoiceNo'=%s", (new["invoiceNo"],)).fetchone():
                deny("Bill number is not valid. Please try again.")
    elif r == "delivery":
        if old is None or old.get("deliveryId") != me or new.get("deliveryId") not in (me, None) \
                or not same(old, new, ("customerId", "lines", "method", "orderNo", "godownId", "invoiceNo")):
            deny("This delivery is not given to you.")
    else:
        deny("You cannot change orders.")
    # money effects this batch is allowed to make on the customer's dues
    total = order_total(new)
    d = ctx.setdefault(new.get("customerId"), 0)
    if new.get("charged") and not (old or {}).get("charged"):
        d += total
    if (old or {}).get("charged") and not new.get("charged"):
        d -= total
    if new.get("method") == "cod" and new.get("proof") and not (old or {}).get("proof"):
        d += max(0, total - (new["proof"].get("received") or 0))
    ctx[new.get("customerId")] = d


def check_customer(conn, user, old, new, ctx):
    r, me = user["role"], user["id"]
    if r == "agent":
        if old is not None or new.get("agentId") != me or new.get("approval") != "Pending" or new.get("creditLimit"):
            deny("Agents can only add new shops for approval.")
        if conn.execute("select 1 from records where kind='customer' and data->>'code'=%s", (new.get("code"),)).fetchone():
            deny("Customer number already used. Please try again.")
        return
    if old is None:
        deny("Only an agent or the admin can add a shop.")
    delta = (new.get("outstanding") or 0) - (old.get("outstanding") or 0)
    allowed = ctx.get(new.get("id") or old.get("id"), 0)
    if abs(delta - allowed) > 0.5:
        deny("Dues can only change through an order or a payment.")
    if r == "customer" and old.get("id") == me:
        if not same(old, new, ("creditLimit", "approval", "status", "godownId", "agentId", "code", "phone", "name", "rejectReason")):
            deny("Only the admin can change these account details.")
    elif r == "delivery":
        changed = {k for k in set(old) | set(new) if old.get(k) != new.get(k)} - {"outstanding"}
        if changed:
            deny("Delivery can only add an unpaid balance.")
    else:
        deny("You cannot change this shop.")


def check_insert_only(old, msg):
    if old is not None:
        deny(msg)


def check(conn, user, ch: Change, old, ctx):
    r, me, k, new = user["role"], user["id"], ch.kind, ch.data or {}
    if r == "admin":
        return
    if ch.deleted:
        deny("Only the admin can delete.")
    if k == "order":
        return check_order(conn, user, old, new, ctx)
    if k == "customer":
        return check_customer(conn, user, old, new, ctx)
    if k == "note":
        if old is None:
            return
        mine = old.get("to") == r and (old.get("toId") == (user["godown_id"] if r == "godown" else me))
        if not mine or {x for x in set(old) | set(new) if old.get(x) != new.get(x)} - {"read"}:
            deny("You can only mark your own messages as read.")
        return
    if k in ("payment", "ledger"):
        check_insert_only(old, "Payments cannot be changed.")
        if r == "customer" and new.get("customerId") == me:
            return
        if r == "delivery" and conn.execute(
                "select 1 from records where kind='order' and data->>'deliveryId'=%s and data->>'customerId'=%s",
                (me, new.get("customerId"))).fetchone():
            return
        deny("You cannot record this payment.")
    if k == "cash":
        check_insert_only(old, "A cash hand-over cannot be changed.")
        if r == "delivery" and new.get("deliveryId") == me and new.get("status") == "Submitted":
            return
        deny("You cannot record this cash.")
    if k == "creditRequest":
        check_insert_only(old, "Only the admin can answer a credit request.")
        if r == "customer" and new.get("customerId") == me and new.get("status") == "Pending":
            return
        deny("You cannot ask for credit for this shop.")
    if k == "stock":
        check_insert_only(old, "Stock records cannot be changed.")
        if r == "godown" and new.get("godownId") == user["godown_id"] and new.get("kind") in ("Packed", "Received", "Adjusted") \
                and isinstance(new.get("qty"), int):
            return
        deny("You can only change your own godown's stock.")
    if k == "minlevel":
        if r == "godown" and new.get("godownId") == user["godown_id"]:
            return
        deny("You can only change your own godown's stock levels.")
    deny("Only the admin can change this.")


def sync_login_user(conn, kind, data, deleted):
    """Who may log in follows the shop, staff and agent records."""
    if kind == "customer":
        status = {"Pending": "pending", "Rejected": "rejected"}.get(data.get("approval"), "active" if data.get("status") == "Active" else "hold")
        row = (data["id"], "customer", data.get("phone"), None, data.get("name") or data.get("owner") or "Shop", data.get("godownId"), status)
    elif kind == "staff":
        row = (data["id"], data.get("role"), data.get("phone"), None, data.get("name"), data.get("godownId"),
               "off" if data.get("active") is False else "active")
    elif kind == "agent":
        row = (data["id"], "agent", data.get("phone"), data["id"], data.get("name"), None, "active" if data.get("active") else "off")
    else:
        return
    rid, role, phone, login_id, name, gid, status = row
    if deleted:
        status = "off"
    phone = re.sub(r"\D", "", phone or "")[-10:] or None
    if phone and not re.fullmatch(r"[6-9]\d{9}", phone):
        raise HTTPException(400, f"{name}: the phone number must be 10 digits")
    try:
        with conn.transaction():
            conn.execute(
                "insert into users (id, role, phone, login_id, name, godown_id, status) values (%s,%s,%s,%s,%s,%s,%s) "
                "on conflict (id) do update set role=excluded.role, phone=excluded.phone, login_id=excluded.login_id, "
                "name=excluded.name, godown_id=excluded.godown_id, status=excluded.status, updated_at=now()",
                (rid, role, phone, login_id, name, gid, status))
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, f"The number {phone} is already used by another person.")
    if status in ("off", "rejected"):
        conn.execute("update sessions set revoked_at=now() where user_id=%s and revoked_at is null", (rid,))


@app.post("/api/data/push")
def push_data(body: Push, me=Depends(current_user)):
    for ch in body.changes:
        if ch.kind not in KINDS or (not ch.deleted and not isinstance(ch.data, dict)):
            raise HTTPException(400, f"Bad record {ch.kind}/{ch.id}")
        if ch.data is not None and ch.kind != "minlevel" and ch.data.get("id", ch.id) != ch.id:
            raise HTTPException(400, "Record id does not match")
    with db() as conn:
        conn.execute("select pg_advisory_xact_lock(4242)")  # one save at a time, so the change feed never skips
        ctx: dict = {}
        for ch in sorted(body.changes, key=lambda c: KIND_ORDER[c.kind]):
            old = get_rec(conn, ch.kind, ch.id)
            if old is None and ch.deleted:
                continue
            check(conn, me, ch, old, ctx)
            data = ch.data if ch.data is not None else (old or {})
            conn.execute(
                "insert into records (kind, id, data, deleted, updated_by) values (%s,%s,%s,%s,%s) "
                "on conflict (kind, id) do update set data=excluded.data, deleted=excluded.deleted, "
                "rev=nextval('records_rev'), updated_at=now(), updated_by=excluded.updated_by",
                (ch.kind, ch.id, Jsonb(data), ch.deleted, me["id"]))
            sync_login_user(conn, ch.kind, data, ch.deleted)
        top = conn.execute("select coalesce(max(rev), 0) as r from records").fetchone()["r"]
    return {"ok": True, "rev": top}


NEXT_ROLES = {"order": ("customer",), "invoice": ("godown",), "customer": ("agent",), "godown": ()}


@app.post("/api/next/{name}")
def next_number(name: str, me=Depends(current_user)):
    """Order, bill, shop and godown numbers come from here, so two phones never use the same one."""
    if name not in NEXT_ROLES or (me["role"] != "admin" and me["role"] not in NEXT_ROLES[name]):
        raise HTTPException(403, "Not allowed")
    with db() as conn:
        v = conn.execute("update counters set value = value + 1 where name=%s returning value", (name,)).fetchone()["value"]
    return {"value": v}
