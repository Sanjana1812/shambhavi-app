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
ROLE_ORDER = {"admin": 0, "godown": 1, "delivery": 2, "agent": 3, "customer": 4}


@app.get("/api/test-logins")
def test_logins():
    """Only while testing: everyone who can log in, for the one-tap test login buttons. Off when going live."""
    if not test_mode():
        raise HTTPException(404, "Not available")
    with db() as conn:
        rows = conn.execute("select id, role, phone, login_id, name, godown_id from users where status in ('active','hold')").fetchall()
        codes = {r["id"]: r["data"].get("code") for r in conn.execute("select id, data from records where kind='godown' and not deleted").fetchall()}
    out = [{"id": r["id"], "role": r["role"], "name": r["name"], "identifier": r["login_id"] if r["role"] == "agent" and r["login_id"] else r["phone"],
            "godown": codes.get(r["godown_id"])} for r in rows if (r["phone"] or r["login_id"])]
    out.sort(key=lambda u: (ROLE_ORDER.get(u["role"], 9), u["godown"] or "", u["name"]))
    return {"users": out}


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
        if test_mode():
            recent = []  # while testing, switching people back and forth is never blocked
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
        new_notes: list = []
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
            if ch.kind == "note" and old is None and not ch.deleted:
                new_notes.append(data)
        top = conn.execute("select coalesce(max(rev), 0) as r from records").fetchone()["r"]
    if new_notes:
        send_push(new_notes)  # after saving, so a slow phone network never blocks the save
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


# =====================================================================
# PDF bill (tax invoice)
# =====================================================================
from fastapi.responses import Response

BUSINESS = {
    "name": "Shambhavi Trading",
    "address": os.environ.get("BIZ_ADDRESS", "Mysuru, Karnataka"),
    "phone": os.environ.get("BIZ_PHONE", ""),
    "gstin": os.environ.get("BIZ_GSTIN", "29XXXXX0000X1Z0"),  # placeholder until the real GSTIN is set
}
PRODUCT_NAMES = {"rnr-raw": "RNR Raw Rice", "rnr-steam": "RNR Steam Rice", "sona-raw": "Sona Raw Rice",
                 "sona-steam": "Sona Steam Rice", "basmati": "Classic Basmati"}
PAY_LABEL = {"advance": "Paid online (advance)", "cod": "Cash on Delivery", "credit": "Credit (pay later)"}
FONTS = os.path.join(os.path.dirname(__file__), "fonts")


def gst_rate(kg: int) -> float:
    return 0.05 if kg <= 25 else 0.0  # packed rice up to 25 kg: 5% GST; a 26 kg pack: nil


def inr(x: float) -> str:
    """Indian grouping: 1,23,456.00"""
    neg, x = x < 0, abs(round(x, 2))
    whole, paise = divmod(round(x * 100), 100)
    s = str(whole)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:]); head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return ("-" if neg else "") + f"₹{s}.{paise:02d}"


_ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
         "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]


