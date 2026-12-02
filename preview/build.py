# Gera preview/viabilidade-previa.html (prévia sem login: mesmas telas, dados no navegador).
js = open("preview/app.js").read().replace("</script", "<\\/script")
css = open("src/app/globals.css").read() + "\n.voltar{display:none}\n"
open("preview/viabilidade-previa.html", "w").write(f'''<title>Viabilidade (prévia)</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>{css}</style>
<div id="app"><p style="padding:40px 16px">Carregando…</p></div>
<script>{js}</script>
''')
