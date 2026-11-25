"""Checks every OTP rule. Run against a test database:
DATABASE_URL=... OTP_PEPPER=x OTP_TEST_MODE=1 python3 backend/test_auth.py"""
import os, sys
from datetime import timedelta
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))
import index
from fastapi.testclient import TestClient
c = TestClient(index.app)
ok = lambda cond, msg: print(('PASS ' if cond else 'FAIL ') + msg) or bool(cond)
results = []
def ask(role, ident): return c.post('/api/auth/request-otp', json={'role': role, 'identifier': ident})
def verify(role, ident, code): return c.post('/api/auth/verify-otp', json={'role': role, 'identifier': ident, 'code': code})
def age(user_id, seconds):  # pretend codes were made earlier
    with index.db() as conn:
        conn.execute("update otp_codes set created_at = created_at - %s, expires_at = expires_at - %s where user_id = %s",
                     (timedelta(seconds=seconds), timedelta(seconds=seconds), user_id))

r = c.get('/api/health'); results.append(ok(r.status_code == 200, 'health'))
r = ask('admin', '9999999999'); results.append(ok(r.status_code == 404, 'unknown number refused: ' + r.json()['detail']))
r = ask('godown', '9845000000'); results.append(ok(r.status_code == 404, 'admin number refused on Godown door'))
r = ask('admin', '98450 00000'); a = r.json(); results.append(ok(r.status_code == 200 and len(a['test_code']) == 6, f"code sent {a.get('sent_to')}, expires in {a.get('expires_in')}s"))
r = ask('admin', '9845000000'); results.append(ok(r.status_code == 429, 'resend blocked within 30 s: ' + r.json()['detail']))
age('ad', 31)
r = ask('admin', '9845000000'); b = r.json(); results.append(ok(r.status_code == 200 and b['test_code'] != a['test_code'], 'new code is different'))
r = verify('admin', '9845000000', a['test_code']); results.append(ok(r.status_code == 400, 'old code no longer works: ' + r.json()['detail']))
r = verify('admin', '9845000000', '000000' if b['test_code'] != '000000' else '111111'); results.append(ok(r.status_code == 400 and r.json()['tries_left'] == 3, 'wrong code counts down: ' + r.json()['detail']))
r = verify('admin', '9845000000', b['test_code']); tok = r.json().get('token'); results.append(ok(r.status_code == 200 and tok, 'right code logs in'))
r = verify('admin', '9845000000', b['test_code']); results.append(ok(r.status_code == 400, 'code works only once'))
r = c.get('/api/auth/me', headers={'Authorization': 'Bearer ' + tok}); results.append(ok(r.json()['user']['role'] == 'admin', 'token works'))
# expiry
age('s1', 0); r = ask('godown', '9845011111'); g = r.json()['test_code']; age('s1', 301)
r = verify('godown', '9845011111', g); results.append(ok(r.status_code == 400 and 'expired' in r.json()['detail'], 'expired after 5 min: ' + r.json()['detail']))
# 5 wrong tries blocks
age('a1', 0); r = ask('delivery', '9845022222'); d = r.json()['test_code']
wrong = '123456' if d != '123456' else '654321'
for i in range(5): r = verify('delivery', '9845022222', wrong)
r = verify('delivery', '9845022222', d); results.append(ok(r.status_code == 400 and 'Too many' in r.json()['detail'], 'blocked after 5 wrong tries, even the right code'))
# agent by ID
r = ask('agent', 'ag1'); results.append(ok(r.status_code == 200, 'agent can log in by Agent ID'))
# hourly limit
for i in range(4): age('a2', 31); ask('delivery', '9845033333')
age('a2', 31); ask('delivery', '9845033333'); age('a2', 31)
r = ask('delivery', '9845033333'); results.append(ok(r.status_code == 429 and 'hour' in r.json()['detail'], 'max 5 codes an hour'))
# admin approves a new shop, agent adds a pending one
r = c.post('/api/users/sync', headers={'Authorization': 'Bearer ' + tok}, json=[{'id': 'c9', 'role': 'customer', 'phone': '9900112233', 'name': 'Lakshmi Rice Mart', 'status': 'pending'}])
r = ask('customer', '9900112233'); results.append(ok(r.status_code == 403, 'pending shop cannot log in yet'))
c.post('/api/users/sync', headers={'Authorization': 'Bearer ' + tok}, json=[{'id': 'c9', 'role': 'customer', 'phone': '9900112233', 'name': 'Lakshmi Rice Mart', 'status': 'active', 'godown_id': 'g1'}])
r = ask('customer', '9900112233'); results.append(ok(r.status_code == 200, 'approved shop can log in'))
r = c.post('/api/users/sync', json=[]); results.append(ok(r.status_code == 401, 'sync needs login'))
# switched-off staff lose their login
age('a3', 0); x = ask('delivery', '9845055555').json()['test_code']; t3 = verify('delivery', '9845055555', x).json()['token']
c.post('/api/users/sync', headers={'Authorization': 'Bearer ' + tok}, json=[{'id': 'a3', 'role': 'delivery', 'phone': '9845055555', 'name': 'Mahesh', 'godown_id': 'g2', 'status': 'off'}])
r = c.get('/api/auth/me', headers={'Authorization': 'Bearer ' + t3}); results.append(ok(r.status_code == 401, 'switched-off staff logged out'))
r = c.post('/api/users/sync', headers={'Authorization': 'Bearer ' + t3}, json=[]); results.append(ok(r.status_code == 401, 'switched-off staff cannot sync'))
c.post('/api/auth/logout', headers={'Authorization': 'Bearer ' + tok})
r = c.get('/api/auth/me', headers={'Authorization': 'Bearer ' + tok}); results.append(ok(r.status_code == 401, 'logout ends the token'))
with index.db() as conn:
    row = conn.execute("select code_hash from otp_codes limit 1").fetchone()
results.append(ok(len(row['code_hash']) == 64, 'codes stored only as a hash'))
print(f"\n{sum(results)}/{len(results)} passed"); sys.exit(0 if all(results) else 1)
