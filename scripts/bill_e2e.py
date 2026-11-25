import asyncio, re, sys
sys.argv = ['x']; exec(open('/home/claude/tools/sync_e2e.py').read().split('async def main')[0])
O2 = '/home/claude/shots/bill/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        async def person(name):
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, accept_downloads=True)
            pg = await ctx.new_page(); await pg.goto(URL); await pg.wait_for_timeout(2500); return Person(pg, name)
        shop, gd = await person('shop'), await person('godown')
        await gd.staff('Godown', '9845011111')
        await shop.door('Customer', '9848012345')
        await shop.pg.get_by_role('tab', name='Shop').click(); await shop.w(500)
        await shop.V('Sona Raw Rice').click(); await shop.w(1500)
        for i in range(2): await shop.V('Add to cart ·', exact=False).click(); await shop.w(1300)
        await shop.w(1500); await shop.pg.mouse.click(22, 32); await shop.w(500)
        await shop.pg.mouse.click(390 - 32, 32); await shop.w(700)
        await shop.V('Proceed to checkout').click(); await shop.w(600)
        await shop.V('Cash on Delivery', exact=True).click(); await shop.V('Place order').click(); await shop.w(3000)
        await shop.V('Continue shopping').click(); await shop.w(500)
        check(await gd.wait_text('SO-1001'), 'godown sees order')
        await gd.V('SO-1001').click(); await gd.w(700); await gd.V('Start processing').click(); await gd.w(800)
        rows = gd.pg.get_by_text('kg bag').locator('visible=true')
        for i in range(await rows.count()): await rows.nth(i).click(); await gd.w(150)
        await gd.V('Mark packed', exact=False).click(); await gd.w(2500)
        await gd.V('Open invoice (bill)').click(); await gd.w(1000)
        async with gd.pg.expect_download() as dl:
            await gd.V('Download', exact=True).click()
        d = await dl.value; path = O2 + d.suggested_filename; await d.save_as(path)
        check(d.suggested_filename == 'Shambhavi-INV-2026-27-00001.pdf', f'godown downloaded {d.suggested_filename}')
        await gd.w(800); await gd.shot('invoice-screen')
        # WhatsApp fallback on a laptop browser
        await gd.pg.evaluate("window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }")
        async with gd.pg.expect_download():
            await gd.V('WhatsApp', exact=True).click()
        await gd.w(1500); opened = await gd.pg.evaluate("window.__opened"); print('OPENED', opened); url = next((u for u in opened if u), '')
        check('wa.me/919848012345' in url and 'INV%2F2026-27%2F00001' in url, 'WhatsApp opens to the shop with the bill message')
        await gd.w(800); check('Attach it in WhatsApp' in await gd.body(), 'note tells you to attach the PDF')
        # shop downloads its own bill (after it syncs)
        await shop.pg.get_by_role('tab', name='Orders').click(); await shop.w(9000)
        await shop.V('SO-1001').click(); await shop.w(800)
        await shop.V('Invoice', exact=True).click(); await shop.w(1000)
        async with shop.pg.expect_download() as dl2:
            await shop.V('Download', exact=True).click()
        d2 = await dl2.value; await d2.save_as(O2 + 'shop.pdf'); check(True, 'shop downloaded its bill')
        for x in (shop, gd):
            if x.errs: print(x.name, 'errors', x.errs[:2])
        await b.close()
    print(f'\n{sum(results)}/{len(results)} passed')
asyncio.run(main())
