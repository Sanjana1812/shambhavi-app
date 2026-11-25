"""Four people at once in separate browsers: shop, godown, delivery, admin.
Checks each sees the others' changes without refreshing, and data survives a refresh."""
import asyncio, re, sys, time
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/x/index.html'
O = '/home/claude/shots/sync/'
results = []
def check(ok, msg): results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + msg, flush=True)

class Person:
    def __init__(self, pg, name): self.pg, self.name = pg, name; self.errs = []; pg.on('pageerror', lambda e: self.errs.append(str(e)))
    def V(self, t, **k): return self.pg.get_by_text(t, **k).locator('visible=true').last
    def I(self): return self.pg.locator('input,textarea').locator('visible=true')
    async def w(self, ms=500): await self.pg.wait_for_timeout(ms)
    async def body(self): return await self.pg.locator('body').inner_text()
    async def shot(self, n): await self.pg.screenshot(path=f'{O}{self.name}-{n}.png')
    async def code(self):
        await self.pg.get_by_text('Your code is').locator('visible=true').last.wait_for(timeout=20000)
        return re.search(r'Your code is\s*(\d{6})', await self.body()).group(1)
    async def staff(self, role, phone):
        await self.V('Get started').click(); await self.w(900)
        await self.V('Admin, Godown or Delivery', exact=False).click(); await self.w(500)
        await self.V(role, exact=True).click(); await self.I().first.fill(phone); await self.pg.keyboard.press('Enter')
        c = await self.code(); await self.pg.keyboard.type(c); await self.w(4500)
    async def door(self, side, val):
        await self.V('Get started').click(); await self.w(900); await self.V(side, exact=True).click(); await self.w(1100)
        await self.I().first.fill(val); await self.pg.keyboard.press('Enter')
        c = await self.code(); await self.pg.keyboard.type(c); await self.w(4500)
    async def wait_text(self, text, secs=25):
        end = time.time() + secs
        while time.time() < end:
            if await self.pg.get_by_text(text, exact=False).locator('visible=true').count(): return True
            await self.w(1000)
        return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        async def person(name):
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); await pg.goto(URL); await pg.wait_for_timeout(2500); return Person(pg, name)
        shop, gd, dl, ad, gd2 = [await person(n) for n in ('shop', 'godown', 'delivery', 'admin', 'godown2')]
        await gd.staff('Godown', '9845011111'); check('Manjunath' in await gd.body(), 'godown GD001 logged in, data loaded')
        await gd2.staff('Godown', '9845044444'); check('Prakash' in await gd2.body(), 'godown GD002 logged in')
        await dl.staff('Delivery', '9845022222'); check('Ravi' in await dl.body(), 'delivery Ravi logged in')
        await ad.staff('Admin', '9845000000'); check('Dashboard' in await ad.body(), 'admin logged in')
        # shop orders
        await shop.door('Customer', '9848012345'); check('Ramesh' in await shop.body(), 'shop logged in')
        await shop.pg.get_by_role('tab', name='Shop').click(); await shop.w(500)
        await shop.V('Sona Raw Rice').click(); await shop.w(1500)
        for i in range(2): await shop.V('Add to cart ·', exact=False).click(); await shop.w(1300)
        await shop.w(1500); await shop.pg.mouse.click(22, 32); await shop.w(500)
        await shop.pg.mouse.click(390 - 32, 32); await shop.w(700)
        await shop.V('Proceed to checkout').click(); await shop.w(600)
        await shop.V('Cash on Delivery', exact=True).click(); await shop.V('Place order').click(); await shop.w(3000)
        body = await shop.body(); m = re.search(r'SO-\d+', body); so = m.group(0) if m else None
        check(so == 'SO-1001', f'order placed with server number {so}')
        await shop.V('Continue shopping').click(); await shop.w(500)
        # godown sees it without refresh
        check(await gd.wait_text(so), 'GD001 sees the new order without refreshing')
        check(not await gd2.wait_text(so, 10), 'GD002 does not see GD001 order')
        await gd.V(so).click(); await gd.w(700); await gd.V('Start processing').click(); await gd.w(800)
        rows = gd.pg.get_by_text('kg bag').locator('visible=true')
        for i in range(await rows.count()): await rows.nth(i).click(); await gd.w(150)
        await gd.V('Mark packed', exact=False).click(); await gd.w(2500)
        body = await gd.body(); inv = re.search(r'INV/2026-27/\d{5}', body)
        check(inv and inv.group(0) == 'INV/2026-27/00001', f'bill number from server {inv.group(0) if inv else None}')
        await gd.V('Assign delivery').click(); await gd.w(600); await gd.V('Ravi', exact=True).click(); await gd.V('Send with Ravi').click(); await gd.w(1500)
        await gd.shot('packed')
        # refresh godown: still logged in, data still there
        await gd.pg.reload(); await gd.w(5000)
        check(so in await gd.body() or await gd.wait_text('Manjunath', 5), 'godown still logged in after refresh')
        await gd.pg.get_by_role('tab', name='Stock').click(); await gd.w(800)
        check('108' in await gd.body(), 'stock went down 110 → 108 for Sona Raw 26 kg after refresh')
        # delivery
        check(await dl.wait_text(so), 'Ravi sees the delivery without refreshing')
        await dl.V(so).click(); await dl.w(800)
        await dl.V('Picked up from godown').click(); await dl.w(600)
        await dl.V('Start delivery').click(); await dl.w(600)
        await dl.V('Mark delivered').click(); await dl.w(800)
        el = dl.pg.get_by_text('Customer signs here').locator('visible=true').last
        await el.scroll_into_view_if_needed(); bx = await el.bounding_box()
        await dl.pg.mouse.move(bx['x'] - 60, bx['y']); await dl.pg.mouse.down()
        for i in range(20): await dl.pg.mouse.move(bx['x'] - 60 + i * 8, bx['y'] + (-1) ** i * 14)
        await dl.pg.mouse.up(); await dl.w(300)
        await dl.V('Confirm', exact=False).click(); await dl.w(2000)
        await dl.V('Back to today').click(); await dl.w(500)
        await dl.pg.get_by_role('tab', name='Cash').click(); await dl.w(500)
        await dl.V('Hand over ₹', exact=False).click(); await dl.w(400); await dl.V('Yes, hand over').click(); await dl.w(2000)
        # shop sees delivered
        await shop.pg.get_by_role('tab', name='Orders').click()
        check(await shop.wait_text('Delivered') or await shop.wait_text('Completed'), 'shop sees the order delivered')
        # admin counts cash
        await ad.pg.get_by_role('tab', name='More').click(); await ad.w(500)
        await ad.V('Cash from delivery', exact=False).click(); await ad.w(800)
        ok = await ad.wait_text('Count and confirm')
        if not ok: await ad.shot('cash-missing'); print((await ad.body())[:400])
        check(ok, 'admin sees cash handed over')
        await ad.V('Count and confirm').click(); await ad.w(600); await ad.I().first.fill('3060'); await ad.w(300)
        await ad.V('Matches · confirm').click(); await ad.w(2000)
        await ad.shot('cash')
        for x in (shop, gd, dl, ad, gd2):
            if x.errs: print(x.name, 'errors', x.errs[:2])
        await b.close()
    print(f'\n{sum(results)}/{len(results)} passed')
asyncio.run(main())
