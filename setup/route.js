const path=location.pathname.match(/^[/]([a-z0-9]{2,24}[/][0-9]{6}(?:-[0-9]+)?)[/]?$/)
if(path)location.replace('/setup/?match='+encodeURIComponent(path[1])+location.hash)
else document.querySelector('main').textContent='Seite nicht gefunden.'