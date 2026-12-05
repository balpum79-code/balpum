#!/usr/bin/env python3
"""화면 버전 올리기: python3 tools/bump_version.py 2.1.5
- js/bridge.js 의 APP_VERSION
- version.json 의 app
- *.html 의 js/·css/ 주소 뒤 ?v= (브라우저가 옛 파일을 쓰지 않도록)
"""
import sys, re, json, glob, os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
v=sys.argv[1]
assert re.fullmatch(r'\d+\.\d+\.\d+',v),'버전은 2.1.5 형식'
p=os.path.join(root,'js','bridge.js');s=open(p,encoding='utf-8').read()
s=re.sub(r"const APP_VERSION='[\d.]+';","const APP_VERSION='%s';"%v,s,count=1);open(p,'w',encoding='utf-8').write(s)
p=os.path.join(root,'version.json');j=json.load(open(p));j['app']=v;open(p,'w').write(json.dumps(j,ensure_ascii=False,separators=(',',':'))+'\n')
for h in glob.glob(os.path.join(root,'*.html')):
    s=open(h,encoding='utf-8').read()
    s=re.sub(r'((?:src|href)="(?:js|css)/[\w.-]+\.(?:js|css))(?:\?v=[\d.]+)?"',lambda m:m.group(1)+'?v='+v+'"',s)
    open(h,'w',encoding='utf-8').write(s)
print('버전',v,'적용')