def _two(n):
    return _ONES[n] if n < 20 else _TENS[n // 10] + (" " + _ONES[n % 10] if n % 10 else "")


def _three(n):
    return (_ONES[n // 100] + " Hundred" + (" " + _two(n % 100) if n % 100 else "")) if n >= 100 else _two(n)


def in_words(amount: float) -> str:
    rupees, paise = divmod(round(amount * 100), 100)
    if rupees == 0:
        words = "Zero"
    else:
        parts, n = [], rupees
        for unit, size in (("Crore", 10_000_000), ("Lakh", 100_000), ("Thousand", 1000)):
            if n >= size:
                parts.append(_three(n // size) if unit != "Crore" else in_words(n // size).replace("Rupees ", "").replace(" Only", ""))
                parts[-1] += " " + unit
                n %= size
        if n:
            parts.append(_three(n))
        words = " ".join(parts)
    out = "Rupees " + words
    if paise:
        out += " and " + _two(paise) + " Paise"
    return out + " Only"


def make_bill_pdf(order: dict, cust: dict) -> bytes:
    from fpdf import FPDF
    MAROON, GOLD, INK, MUTE, LINE, CREAM = (42, 8, 8), (184, 146, 63), (42, 8, 8), (106, 74, 68), (216, 192, 154), (250, 244, 235)
    pdf = FPDF(format="A4", unit="mm")
    pdf.set_auto_page_break(True, margin=18)
    pdf.add_font("Poppins", "", os.path.join(FONTS, "Poppins_400Regular.ttf"))
    pdf.add_font("Poppins", "B", os.path.join(FONTS, "Poppins_600SemiBold.ttf"))
    pdf.add_font("Playfair", "", os.path.join(FONTS, "PlayfairDisplay_700Bold.ttf"))
    pdf.add_font("Jost", "", os.path.join(FONTS, "Jost_600SemiBold.ttf"))
    pdf.set_title(f"Shambhavi bill {order.get('invoiceNo', '')}")
    pdf.set_author("Shambhavi Trading")
    pdf.add_page()
    W = pdf.w - 30  # 15 mm margins
    L = 15

    # top band
    pdf.set_fill_color(*MAROON); pdf.rect(0, 0, pdf.w, 6, "F")
    pdf.set_fill_color(*GOLD); pdf.rect(0, 6, pdf.w, 0.8, "F")

    # business
    pdf.set_xy(L, 16)
    pdf.set_font("Playfair", size=24); pdf.set_text_color(*MAROON); pdf.cell(pdf.get_string_width("Shambhavi") + 0.5, 10, "Shambhavi", new_x="END")
    pdf.set_text_color(*GOLD); pdf.cell(0, 10, ".", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(L); pdf.set_font("Poppins", size=9); pdf.set_text_color(*MUTE)
    pdf.cell(0, 5, BUSINESS["name"] + " · " + BUSINESS["address"], new_x="LMARGIN", new_y="NEXT")
    if BUSINESS["phone"]:
        pdf.set_x(L); pdf.cell(0, 5, "Phone: " + BUSINESS["phone"], new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(L); pdf.cell(0, 5, "GSTIN: " + BUSINESS["gstin"], new_x="LMARGIN", new_y="NEXT")

    # invoice box (right)
    packed = next((t.get("at") for t in order.get("timeline", []) if t.get("status") == "Packed"), None) or order.get("placedAt", "")
    try:
        d = datetime.fromisoformat(packed.replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=5, minutes=30)))
        bill_date = d.strftime("%d %b %Y")
    except Exception:
        bill_date = packed[:10]
    pdf.set_xy(L + W - 70, 16)
    pdf.set_font("Jost", size=10); pdf.set_text_color(*GOLD); pdf.cell(70, 6, "T A X   I N V O I C E", align="R", new_x="LEFT", new_y="NEXT")
    pdf.set_x(L + W - 70); pdf.set_font("Poppins", "B", size=11); pdf.set_text_color(*INK)
    pdf.cell(70, 6, order.get("invoiceNo") or "Not billed yet", align="R", new_x="LEFT", new_y="NEXT")
    pdf.set_x(L + W - 70); pdf.set_font("Poppins", size=9); pdf.set_text_color(*MUTE)
    pdf.cell(70, 5, f"Date: {bill_date}", align="R", new_x="LEFT", new_y="NEXT")
    pdf.set_x(L + W - 70); pdf.cell(70, 5, f"Order: {order.get('orderNo', '')}", align="R", new_x="LMARGIN", new_y="NEXT")

    # bill to
    y = max(pdf.get_y(), 44) + 4
    pdf.set_draw_color(*LINE); pdf.line(L, y, L + W, y)
    pdf.set_xy(L, y + 4)
    pdf.set_font("Jost", size=8.5); pdf.set_text_color(*GOLD); pdf.cell(0, 5, "B I L L   T O", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(L); pdf.set_font("Poppins", "B", size=11.5); pdf.set_text_color(*INK); pdf.cell(0, 6, cust.get("name", ""), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Poppins", size=9); pdf.set_text_color(*MUTE)
    for line in (f"{cust.get('owner', '')} · {cust.get('phone', '')}", f"Customer {cust.get('code', '')}" + (f" · GSTIN {cust['gstin']}" if cust.get("gstin") else ""),
                 order.get("address") or cust.get("address", "")):
        pdf.set_x(L); pdf.multi_cell(W * 0.7, 5, line, new_x="LMARGIN", new_y="NEXT")

    # items table
    y = pdf.get_y() + 6
    cols = [("#", 8, "L"), ("Item", 62, "L"), ("HSN", 16, "L"), ("Bags", 16, "R"), ("Rate", 24, "R"), ("GST", 14, "R"), ("Amount", W - 140, "R")]
    pdf.set_xy(L, y); pdf.set_fill_color(*CREAM); pdf.set_font("Jost", size=9); pdf.set_text_color(*MUTE)
    for name, w, a in cols:
        pdf.cell(w, 8, name.upper(), align=a, fill=True)
    pdf.ln(8)
    total = taxable = tax5 = 0.0
    pdf.set_font("Poppins", size=9.5); pdf.set_text_color(*INK)
    for i, l in enumerate(order.get("lines", []), 1):
        amt = l["price"] * l["qty"]; r = gst_rate(l["kg"]); tv = amt / (1 + r)
        total += amt; taxable += tv; tax5 += amt - tv
        vals = [str(i), f"{PRODUCT_NAMES.get(l['productId'], l['productId'])} · {l['kg']} kg bag", "1006", str(l["qty"]), inr(l["price"]), f"{int(r * 100)}%", inr(amt)]
        pdf.set_x(L)
        for (name, w, a), v in zip(cols, vals):
            pdf.cell(w, 8, v, align=a)
        pdf.ln(8)
        pdf.set_draw_color(*LINE); pdf.line(L, pdf.get_y(), L + W, pdf.get_y())

    # totals
    pdf.ln(3)
    def row(k, v, bold=False, big=False):
        pdf.set_x(L + W - 80)
        pdf.set_font("Poppins", "B" if bold else "", size=12 if big else 9.5)
        pdf.set_text_color(*(INK if bold else MUTE)); pdf.cell(45, 7 if big else 6, k)
        pdf.set_text_color(*INK); pdf.cell(35, 7 if big else 6, v, align="R", new_x="LMARGIN", new_y="NEXT")
    row("Taxable value", inr(taxable))
    row("CGST", inr(tax5 / 2))
    row("SGST", inr(tax5 / 2))
    pdf.set_draw_color(*GOLD); pdf.line(L + W - 80, pdf.get_y() + 1, L + W, pdf.get_y() + 1); pdf.ln(3)
    row("Total", inr(total), bold=True, big=True)
    pdf.ln(2)
    pdf.set_x(L); pdf.set_font("Poppins", size=9); pdf.set_text_color(*MUTE)
    pdf.multi_cell(W, 5, f"Amount in words: {in_words(total)}", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(L)
    pay = PAY_LABEL.get(order.get("method"), order.get("method", ""))
    pdf.multi_cell(W, 5, f"Payment: {pay} · {order.get('payStatus', '')}", new_x="LMARGIN", new_y="NEXT")
    pdf.set_x(L); pdf.set_font("Poppins", size=8); pdf.multi_cell(W, 4.5, "Prices include GST. Rice in packs up to 25 kg: 5% GST (2.5% CGST + 2.5% SGST). 26 kg packs: nil.", new_x="LMARGIN", new_y="NEXT")

    # footer
    pdf.set_y(-32)
    pdf.set_draw_color(*GOLD); pdf.line(pdf.w / 2 - 20, pdf.get_y(), pdf.w / 2 + 20, pdf.get_y())
    pdf.ln(3); pdf.set_font("Playfair", size=11); pdf.set_text_color(*MAROON)
    pdf.cell(0, 6, "Thank you for choosing Shambhavi", align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Poppins", size=8); pdf.set_text_color(*MUTE)
    pdf.cell(0, 5, "Perfectly aged rice · This is a computer-made bill and needs no signature.", align="C")
    return bytes(pdf.output())


@app.get("/api/bill/{order_id}")
def bill_pdf(order_id: str, me=Depends(current_user)):
    where, params = visible_sql(me)
    with db() as conn:
        o = conn.execute(f"select data from records where kind='order' and id=%s and not deleted and ({where})", [order_id, *params]).fetchone()
        if not o:
            raise HTTPException(404, "Bill not found, or not yours to open.")
        order = o["data"]
        if not order.get("invoiceNo"):
            raise HTTPException(400, "This order has no bill yet. The bill is made when the godown packs it.")
        c = conn.execute("select data from records where kind='customer' and id=%s", (order.get("customerId"),)).fetchone()
    pdf = make_bill_pdf(order, c["data"] if c else {})
    name = "Shambhavi-" + re.sub(r"[^A-Za-z0-9-]", "-", order["invoiceNo"]) + ".pdf"
    return Response(pdf, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{name}"', "Cache-Control": "private, no-store"})


# =====================================================================
# Phone notifications (Firebase Cloud Messaging, HTTP v1)
# Each new notification in the app also rings the right people's phones.
# Needs the env var FCM_SERVICE_ACCOUNT (the Firebase service-account JSON); without it, nothing is sent.
# =====================================================================
import json as _json
import time as _time
import urllib.request as _urlreq
import urllib.error as _urlerr

_fcm_cache: dict = {}


def _fcm_auth():
    raw = os.environ.get("FCM_SERVICE_ACCOUNT")
    if not raw:
        return None, None
    if _fcm_cache.get("exp", 0) > _time.time() + 60:
        return _fcm_cache["token"], _fcm_cache["project"]
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request as _GReq
    info = _json.loads(raw)
    creds = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/firebase.messaging"])
    creds.refresh(_GReq())
    _fcm_cache.update(token=creds.token, project=info["project_id"],
                      exp=creds.expiry.replace(tzinfo=timezone.utc).timestamp() if creds.expiry else _time.time() + 3000)
    return creds.token, info["project_id"]


def _recipients(conn, note: dict) -> list[str]:
    to, to_id = note.get("to"), note.get("toId")
    if to == "admin":
        rows = conn.execute("select id from users where role='admin' and status='active'").fetchall()
    elif to == "godown":
        rows = conn.execute("select id from users where role='godown' and status='active' and godown_id=%s", (to_id,)).fetchall()
    else:
        rows = conn.execute("select id from users where id=%s and role=%s and status in ('active','hold')", (to_id, to)).fetchall()
    return [r["id"] for r in rows]


def send_push(notes: list[dict]):
    """Best effort: a failed notification never blocks saving."""
    try:
        access, project = _fcm_auth()
    except Exception as e:
        print("push: auth failed", type(e).__name__, flush=True)
        return
    if not access or not notes:
        return
    with db() as conn:
        jobs = []
        for n in notes[:20]:
            ids = _recipients(conn, n)
            if not ids:
                continue
            toks = conn.execute("select token from push_tokens where active and user_id = any(%s)", (ids,)).fetchall()
            jobs += [(t["token"], n) for t in toks]
        dead = []
        for tok, n in jobs[:60]:
            msg = {"message": {
                "token": tok,
                "notification": {"title": n.get("title", "Shambhavi"), "body": n.get("body", "")},
                "android": {"priority": "high", "notification": {"channel_id": "orders", "color": "#2A0808", "sound": "default"}},
                "data": {"noteId": str(n.get("id", "")), "screen": str((n.get("link") or {}).get("screen", "Notifications")),
                         "params": _json.dumps((n.get("link") or {}).get("params") or {})},
            }}
            req = _urlreq.Request(f"https://fcm.googleapis.com/v1/projects/{project}/messages:send",
                                  data=_json.dumps(msg).encode(), method="POST",
                                  headers={"Authorization": f"Bearer {access}", "Content-Type": "application/json"})
            try:
                _urlreq.urlopen(req, timeout=4).read()
            except _urlerr.HTTPError as e:
                body = e.read().decode(errors="ignore")
                if e.code == 404 or "UNREGISTERED" in body or ("INVALID_ARGUMENT" in body and "token" in body.lower()):
                    dead.append(tok)
                else:
                    print("push: send failed", e.code, body[:200], flush=True)
            except Exception as e:
                print("push: send error", type(e).__name__, flush=True)
        if dead:
            conn.execute("update push_tokens set active=false, updated_at=now() where token = any(%s)", (dead,))


class PushToken(BaseModel):
    token: str = Field(min_length=10, max_length=4096)
    platform: str = Field(default="android", max_length=20)


@app.post("/api/push/register")
def push_register(body: PushToken, me=Depends(current_user)):
    with db() as conn:
        conn.execute(
            "insert into push_tokens (token, user_id, platform) values (%s,%s,%s) "
            "on conflict (token) do update set user_id=excluded.user_id, platform=excluded.platform, active=true, updated_at=now()",
            (body.token, me["id"], body.platform))
    return {"ok": True, "enabled": bool(os.environ.get("FCM_SERVICE_ACCOUNT"))}


@app.post("/api/push/unregister")
def push_unregister(body: PushToken, me=Depends(current_user)):
    with db() as conn:
        conn.execute("update push_tokens set active=false, updated_at=now() where token=%s and user_id=%s", (body.token, me["id"]))
    return {"ok": True}
