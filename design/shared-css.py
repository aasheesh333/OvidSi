import re,math,json,os,sys
R='/tmp/claude-0/s/333467555527/scratchpad/'
IMG=json.load(open(R+'img.json'))
def icon(n,s=22,w=1.7):
    t=open(R+f'luc/package/icons/{n}.svg').read()
    b=re.search(r'<svg[^>]*>(.*)</svg>',t,re.S).group(1)
    b=re.sub(r'\s*\n\s*','',b)
    b=re.sub(r'<(\w+)([^>]*?)\s*/>',r'<\1\2></\1>',b)
    return f'<svg aria-hidden="true" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block">{b}</svg>'
def spring(z,w,n=26):
    wd=w*math.sqrt(1-z*z); o=[]
    for i in range(n+1):
        t=i/n
        o.append(round(1-math.exp(-z*w*t)*(math.cos(wd*t)+z*w/wd*math.sin(wd*t)),3))
    o[0]=0;o[-1]=1
    return 'linear('+','.join(f'{x:g}' for x in o)+')'
CSS='''body{margin:0;-webkit-font-smoothing:antialiased}
:root{--sp:@SP@;--ss:@SS@}
a{color:#F0CF8E}a:hover{color:#FFF6EA}
.ov-g,.ov-c,.ov-a,.ov-l,.ov-d{position:relative;isolation:isolate}
.ov-g{background:linear-gradient(160deg,rgba(112,30,46,.44),rgba(46,8,20,.64));-webkit-backdrop-filter:blur(22px) sepia(.4) saturate(2) brightness(.52);backdrop-filter:blur(22px) sepia(.4) saturate(2) brightness(.52);box-shadow:inset 0 1px 1px rgba(255,255,255,.35),inset 0 -14px 22px -18px rgba(255,214,170,.55),0 22px 44px -18px rgba(12,2,6,.7)}
.ov-c{background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(60,14,28,.46));-webkit-backdrop-filter:blur(9px) sepia(.35) saturate(2) brightness(.52);backdrop-filter:blur(9px) sepia(.35) saturate(2) brightness(.52);box-shadow:inset 0 1px 1px rgba(255,255,255,.6),inset 0 -9px 14px -9px rgba(255,255,255,.4),inset 0 9px 16px -12px rgba(0,0,0,.4),0 12px 26px -10px rgba(12,2,6,.6)}
.ov-a{background:linear-gradient(170deg,rgba(255,234,186,.95),rgba(226,178,94,.94) 55%%,rgba(244,206,132,.96));box-shadow:inset 0 1.5px 1px rgba(255,255,255,.95),inset 0 -10px 16px -8px rgba(255,248,226,.85),inset 0 10px 18px -12px rgba(120,70,10,.5),0 16px 30px -12px rgba(214,160,70,.65)}
.ov-l{background:linear-gradient(160deg,rgba(255,252,246,.8),rgba(255,248,238,.66));-webkit-backdrop-filter:blur(20px) saturate(1.7);backdrop-filter:blur(20px) saturate(1.7);box-shadow:inset 0 1px 1px #fff,inset 0 -14px 20px -16px #fff,0 20px 40px -22px rgba(60,20,20,.5)}
.ov-w{position:relative;background:rgba(24,4,11,.36);box-shadow:inset 0 2px 6px rgba(14,1,6,.45),inset 0 -1px 0 rgba(255,232,206,.3),0 0 0 1px rgba(255,232,206,.1)}.ov-w:focus-within{box-shadow:inset 0 2px 6px rgba(14,1,6,.45),0 0 0 1.5px #F0CF8E}
.ov-t{background:linear-gradient(170deg,#fff,rgba(255,240,216,.86));box-shadow:inset 0 -5px 8px -4px rgba(190,120,60,.45),inset 0 1px 1px #fff,0 4px 9px rgba(20,2,8,.4)}
.ov-g::before,.ov-c::before,.ov-a::before,.ov-l::before,.ov-d::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.2px;background:conic-gradient(from 285deg,rgba(255,255,255,.95),rgba(255,255,255,.3) 12%%,rgba(255,255,255,.08) 34%%,rgba(255,255,255,.7) 50%%,rgba(255,255,255,.18) 62%%,rgba(255,255,255,.1) 84%%,rgba(255,255,255,.95));-webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);pointer-events:none;z-index:3}
.ov-d{isolation:isolate;overflow:hidden;box-shadow:inset 0 0 0 .6px rgba(255,255,255,.35),inset 0 -12px 18px -8px rgba(255,246,222,.75),inset 0 12px 16px -12px rgba(30,6,4,.6),0 14px 22px -8px rgba(40,10,4,.6),0 3px 5px rgba(40,10,4,.35)}
.ov-p{transition:transform .6s var(--sp),filter .3s}.ov-p:active{transform:scale(1.06);filter:brightness(1.14)}
.ov-s{scrollbar-width:none}.ov-s::-webkit-scrollbar{display:none}
button,input,textarea{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}button{cursor:pointer}
:focus-visible{outline:2px solid #FFE2A8;outline-offset:3px}
.ov-wax{position:relative;isolation:isolate;background:radial-gradient(circle at 36% 28%,#C2413A,#8C1A20 46%,#5C0B14);box-shadow:inset 0 3px 4px rgba(255,210,200,.6),inset 0 -12px 18px rgba(50,0,8,.6),0 0 0 9px #7d151c,0 0 0 10px rgba(255,190,180,.35),0 20px 32px -8px rgba(60,10,10,.7)}
.ov-v{animation:ovRise .8s var(--ss) backwards}@supports(animation-timeline:view()){.ov-v{animation:ovRise linear both;animation-timeline:view();animation-range:entry 0%% entry 50%%}}
@keyframes ovFlash{0%%{opacity:0}30%%{opacity:1}100%%{opacity:0}}
@keyframes ovFall{0%%{opacity:0;transform:translate(0,0)}8%%{opacity:.9}50%%{transform:translate(22px,430px)}92%%{opacity:.8}100%%{opacity:0;transform:translate(-8px,880px)}}
@keyframes ovGooA{from{transform:translateX(12px)}to{transform:translateX(-46px)}}
@keyframes ovGooB{from{transform:translateX(-12px)}to{transform:translateX(52px)}}
@keyframes ovSheet{0%{transform:translateY(96px) scale(.88)}26%,76%{transform:none}100%{transform:translateY(96px) scale(.88)}}
@keyframes ovWave{from{transform:translateX(-4px) scaleY(1.06)}to{transform:translateX(3px) scaleY(.94)}}
@keyframes ovRipple{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(2.3)}}
@keyframes ovShoot{from{opacity:0;transform:translateY(96px) scale(.4,1.8)}}
@keyframes ovDrop{from{opacity:0;transform:translateY(-190px) scale(.5,.9)}}
@keyframes ovPing{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(3.2)}}
@keyframes ovBlob{to{border-radius:47% 53% 46% 54% / 55% 47% 53% 45%;rotate:-5deg}}
@keyframes ovIn{from{opacity:0;transform:scale(1.07);filter:blur(12px)}}
@keyframes ovInR{from{opacity:0;transform:translateX(64px)}}
@keyframes ovInL{from{opacity:0;transform:translateX(-64px)}}
@keyframes ovOut{to{opacity:0;transform:scale(.95)}}
@keyframes ovRise{from{opacity:0;transform:translateY(26px) scale(.97)}}
@keyframes ovPop{from{opacity:0;transform:scale(.6)}}
@keyframes ovSquashA{0%%{scale:1 1}28%%{scale:1.24 .84}58%%{scale:.95 1.06}80%%{scale:1.02 .99}}
@keyframes ovSquashB{0%%{scale:1 1}28%%{scale:1.24 .84}58%%{scale:.95 1.06}80%%{scale:1.02 .99}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition-duration:.01ms!important}}'''.replace('%%','%').replace('@SP@',spring(.58,13)).replace('@SS@',spring(.86,9))
FONTS='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&amp;family=Cormorant+Garamond:wght@500;600&amp;family=Great+Vibes&amp;family=Playfair+Display:wght@500;600&amp;family=Plus+Jakarta+Sans:wght@400;500;600;700&amp;display=swap">'
TPL=open(R+'src/tpl.js').read()
DATA=open(R+'src/data.js').read().strip()
LENS_SVG=open(R+'src/lens.svg').read().strip()
LENS_JS=open(R+'src/lens.js').read().strip()
def build(name,title,w,h,props,extra_css=''):
    s=open(R+f'src/{name}.html').read()
    m=s.split('\n===JS===\n'); body=m[0]; js=m[1] if len(m)>1 else 'class Component extends DCLogic { renderVals() { return {}; } }'
    def sub(x):
        x=x.replace('@@TPL@@',TPL).replace('@@DATA@@',DATA).replace('@@LENSJS@@',LENS_JS).replace('@@LENS@@',LENS_SVG)
        for k,v in IMG.items(): x=x.replace(f'@@img:{k}@@',v)
        return re.sub(r'@@i:([\w-]+)(?::(\d+))?(?::([\d.]+))?@@',lambda g:icon(g[1],int(g[2] or 22),float(g[3] or 1.7)),x)
    body=sub(body); js=sub(js)
    props=dict(props); props['$preview']={'width':w,'height':h}
    pj=json.dumps(props,ensure_ascii=False).replace('&','&amp;').replace("'",'&#39;')
    css=CSS+('\n'+sub(extra_css) if extra_css else '')
    out=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
{css}
</style>
</helmet>
{body.strip()}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{pj}'>
{js.strip()}
</script>
</body>
</html>
'''
    left=re.findall(r'@@[^@\s]{1,40}@@',out)
    if left: print('UNRESOLVED',name,left[:5])
    open(R+f'canvas/project/{name}.dc.html','w').write(out); print(name,len(out))
