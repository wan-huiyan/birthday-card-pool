import json,re
d=json.load(open('art.json')); t=open('template.html').read()
svg=lambda i: re.sub(r'^<span class="mh-art">|</span>$','',d['art'][i]['html'])
m={'HEART':svg(0),'GBALLOON':svg(1),'CAKE':svg(2),'CUP':svg(3),'SPARKLE':svg(4),'PLANT':svg(5),'STAR':svg(6),'BALLOON':d['balloon'],
   'GIFT':'<svg viewBox="0 0 64 64"><use href="#cg-pink"/></svg>'}
for k in sorted(m,key=len,reverse=True): t=t.replace('>'+k+'<','>'+m[k]+'<')
t=t.replace('url(WAND)','url("'+open('wand.datauri').read().strip()+'")')
sprite=re.search(r'const SPRITE = `(.*?)`;',open('../kit-vid-build/gift-stack.js').read(),re.S).group(1)
t=t.replace('<div id="stage">','<div id="stage">'+sprite,1)
# tick timing lives on the svg, not the path
t=re.sub(r'<svg viewBox="0 0 28 28"><path ([^>]*) style="(--d:[0-9.]+s)"/>',r'<svg viewBox="0 0 28 28" style="\2"><path \1/>',t)
open('intro.html','w').write(t)
left=re.findall(r'>(HEART|GBALLOON|CAKE|CUP|SPARKLE|PLANT|STAR|BALLOON|GIFT)<',t); print('unreplaced',left, len(t))
