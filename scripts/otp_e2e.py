import asyncio, re, sys
from playwright.async_api import async_playwright
O='/home/claude/shots/otp/'; URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8766/x/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        V=lambda t, **k: pg.get_by_text(t, **k).locator('visible=true').last
        I=lambda: pg.locator('input,textarea').locator('visible=true')
        async def w(ms=500): await pg.wait_for_timeout(ms)
        async def code():
            await pg.get_by_text('Your code is').locator('visible=true').last.wait_for(timeout=15000)
            txt = await pg.locator('body').inner_text()
            return re.search(r'Your code is\s*(\d{6})', txt).group(1)
        async def staff(role, phone):
            await V('Get started').click(); await w(900)
            await V('Admin, Godown or Delivery', exact=False).click(); await w(500)
            await V(role, exact=True).click(); await I().first.fill(phone); await pg.keyboard.press('Enter')
        async def door(side, val):
            await V('Get started').click(); await w(900); await V(side, exact=True).click(); await w(1100)
            await I().first.fill(val); await pg.keyboard.press('Enter')
        async def logout(tab):
            await pg.get_by_role('tab', name=tab).click(); await w(400); await V('Log out').click(); await w(900)
        await pg.goto(URL); await w(2500)
        # 1. admin: wrong code first, then right
        await staff('Admin', '9845000000'); c = await code(); await w(300)
        await pg.screenshot(path=O+'1-otp-screen.png'); print('admin code', c)
        bad = '000000' if c != '000000' else '111111'
        await pg.keyboard.type(bad); await w(2500)
        await pg.screenshot(path=O+'2-wrong.png'); body = await pg.locator('body').inner_text()
        print('wrong msg:', re.search(r'Wrong code[^\n]*', body).group(0) if 'Wrong code' in body else 'MISSING')
        await pg.keyboard.type(c); await w(4500)
        body = await pg.locator('body').inner_text(); print('admin logged in:', 'Dashboard' in body)
        await logout('More')
        # 2. unknown number
        await staff('Godown', '9000000001'); await w(800)
        body = await pg.locator('body').inner_text(); print('unknown godown msg:', 'isn' in body or 'not registered' in body)
        await pg.goto(URL); await w(2500)
        # 3. agent adds a shop, admin approves, shop logs in
        await door('Agent', 'AG1'); c = await code(); await pg.keyboard.type(c); await w(4500)
        await V('Add customer', exact=True).click(); await w(600)
        f=I(); await f.nth(0).fill('Lakshmi Rice Mart'); await f.nth(1).fill('Gopal Rao'); await f.nth(2).fill('9900112233')
        await f.nth(3).fill('17, Temple Road, Mysuru'); await V('Vijayanagar', exact=True).click()
        await V('Send to admin for approval').click(); await w(1500); await V('Done', exact=True).click(); await w(500)
        await logout('Profile')
        await w(30000); await staff('Admin', '9845000000'); c = await code(); await pg.keyboard.type(c); await w(4500)
        await pg.get_by_role('tab', name='Customers').click(); await w(600)
        await V('Approve', exact=True).click(); await w(600); await V('₹25,000', exact=True).click()
        await pg.get_by_text('GD001 · Mysuru Main').locator('visible=true').first.click(); await w(300)
        await V('Approve with', exact=False).click(); await w(1500)
        await logout('More')
        await door('Customer', '9900112233'); c = await code(); await pg.keyboard.type(c); await w(4500)
        body = await pg.locator('body').inner_text(); print('new shop logged in:', 'Gopal' in body)
        await pg.screenshot(path=O+'3-shop-in.png')
        # 4. resend countdown visible
        await logout('Account'); await staff('Delivery', '9845022222'); await code(); await w(300)
        body = await pg.locator('body').inner_text(); print('timers:', re.findall(r'(Code expires in [\d:]+|Resend in [\d:]+)', body))
        print('errors', errs[:3]); await b.close()
asyncio.run(main())
