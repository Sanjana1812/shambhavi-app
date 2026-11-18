import asyncio
from playwright.async_api import async_playwright
O='/home/claude/shots/m/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        V=lambda t, **k: pg.get_by_text(t, **k).locator('visible=true').last
        I=lambda: pg.locator('input,textarea').locator('visible=true')
        n=[0]
        async def shot(name, full=False):
            n[0]+=1; await pg.screenshot(path=f'{O}{n[0]:02d}-{name}.png', full_page=full)
        async def w(ms=500): await pg.wait_for_timeout(ms)
        async def otp(): await w(700); await pg.keyboard.type('123456'); await w(3800)
        async def door(side, val):
            await V('Get started').click(); await w(900); await V(side, exact=True).click(); await w(1100)
            await I().first.fill(val); await pg.keyboard.press('Enter'); await otp()
        async def staff(role, phone):
            await V('Get started').click(); await w(900)
            await V('Admin, Godown or Delivery', exact=False).click(); await w(500)
            await V(role, exact=True).click(); await I().first.fill(phone); await pg.keyboard.press('Enter'); await otp()
        async def logout(tab):
            await pg.get_by_role('tab', name=tab).click(); await w(400)
            await V('Log out').click(); await w(900)
        back = lambda: pg.mouse.click(22,32)
        async def addN(prod, k):
            await pg.get_by_role('tab', name='Shop').click(); await w(500)
            await V(prod).click(); await w(1500)
            for i in range(k): await V('Add to cart ·', exact=False).click(); await w(1300)
            await w(1500); await back(); await w(500)
        async def sign():
            el = pg.get_by_text('Customer signs here').locator('visible=true').last
            await el.scroll_into_view_if_needed(); await w(300)
            box = await el.bounding_box(); x,y = box['x'],box['y']
            await pg.mouse.move(x-60,y); await pg.mouse.down()
            for i in range(20): await pg.mouse.move(x-60+i*8, y+(-1)**i*14)
            await pg.mouse.up(); await w(300)

        await pg.goto('http://localhost:8765/x/index.html'); await w(2500)
        # 1 ADMIN overview
        await staff('Admin', '9845000000'); await shot('admin-dashboard', True)
        await pg.get_by_role('tab', name='More').click(); await w(400); await shot('admin-more')
        await V('Godowns', exact=True).click(); await w(600); await shot('godowns', True)
        await V('Add godown').click(); await w(500)
        f=I(); await f.nth(0).fill('Vijayanagar Godown'); await f.nth(1).fill('2nd Stage, Vijayanagar, Mysuru')
        await V('Create GD003').click(); await w(700); await shot('gd003-new', True)
        await V('Switched off').click(); await w(300); await shot('gd003-cant-switch-on', True)
        await V('Assign', exact=True).click(); await w(600)
        f=I(); await f.nth(0).fill('Suresh G'); await f.nth(1).fill('9845077777'); await shot('new-incharge-form', True)
        await V('Add to staff').click(); await w(600)
        await V('Add', exact=True).click(); await w(600)
        f=I(); await f.nth(0).fill('Arun'); await f.nth(1).fill('9845088888'); await f.nth(2).fill('KA-09-JK-1111')
        await V('Add to staff').click(); await w(600); await shot('gd003-one-delivery', True)
        await back(); await w(500); await back(); await w(500)
        await V('Stock Report').click(); await w(700); await shot('stock-report-all', True)
        await back(); await w(400); await logout('More')
        # 2 GD001 in-charge removes damaged basmati -> low stock
        await staff('Godown', '9845011111'); await shot('gd1-queue')
        await pg.get_by_role('tab', name='Stock').click(); await w(500)
        await V('Correct stock').click(); await w(500)
        await V('Classic Basmati', exact=True).click(); await V('26 kg', exact=True).click(); await V('Damaged bags').click()
        await I().first.fill('38'); await w(200); await shot('gd1-adjust')
        await V('Remove 38 bags').click(); await w(600); await shot('gd1-stock-low', True)
        await logout('Profile')
        # 3 customer orders basmati x3 + sona x2 (COD)
        await door('Customer', '9848012345')
        await addN('Classic Basmati', 3); await addN('Sona Raw Rice', 2)
        await pg.mouse.click(390-32,32); await w(700); await V('Proceed to checkout').click(); await w(600)
        await V('Cash on Delivery', exact=True).click(); await V('Place order').click(); await w(1500)
        await V('Continue shopping').click(); await w(500); await logout('Account')
        # 4 GD002 in-charge sees nothing
        await staff('Godown', '9845044444'); await shot('gd2-queue-empty'); await logout('Profile')
        # 5 GD001 tries to pack -> short
        await staff('Godown', '9845011111')
        await V('SO-1001').click(); await w(600); await V('Start processing').click(); await w(500)
        rows = pg.get_by_text('kg bag').locator('visible=true')
        for i in range(await rows.count()): await rows.nth(i).click(); await w(150)
        await V('Mark packed', exact=False).click(); await w(600); await shot('gd1-short', True)
        await back(); await w(400); await logout('Profile')
        # 6 admin moves it to GD002
        await staff('Admin', '9845000000'); await shot('admin-needs-action', True)
        await V('Orders a godown is short of stock for').click(); await w(700); await shot('admin-order-short')
        await V('Move', exact=True).click(); await w(500); await shot('move-sheet')
        await pg.get_by_text('GD002 · Hunsur Road Godown').locator('visible=true').first.click(); await V('Move to GD002').click(); await w(600)
        await back(); await w(400); await logout('More')
        # 7 GD002 packs and assigns (only its own delivery agents)
        await staff('Godown', '9845044444'); await shot('gd2-queue')
        await V('SO-1001').click(); await w(600); await V('Start processing').click(); await w(500)
        rows = pg.get_by_text('kg bag').locator('visible=true')
        for i in range(await rows.count()): await rows.nth(i).click(); await w(150)
        await V('Mark packed', exact=False).click(); await w(600)
        await V('Assign delivery').click(); await w(600); await shot('gd2-assign-only-own')
        await V('Mahesh', exact=True).click(); await V('Send with Mahesh').click(); await w(600)
        await back(); await w(400)
        await pg.get_by_role('tab', name='Stock').click(); await w(500); await shot('gd2-stock-after', True)
        await logout('Profile')
        # 8 Mahesh delivers, hands over
        await staff('Delivery', '9845055555'); await shot('mahesh-today')
        await V('SO-1001').click(); await w(600)
        await V('Picked up from godown').click(); await w(300); await V('Start delivery').click(); await w(300)
        await V('Mark delivered').click(); await w(700); await sign()
        await V('Confirm', exact=False).click(); await w(1500); await V('Back to today').click(); await w(500)
        await pg.get_by_role('tab', name='Cash').click(); await w(400)
        await V('Hand over ₹', exact=False).click(); await w(400); await V('Yes, hand over').click(); await w(500)
        await logout('Profile')
        # 9 Admin reports
        await staff('Admin', '9845000000')
        await V('Day Report').click(); await w(700); await shot('day-report-all', True)
        await pg.get_by_text('GD002 · Hunsur Road', exact=False).locator('visible=true').first.click(); await w(500); await shot('day-report-gd2', True)
        await back(); await w(400)
        await V('Stock Report').click(); await w(700)
        await pg.get_by_text('GD001 · Mysuru Main', exact=False).locator('visible=true').first.click(); await w(500); await shot('stock-report-gd1', True)
        await back(); await w(400)
        await pg.get_by_role('tab', name='More').click(); await w(400); await V('Godowns', exact=True).click(); await w(600); await shot('godowns-after', True)
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
