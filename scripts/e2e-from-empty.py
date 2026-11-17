import asyncio, sys
from playwright.async_api import async_playwright
O='/home/claude/shots/f/'
LOG=[]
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
            await I().first.fill(val); await pg.keyboard.press('Enter'); await w(500)
        async def staff(role, phone):
            await V('Get started').click(); await w(900)
            await V('Admin, Godown or Delivery', exact=False).click(); await w(500)
            await V(role, exact=True).click(); await I().first.fill(phone); await pg.keyboard.press('Enter'); await w(500)
        async def logout(tab):
            await pg.get_by_role('tab', name=tab).click(); await w(400)
            await V('Log out').click(); await w(900)
        async def bell(name, x=390-36):
            await pg.mouse.click(x, 32); await w(700); await shot(name, True); await pg.mouse.click(22,32); await w(500)
        back = lambda: pg.mouse.click(22,32)
        async def addN(prod, k):
            await pg.get_by_role('tab', name='Shop').click(); await w(500)
            await V(prod).click(); await w(1500)
            for i in range(k): await V('Add to cart ·', exact=False).click(); await w(1300)
            await w(1500); await back(); await w(500)
        async def checkout(method, final):
            await pg.mouse.click(390-32,32); await w(700)
            await V('Proceed to checkout').click(); await w(600)
            await V(method, exact=True).click(); await w(300)
            await shot('checkout-'+method.split()[0].lower())
            await V(final).click(); await w(1500)
        async def sign():
            el = pg.get_by_text('Customer signs here').locator('visible=true').last
            await el.scroll_into_view_if_needed(); await w(300)
            box = await el.bounding_box(); x,y = box['x'],box['y']
            await pg.mouse.move(x-60,y); await pg.mouse.down()
            for i in range(20): await pg.mouse.move(x-60+i*8, y+(-1)**i*14)
            await pg.mouse.up(); await w(300)

        await pg.goto('http://localhost:8765/x/index.html'); await w(2500)
        # 1 ADMIN sets up the team
        await staff('Admin', '9845000000'); await otp(); await shot('admin-empty-dashboard', True)
        await V('Add your first agent').click(); await w(600)
        await V('Add first agent').click(); await w(500)
        f=I(); await f.nth(0).fill('Suresh Naik'); await f.nth(1).fill('9886110001'); await f.nth(2).fill('Gandhi Nagar')
        await V('Create AG1').click(); await w(500)
        await pg.get_by_role('tab', name='Dashboard').click(); await w(400)
        await V('Add godown staff').click(); await w(600)
        await V('Add godown staff', exact=True).click(); await w(500)
        f=I(); await f.nth(0).fill('Manjunath'); await f.nth(1).fill('9845011111')
        await V('Add to staff').click(); await w(500)
        await back(); await w(400)
        await V('Add delivery staff').click(); await w(600)
        await V('Add delivery person').click(); await w(500)
        f=I(); await f.nth(0).fill('Ravi'); await f.nth(1).fill('9845022222'); await f.nth(2).fill('KA-09-AB-1234')
        await V('Add to staff').click(); await w(500); await shot('admin-staff')
        await back(); await w(400); await shot('admin-setup-done', True)
        await logout('More')
        # 2 unregistered staff number is blocked
        await staff('Godown', '9999999999'); await shot('staff-login-blocked')
        await pg.mouse.click(34,26); await w(1300); await pg.mouse.click(34,26); await w(1000)
        # 3 AGENT adds two customers
        await door('Agent', 'AG1'); await otp(); await shot('agent-home')
        await V('Add customer', exact=True).click(); await w(600)
        f=I(); await f.nth(0).fill('Sri Lakshmi Kirana Stores'); await f.nth(1).fill('Ramesh Kumar'); await f.nth(2).fill('9848012345'); await f.nth(3).fill('12-4-56, Gandhi Nagar, Mysuru 570001')
        await V('Gandhi Nagar', exact=True).click(); await V('Send to admin for approval').click(); await w(1500)
        await V('Add another customer').click(); await w(600)
        f=I(); await f.nth(0).fill('Hotel Mayura'); await f.nth(1).fill('Prakash Shetty'); await f.nth(2).fill('9740455667'); await f.nth(3).fill('Hunsur Road, Mysuru 570017')
        await V('Hunsur Road', exact=True).click(); await V('Send to admin for approval').click(); await w(1500)
        await V('Done', exact=True).click(); await w(500); await shot('agent-two-pending')
        await logout('Profile')
        # 4 CUSTOMER can't log in yet
        await door('Customer', '9848012345'); await shot('customer-blocked-pending')
        await pg.mouse.click(34,26); await w(1300); await pg.mouse.click(34,26); await w(1000)
        # 5 ADMIN approves
        await staff('Admin', '9845000000'); await otp()
        await bell('admin-bell-new-customers')
        await pg.get_by_role('tab', name='Customers').click(); await w(500); await shot('admin-customers-waiting')
        await pg.get_by_text('Approve', exact=True).locator('visible=true').nth(1).click(); await w(500)  # Sri Lakshmi (older one is second)
        await V('₹50,000', exact=True).click(); await V('Approve with ₹50,000 credit').click(); await w(500)
        await V('Approve', exact=True).click(); await w(500); await V('No credit', exact=True).click(); await V('Approve · no credit').click(); await w(500)
        await logout('More')
        # 6 AGENT sees approval
        await door('Agent', 'AG1'); await otp(); await bell('agent-bell-approved'); await logout('Profile')
        # 7 Hotel Mayura (no credit) checks out: credit option hidden; advance payment can't fake success
        await door('Customer', '9740455667'); await otp(); await shot('hotel-home')
        await addN('Sona Raw Rice', 2)
        await pg.mouse.click(390-32,32); await w(700); await V('Proceed to checkout').click(); await w(600); await shot('hotel-checkout-no-credit')
        await V('Advance Payment', exact=True).click(); await V('Pay ₹', exact=False).click(); await w(2600); await shot('advance-gateway-not-ready')
        await V('Choose another way to pay').click(); await w(500)
        await V('Cash on Delivery', exact=True).click(); await V('Place order').click(); await w(1500)
        await V('Continue shopping').click(); await w(500); await logout('Account')
        # 8 RAMESH: COD order + credit order over the limit
        await door('Customer', '9848012345'); await otp(); await shot('ramesh-home-first-order')
        await bell('ramesh-bell-welcome', 310)
        await addN('Sona Raw Rice', 4); await checkout('Cash on Delivery', 'Place order'); await V('Continue shopping').click(); await w(500)
        await addN('Classic Basmati', 16); await checkout('Credit', 'Send for approval'); await shot('ramesh-sent-for-approval')
        await V('Continue shopping').click(); await w(500); await shot('ramesh-home-next-step')
        await logout('Account')
        # 9 ADMIN approves the credit order
        await staff('Admin', '9845000000'); await otp(); await shot('admin-dashboard-next-step', True)
        await bell('admin-bell-orders')
        await pg.get_by_role('tab', name='Orders').click(); await w(500); await shot('admin-orders-to-approve')
        await V('Approve', exact=True).click(); await w(500)
        await logout('More')
        # 10 GODOWN packs and assigns all three
        await staff('Godown', '9845011111'); await otp(); await shot('godown-queue')
        await bell('godown-bell')
        for k in range(3):
            await V('Start processing').click(); await w(400)
        await V('Processing ·', exact=False).click(); await w(400)
        for k in range(3):
            await pg.get_by_text('Open to pack').locator('visible=true').first.click(); await w(600)
            for t in await pg.locator('text=/kg bag/').all():
                pass
            rows = pg.get_by_text('kg bag').locator('visible=true')
            for i in range(await rows.count()): await rows.nth(i).click(); await w(150)
            if k==0: await shot('godown-packing-list')
            await V('Mark packed', exact=False).click(); await w(400)
            await V('Assign delivery').click(); await w(500); await V('Ravi', exact=True).click(); await V('Send with Ravi').click(); await w(500)
            await back(); await w(500)
            await V('Processing ·', exact=False).click(); await w(300)
        await logout('Profile')
        # 11 DELIVERY
        await staff('Delivery', '9845022222'); await otp(); await shot('delivery-today')
        await bell('delivery-bell')
        async def deliver(name, cod_amt=None, credit=False):
            await V(name, exact=True).click(); await w(600)
            await V('Picked up from godown').click(); await w(300); await V('Start delivery').click(); await w(300)
            await V('Mark delivered').click(); await w(700)
            if cod_amt is not None: await I().first.fill(str(cod_amt)); await w(200)
            if credit: await shot('delivery-credit-needs-signature')
            await sign()
            await shot('delivery-confirm-'+name.lower())
            await V('Confirm', exact=False).click(); await w(1500)
            await V('Back to today').click(); await w(500)
        await deliver('SO-1001', cod_amt=3060)
        await deliver('SO-1002', cod_amt=6000)
        await deliver('SO-1003', credit=True)
        await pg.get_by_role('tab', name='Cash').click(); await w(400)
        await V('Hand over ₹', exact=False).click(); await w(400); await V('Yes, hand over').click(); await w(500); await shot('delivery-cash-handed')
        await logout('Profile')
        # 12 ADMIN: COD short alert, count cash, record payment
        await staff('Admin', '9845000000'); await otp(); await bell('admin-bell-cod-short-cash')
        await pg.get_by_role('tab', name='More').click(); await w(400)
        await V('Cash from delivery').click(); await w(500); await V('Count and confirm').click(); await w(400)
        await I().first.fill('8900'); await V('Confirm with difference').click(); await w(500)
        await V('Ravi pays it').click(); await w(400); await shot('admin-cash-mismatch-recover')
        await back(); await w(400)
        await V('Payments and dues').click(); await w(500)
        await pg.get_by_text('Record payment').locator('visible=true').first.click(); await w(400)
        await I().first.fill('10000'); await V('UPI', exact=True).click(); await V('Save ₹10,000 payment').click(); await w(500); await shot('admin-dues-after-payment')
        await back(); await w(400); await logout('More')
        # 13 DELIVERY sees mismatch
        await staff('Delivery', '9845022222'); await otp(); await bell('delivery-bell-mismatch')
        await pg.get_by_role('tab', name='Cash').click(); await w(400); await shot('delivery-cash-pay-difference', True); await logout('Profile')
        # 14 RAMESH: notifications, dues, request credit
        await door('Customer', '9848012345'); await otp(); await bell('ramesh-bell-all', 310)
        await pg.get_by_role('tab', name='Account').click(); await w(400); await V('Dues & credit').click(); await w(600); await shot('ramesh-dues-ledger', True)
        await V('Request more credit').click(); await w(400); await I().first.fill('75000'); await V('Send request').click(); await w(500)
        await back(); await w(400); await logout('Account')
        # 15 ADMIN gives credit, puts Hotel Mayura on hold
        await staff('Admin', '9845000000'); await otp(); await shot('admin-dashboard-credit-request', True)
        await V('Credit limit requests').click(); await w(600); await shot('admin-credit-request')
        await V('Give ₹75,000').click(); await w(500); await shot('admin-credit-given'); await back(); await w(400); await pg.get_by_role('tab', name='Customers').click(); await w(500); await shot('dbg-customers')
        await w(200)
        await V('Hotel Mayura').click(); await w(600); await V('Put on hold').click(); await w(400); await back(); await w(400)
        await logout('More')
        # 16 Hotel Mayura blocked
        await door('Customer', '9740455667'); await shot('hotel-on-hold')
        await pg.mouse.click(34,26); await w(1300); await pg.mouse.click(34,26); await w(1000)
        # 17 AGENT final view
        await door('Agent', 'AG1'); await otp(); await bell('agent-bell-final'); await logout('Profile')
        print('errors', errs[:5])
        await b.close()
asyncio.run(main())
