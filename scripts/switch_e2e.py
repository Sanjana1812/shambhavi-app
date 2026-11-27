import asyncio, re, sys
sys.argv = ['x']; exec(open('/home/claude/tools/sync_e2e.py').read().split('async def main')[0])
O3 = '/home/claude/shots/switch/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(URL); await pg.wait_for_timeout(3000); x = Person(pg, 'sw')
        check(await x.wait_text('TEST LOGINS', 10), 'test logins shown on the first screen'); await x.shot('1-welcome')
        async def tap(label, sub):
            await x.pg.get_by_text(sub, exact=True).locator('visible=true').first.click(); await x.w(4500)
        async def switch():
            await x.pg.get_by_text('Switch', exact=True).locator('visible=true').first.click(); await x.w(2500)
        await tap('Admin', 'Admin'); check('Dashboard' in await x.body(), 'one tap: Admin opens'); await x.shot('2-admin')
        await switch(); check(await x.wait_text('TEST LOGINS', 8), 'Switch user goes back to test logins')
        await tap('Delivery', 'Ravi'); check('Ravi' in await x.body() and 'TEST LOGINS' not in await x.body(), 'one tap: Delivery Ravi opens')
        await switch(); await tap('Godown', 'Manjunath'); check('Namaskara, Manjunath' in await x.body(), 'one tap: Godown opens right after')
        await switch(); await tap('Admin', 'Admin'); check('Dashboard' in await x.body(), 'Admin again straight away (no "please wait")')
        await x.pg.reload(); await x.w(5000); check('Dashboard' in await x.body(), 'after closing and opening, still Admin')
        await switch(); await x.pg.reload(); await x.w(5000)
        check(await x.wait_text('TEST LOGINS', 8) and 'Dashboard' not in await x.body(), 'after Switch and reopening, it does NOT log back in')
        await tap('Shop', 'Ramesh'); check(await x.wait_text('Ramesh', 6), 'one tap: Shop opens'); await x.shot('3-shop')
        await switch(); await tap('Agent', 'Suresh Naik'); check('Suresh' in await x.body() and 'TEST LOGINS' not in await x.body(), 'one tap: Agent opens')
        if x.errs: print('errors', x.errs[:3])
        await b.close()
    print(f'\n{sum(results)}/{len(results)} passed')
asyncio.run(main())
