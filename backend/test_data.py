"""Server refuses tampering. Run on a freshly seeded test database:
DATABASE_URL=... OTP_PEPPER=x OTP_TEST_MODE=1 python3 backend/test_data.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))
import index
from fastapi.testclient import TestClient
c = TestClient(index.app)
res = []
def ok(cond, msg): res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + msg)
def login(role, ident):
    code = c.post('/api/auth/request-otp', json={'role': role, 'identifier': ident}).json()['test_code']
    return {'Authorization': 'Bearer ' + c.post('/api/auth/verify-otp', json={'role': role, 'identifier': ident, 'code': code}).json()['token']}
def push(h, *changes): return c.post('/api/data/push', headers=h, json={'changes': list(changes)})
def get(h, since=0): return c.get(f'/api/data?since={since}', headers=h).json()
def rec(kind, id_):
    with index.db() as conn:
        r = conn.execute("select data from records where kind=%s and id=%s", (kind, id_)).fetchone()
    return r and r['data']

shop, gd1, gd2, ravi, kiran, agent = login('customer', '9848012345'), login('godown', '9845011111'), login('godown', '9845044444'), login('delivery', '9845022222'), login('delivery', '9845033333'), login('agent', 'AG1')
n = c.post('/api/next/order', headers=shop).json()['value']
line = {'productId': 'sona-raw', 'kg': 26, 'qty': 1, 'price': 1530}
order = {'id': f'o{n}', 'orderNo': f'SO-{n}', 'customerId': 'c1', 'placedAt': '2026-11-25T10:00:00Z', 'lines': [line], 'method': 'cod',
         'status': 'Order Placed', 'payStatus': 'Unpaid', 'address': 'x', 'godownId': 'g1', 'timeline': []}
r = push(shop, {'kind': 'order', 'id': order['id'], 'data': {**order, 'lines': [{**line, 'price': 10}]}}); ok(r.status_code == 403, 'cheap price refused: ' + r.json()['detail'])
r = push(shop, {'kind': 'order', 'id': order['id'], 'data': {**order, 'customerId': 'c9'}}); ok(r.status_code == 403, 'order for another shop refused')
r = push(shop, {'kind': 'order', 'id': 'o99999', 'data': {**order, 'id': 'o99999', 'orderNo': 'SO-99999'}}); ok(r.status_code == 403, 'made-up order number refused')
big = {**order, 'method': 'credit', 'lines': [{**line, 'qty': 40}], 'charged': True}
r = push(shop, {'kind': 'order', 'id': order['id'], 'data': big}); ok(r.status_code == 403, 'credit over limit without admin approval refused')
r = push(shop, {'kind': 'order', 'id': order['id'], 'data': order}); ok(r.status_code == 200, 'good order accepted')
r = push(shop, {'kind': 'order', 'id': order['id'], 'data': order}); ok(r.status_code == 403, 'same order number cannot be used twice')
r = push(shop, {'kind': 'customer', 'id': 'c1', 'data': {**rec('customer', 'c1'), 'creditLimit': 999999}}); ok(r.status_code == 403, 'shop cannot raise its own credit limit')
r = push(shop, {'kind': 'customer', 'id': 'c1', 'data': {**rec('customer', 'c1'), 'outstanding': -5000}}); ok(r.status_code == 403, 'shop cannot lower its own dues')
r = push(gd2, {'kind': 'order', 'id': order['id'], 'data': {**order, 'status': 'Processing'}}); ok(r.status_code == 403, 'GD002 cannot touch a GD001 order')
ok(not any(i['id'] == order['id'] for i in get(gd2)['items']), 'GD002 cannot even see it')
r = push(gd1, {'kind': 'order', 'id': order['id'], 'data': {**order, 'status': 'Processing', 'lines': [{**line, 'qty': 9}]}}); ok(r.status_code == 403, 'godown cannot change what was ordered')
r = push(gd1, {'kind': 'order', 'id': order['id'], 'data': {**order, 'status': 'Processing'}}); ok(r.status_code == 200, 'GD001 can start its own order')
r = push(gd1, {'kind': 'stock', 'id': 'mvx', 'data': {'id': 'mvx', 'godownId': 'g2', 'productId': 'sona-raw', 'kg': 26, 'qty': 50, 'kind': 'Received', 'by': 'x', 'at': 'x'}}); ok(r.status_code == 403, "GD001 cannot add stock to GD002")
r = push(gd1, {'kind': 'order', 'id': order['id'], 'data': {**order, 'status': 'Assigned for Delivery', 'deliveryId': 'a1'}}); ok(r.status_code == 200, 'GD001 assigns Ravi')
r = push(kiran, {'kind': 'order', 'id': order['id'], 'data': {**order, 'status': 'Delivered', 'deliveryId': 'a2'}}); ok(r.status_code == 403, 'Kiran cannot take over Ravi\'s delivery')
ok(not any(i['id'] == order['id'] for i in get(kiran)['items']), 'Kiran cannot see Ravi\'s delivery')
r = push(ravi, {'kind': 'cash', 'id': 'csx', 'data': {'id': 'csx', 'deliveryId': 'a2', 'date': 'x', 'orders': [], 'declared': 0, 'status': 'Submitted'}}); ok(r.status_code == 403, 'Ravi cannot hand over cash as Kiran')
r = push(ravi, {'kind': 'cash', 'id': 'csy', 'data': {'id': 'csy', 'deliveryId': 'a1', 'date': 'x', 'orders': [], 'declared': 0, 'status': 'Verified', 'verified': 0}}); ok(r.status_code == 403, 'Ravi cannot mark his own cash as checked')
r = push(agent, {'kind': 'customer', 'id': 'cz', 'data': {'id': 'cz', 'code': 'CUST-000999', 'name': 'X', 'owner': 'X', 'phone': '+91 99001 00000', 'agentId': 'AG1', 'approval': 'Approved', 'status': 'Active', 'creditLimit': 0, 'outstanding': 0}}); ok(r.status_code == 403, 'agent cannot approve a shop himself')
r = push(agent, {'kind': 'staff', 'id': 's9', 'data': {'id': 's9', 'name': 'X', 'phone': '+91 99001 00001', 'role': 'godown', 'active': True}}); ok(r.status_code == 403, 'agent cannot add staff')
r = c.post('/api/next/invoice', headers=shop); ok(r.status_code == 403, 'shop cannot take a bill number')
ok(all(i['kind'] not in ('cash', 'stock') for i in get(shop)['items']), 'shop sees no cash or stock records')
ok(not any(i['kind'] == 'customer' and i['id'] != 'c1' for i in get(shop)['items']), 'shop sees only its own account')
# bills
inv = c.post('/api/next/invoice', headers=gd1).json()['value']
cur = rec('order', order['id'])
r = push(gd1, {'kind': 'order', 'id': order['id'], 'data': {**cur, 'invoiceNo': f'INV/2026-27/{inv:05d}'}}); ok(r.status_code == 200, 'GD001 adds a server bill number')
r = c.get(f"/api/bill/{order['id']}", headers=shop); ok(r.status_code == 200 and r.content[:4] == b'%PDF', 'shop can download its bill PDF')
r = c.get(f"/api/bill/{order['id']}", headers=gd1); ok(r.status_code == 200, 'its godown can download the bill')
r = c.get(f"/api/bill/{order['id']}", headers=ravi); ok(r.status_code == 200, 'the assigned delivery boy can download the bill')
r = c.get(f"/api/bill/{order['id']}", headers=gd2); ok(r.status_code == 404, 'another godown cannot open the bill')
r = c.get(f"/api/bill/{order['id']}", headers=kiran); ok(r.status_code == 404, 'another delivery boy cannot open the bill')
r = c.get(f"/api/bill/{order['id']}"); ok(r.status_code == 401, 'no login, no bill')
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
