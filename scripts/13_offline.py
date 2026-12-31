"""One file that works without a network: page, styles, scripts and the invented example in public/call-list-offline.html."""
import base64, re
r = lambda f: open('public/' + f, encoding='utf8').read()
js = re.sub(r'^export ', '', r('register.js'), flags=re.M); names = re.findall(r'^(?:async )?(?:function|const) (\w+)', js, re.M)
own = re.sub(r"^import .*\n", '', r('own.js')); used = sorted(set(re.findall(r'\bR\.(\w+)', own))); assert set(used) <= set(names), set(used) - set(names)
css = re.sub(r'@font-face \{.*?\}\n', '', r('style.css'))
t = r('own.html').replace('<link rel="stylesheet" href="style.css">', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'">\n<style>\n' + css + '</style>')
t = t.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">\n', '').replace('<script type="module" src="own.js"></script>\n', '').replace('  <p class="back"><a href="./">The test on public data</a></p>\n', '')
t = re.sub(r'For confidential files, <a[^>]*>.*?</a> and open it on a computer without a network\.', 'This is the offline copy. It holds everything it needs.', t)
body = '<script type="text/plain" id="example-data">' + base64.b64encode(open('public/example.zip', 'rb').read()).decode() + '</script>\n<script type="module">\nconst R = (() => {\n' + js + 'return { ' + ', '.join(used) + ' };\n})();\n' + own + '</script>\n</body>'
t = t.replace('</body>', body); assert 'src=' not in t and 'href="style' not in t; open('public/call-list-offline.html', 'w', encoding='utf8').write(t); print(len(t) // 1024, 'KB')
