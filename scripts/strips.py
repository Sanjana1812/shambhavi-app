import json
from PIL import Image, ImageDraw, ImageFont
D='/home/claude/shots/pg/'; S=D+'strips/'
boxes=json.load(open(D+'boxes.json'))
FONT='/home/claude/shambhavi/node_modules/@expo-google-fonts/poppins/600SemiBold/Poppins_600SemiBold.ttf'
RED=(214,40,40); MAROON=(90,22,30); BG=(255,255,255)
def phone(name):
    im=Image.open(D+name+'.png').convert('RGB')
    im=im.crop((0,0,780,1688))
    bx=boxes.get(name)
    if bx:
        d=ImageDraw.Draw(im); p=10
        x0,y0,x1,y1=bx['x']*2-p,bx['y']*2-p,(bx['x']+bx['width'])*2+p,(bx['y']+bx['height'])*2+p
        x0=max(x0,6);x1=min(x1,774);y1=min(y1,1682)
        d.rounded_rectangle((x0,y0,x1,y1),radius=28,outline=RED,width=9)
    # phone look: rounded corners + border
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,779,1687),radius=56,fill=255)
    out=Image.new('RGB',im.size,BG); out.paste(im,(0,0),m)
    ImageDraw.Draw(out).rounded_rectangle((0,0,779,1687),radius=56,outline=(200,190,175),width=4)
    return out.resize((390,844),Image.LANCZOS)
def strip(fname, items, start=1):
    n=len(items); pw,ph=390,844; gap=40; top=96
    W=n*pw+(n-1)*gap+40; H=top+ph+20
    canvas=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(canvas)
    f=ImageFont.truetype(FONT,40)
    for i,name in enumerate(items):
        x=20+i*(pw+gap)
        cx=x+pw//2
        d.ellipse((cx-36,8,cx+36,80),fill=MAROON)
        t=str(start+i); tw=d.textlength(t,font=f)
        d.text((cx-tw/2,15),t,font=f,fill=(255,255,255))
        canvas.paste(phone(name),(x,top))
    canvas.save(S+fname+'.png'); print(fname, canvas.size)
strip('login',['00-welcome','01-door'])
strip('agent',['10-agent-home','11-agent-form','12-agent-sent'])
strip('admin-shop',['21-admin-waiting','22-admin-approve'])
strip('admin-cash',['62-admin-cash','63-admin-count'])
strip('admin-reports',['64-day-report','65-stock-report'])
strip('shop',['32-shop-product','33-shop-cart','34-shop-checkout'])
strip('godown-1',['40-gd-queue','41-gd-start','42-gd-pack'])
strip('godown-2',['43-gd-packed','44-gd-assign','45-gd-stock'],4)
strip('delivery-1',['50-dl-today','51-dl-pickup','54-dl-confirm'])
strip('delivery-2',['56-dl-cash','57-dl-yes'],4)
strip('bill',['66-admin-order','67-invoice'])
