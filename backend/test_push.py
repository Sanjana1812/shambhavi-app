"""Right phones get each notification (Firebase is faked). Run on a freshly seeded test database."""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))
import index
from fastapi.testclient import TestClient
c = TestClient(index.app); res = []
def ok(cond, msg): res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + msg)
sent = []
class FakeResp:
    def read(self): return b'{}'
def fake_urlopen(req, timeout=0):
    m = json.loads(req.data)['message']
    if m['token'] == 'dead-token-000':
        raise index._urlerr.HTTPError(req.full_url, 404, 'gone', {}, __import__('io').BytesIO(b'{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}'))
    sent.append((m['token'], m['notification']['title'])); return FakeResp()
index._fcm_auth = lambda: ('fake-access', 'shambhavi-test')
index._urlreq.urlopen = fake_urlopen
def login(role, ident):
    code = c.post('/api/auth/request-otp', json={'role': role, 'identifier': ident}).json()['test_code']
    return {'Authorization': 'Bearer ' + c.post('/api/auth/verify-otp', json={'role': role, 'identifier': ident, 'code': code}).json()['token']}
shop, gd1, gd2, admin, ravi = login('customer', '9848012345'), login('godown', '9845011111'), login('godown', '9845044444'), login('admin', '9845000000'), login('delivery', '9845022222')
for h, t in ((gd1, 'gd1-token-111'), (gd2, 'gd2-token-222'), (admin, 'admin-token-333'), (ravi, 'ravi-token-444'), (shop, 'dead-token-000')):
    ok(c.post('/api/push/register', headers=h, json={'token': t}).status_code == 200, f'phone registered {t[:3]}')
n = c.post('/api/next/order', headers=shop).json()['value']
order = {'id': f'o{n}', 'orderNo': f'SO-{n}', 'customerId': 'c1', 'placedAt': 'x', 'lines': [{'productId': 'sona-raw', 'kg': 26, 'qty': 1, 'price': 1530}],
         'method': 'cod', 'status': 'Order Placed', 'payStatus': 'Unpaid', 'address': 'x', 'godownId': 'g1', 'timeline': []}
notes = [{'id': 'n1', 'to': 'admin', 'title': 'New order SO-%d' % n, 'body': 'x', 'at': 'x', 'read': False, 'icon': 'x'},
         {'id': 'n2', 'to': 'godown', 'toId': 'g1', 'title': 'Pack SO-%d' % n, 'body': 'x', 'at': 'x', 'read': False, 'icon': 'x'}]
r = c.post('/api/data/push', headers=shop, json={'changes': [{'kind': 'order', 'id': order['id'], 'data': order}] + [{'kind': 'note', 'id': x['id'], 'data': x} for x in notes]})
ok(r.status_code == 200, 'order with notifications saved')
toks = {t for t, _ in sent}
ok('admin-token-333' in toks, 'admin phone rang'); ok('gd1-token-111' in toks, 'GD001 phone rang')
ok('gd2-token-222' not in toks, 'GD002 phone did not ring'); ok('ravi-token-444' not in toks, 'delivery phone did not ring yet')
sent.clear()
r = c.post('/api/data/push', headers=gd1, json={'changes': [{'kind': 'note', 'id': 'n3', 'data': {'id': 'n3', 'to': 'customer', 'toId': 'c1', 'title': 'Packed', 'body': 'x', 'at': 'x', 'read': False, 'icon': 'x'}}]})
with index.db() as conn:
    a = conn.execute("select active from push_tokens where token='dead-token-000'").fetchone()['active']
ok(a is False, 'a phone that uninstalled the app is switched off')
sent.clear()
r = c.post('/api/data/push', headers=gd1, json={'changes': [{'kind': 'note', 'id': 'n1', 'data': {**notes[0], 'read': True}}]})
ok(not sent, 'marking a message read does not ring again')
c.post('/api/push/unregister', headers=ravi, json={'token': 'ravi-token-444'})
c.post('/api/data/push', headers=gd1, json={'changes': [{'kind': 'note', 'id': 'n4', 'data': {'id': 'n4', 'to': 'delivery', 'toId': 'a1', 'title': 'Pick up', 'body': 'x', 'at': 'x', 'read': False, 'icon': 'x'}}]})
ok(not any(t == 'ravi-token-444' for t, _ in sent), 'after logout the phone gets no messages')
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
