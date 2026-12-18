const sheet = new CSSStyleSheet()
sheet.replaceSync(`
:host{all:initial;display:block;flex:none;min-width:0;color-scheme:light dark}
*{box-sizing:border-box}
section{--ink:#202523;--muted:#66716f;--edge:#0002;--bg:#fff;--soft:#eff4f3;--accent:#006859;
 color:var(--ink);background:var(--bg);font:14px/1.5 system-ui,sans-serif;
 margin:6px;border:1px solid var(--edge);border-radius:16px;overflow:hidden;text-align:left}
.dark{--ink:#f2f5f4;--muted:#adbab6;--edge:#fff2;--bg:#222625;--soft:#323937;--accent:#83dfcb;color-scheme:dark}
.float{position:fixed;bottom:16px;left:8px;width:min(324px,94vw);z-index:2147483000;box-shadow:0 6px 28px #0002}
.float.shut{width:auto}
header,.row{display:flex;align-items:center;gap:3px}
header{padding:5px}
main{padding:0 9px 9px;max-height:min(52dvh,530px);overflow:auto;overscroll-behavior:contain}
.float main{max-height:70dvh}
button,a,input,textarea,select{font:inherit;color:inherit;border:0;background:none;padding:6px 8px;border-radius:9px;min-width:0}
button,a{cursor:pointer;text-decoration:none;display:inline-block;overflow-wrap:anywhere}
button:hover,a:hover,.on,input,textarea,select{background:var(--soft)}
button:focus-visible,a:focus-visible,input:focus,textarea:focus,select:focus{outline:2px solid var(--accent);outline-offset:-2px}
.grow{flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand{font-weight:650;letter-spacing:-.3px}
.primary{background:#006859;color:white;text-align:center}
.primary:hover{background:#005245}
.accent,.on,summary{color:var(--accent)}
summary{cursor:pointer;padding:6px 3px;overflow-wrap:anywhere}
input,textarea,select{width:100%;margin:5px 0}
textarea{resize:vertical}
p,footer,label,small{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
p{margin:7px 2px}
footer{border-top:1px solid var(--edge);margin-top:8px;padding-top:4px}
[role=status]{color:var(--accent);padding:0 10px;overflow-wrap:anywhere;font-size:13px}
[role=status]:not(:empty){padding-bottom:6px}
`)
