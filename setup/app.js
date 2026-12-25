import {createClient} from './neon.mjs'
import {generate,evaluate,options,seq} from './plan.js'
const client=createClient({auth:{url:'https://ep-rough-fog-awwpb54i.neonauth.c-12.us-east-1.aws.neon.tech/neondb/auth',allowAnonymous:true},dataApi:{url:'https://ep-rough-fog-awwpb54i.apirest.c-12.us-east-1.aws.neon.tech/neondb/rest/v1'}})
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),nav=$('nav'),account=$('#account')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(id,label,style='')=>'<button type="button" class="'+style+'" id="'+id+'">'+label+'</button>'
const date=d=>d.split('-').reverse().join('.'),base=location.origin+location.pathname,query=new URLSearchParams(location.search)
let admin=false,user,members=[],timer,draft,screen=0
function notice(msg=''){let el=$('aside');el.textContent=msg;el.hidden=!msg;if(msg)el.scrollIntoView({block:'nearest'})}
function safe(fn){return async event=>{event?.preventDefault();let b=event?.currentTarget;if(b)b.disabled=true;notice()
 try{await fn(event)}catch(e){notice(e.public||'Vorgang fehlgeschlagen. Bitte Anmeldung, Freigabe und Verbindung prüfen und die Seite neu laden.')}finally{if(b)b.disabled=false}}}
function fail(msg){throw {public:msg}}
const click=(s,fn)=>$(s).onclick=safe(fn)
function show(html,tab=''){clearInterval(timer);screen++;main.innerHTML=html;all('nav button').forEach(b=>b.classList.toggle('on',b.id===tab));window.scrollTo(0,0)}
async function rpc(op,payload={}){
 const {data,error}=await client.rpc('ph_setup',{op,payload})
 if(error?.message?.includes('refresh'))fail('Inzwischen geändert. Bitte neu laden.')
 if(error?.message?.includes('limit'))fail('Tageslimit erreicht.')
 if(error||!data)throw Error()
 return data
}
function login(){
 show('<section class="center"><h1>Anmelden</h1><p>Erstelle und verwalte deine Americano-Turniere.</p>'+btn('google','Mit Google anmelden','wide')+'<p></p><form><label>E-Mail-Adresse<input type="email" autocomplete="email" required id="mail"></label><button class="wide go">Einmalcode anfordern</button></form><p></p><small>Beim ersten Mal ist eine Freigabe durch den Administrator nötig. Für die Live-Ansicht genügt der Turnierlink.</small></section>')
 click('#google',async()=>{let r=await client.auth.signIn.social({provider:'google',callbackURL:base});if(r.error)throw Error()})
 $('form').onsubmit=safe(async()=>{
 let email=$('#mail').value.trim(),button=$('form button');button.disabled=true
 try{
 const r=await client.auth.emailOtp.sendVerificationOtp({email,type:'sign-in'})
 if(r.error)fail('Code konnte nicht gesendet werden. Bitte E-Mail prüfen oder später erneut versuchen.')
 show('<section class="center"><h1>Einmalcode</h1><p>Bitte prüfe dein Postfach und den Spamordner für '+esc(email)+'.</p><form><label>Code eingeben<input required autocomplete="one-time-code" inputmode="numeric" id="otp" maxlength="10"></label><button class="wide go">Anmelden</button></form>'+btn('back','Zurück','wide')+'</section>')
 click('#back',login);$('#otp').focus()
 $('form').onsubmit=safe(async()=>{let res=await client.auth.signIn.emailOtp({email,otp:$('#otp').value.trim()});if(res.error)fail('Code ungültig oder abgelaufen. Bitte erneut versuchen.');location.replace(base)})
 }finally{button.disabled=false}
 })
}
async function start(){
 if(query.has('match'))return guest(query.get('match'))
 if(query.has('live'))return watch(query.get('live'))
 let response=await client.auth.getSession()
 if(!response.data?.user||response.data.user.isAnonymous)return login()
 account.hidden=false
 account.onclick=()=>{if(confirm('Von Padel Hirsch abmelden?'))safe(async()=>{let r=await client.auth.signOut();if(r.error)throw Error();location.replace(base)})()}
 account.textContent='Abmelden'
 user=await rpc('status');admin=user.state==='admin'
 if(!admin&&user.state!=='active'){
 show('<section class="center"><h1>'+({new:'Zugang anfragen',pending:'Freigabe ausständig',disabled:'Zugang deaktiviert'})[user.state]+'</h1><p>'+esc(user.email)+'</p>'+(user.state==='new'?'<p>Dein Name und deine E-Mail-Adresse werden dem Administrator zur Freigabe angezeigt.</p>'+btn('request','Freigabe anfragen','go wide'):user.state==='pending'?'<p>Deine Anfrage liegt vor. Nach der Freigabe kannst du Turniere erstellen.</p>'+btn('reload','Status prüfen','wide'):'<p>Bitte wende dich an den Administrator.</p>')+'</section>')
 if($('#request'))click('#request',async()=>{await rpc('request');location.reload()})
 if($('#reload'))click('#reload',()=>location.reload())
 return
 }
 nav.innerHTML=btn('new','Neu')+btn('events',admin?'Alle Turniere':'Meine Turniere')+(admin?btn('users','Benutzer'):'')
 click('#new',()=>form());click('#events',list)
 if(admin){click('#users',people);await refresh()}
 if(query.has('edit'))return openEvent(query.get('edit'))
 form()
}
async function refresh(){members=(await rpc('members')).members;let count=members.filter(m=>m.state==='pending').length;$('#users').textContent='Benutzer'+(count?' ('+count+')':'')}
async function people(){
 const token=screen;await refresh();if(screen!==token)return
 show('<h1>Benutzer</h1><label>Name oder E-Mail suchen<input type="search" id="search"></label><div id="results"></div>','users')
 function render(){
 let term=$('#search').value.toLowerCase()
 $('#results').innerHTML=Object.entries({pending:'Offen',active:'Aktiv',disabled:'Deaktiviert'}).map(([state,title])=>{
 let group=members.filter(m=>m.state===state&&(m.name+' '+m.email).toLowerCase().includes(term))
 return '<h2>'+title+' ('+group.length+')</h2>'+group.map(m=>'<div class="item row"><div><b>'+esc(m.name)+'</b><small>'+esc(m.email)+'</small></div><div class="actions">'+(state!=='active'?btn('yes'+members.indexOf(m),state==='pending'?'Freischalten':'Aktivieren','go'):'')+(state!=='disabled'?btn('no'+members.indexOf(m),state==='pending'?'Ablehnen':'Deaktivieren','danger'):'')+'</div></div>').join('')
 }).join('')
 members.forEach((m,i)=>['yes','no'].forEach(action=>{
 let sel='#'+action+i;if(!$(sel))return
 click(sel,async()=>{if(!confirm($(sel).textContent+' – '+m.email+'?'))return
 await rpc('change',{uid:m.uid,state:action==='yes'?'active':'disabled',previous:m.state});await people()})
 }))
 }
 $('#search').oninput=render;render()
}
async function list(){
 const token=screen,{events,legacy}=await rpc('list');if(token!==screen)return
 show('<h1>'+(admin?'Alle Turniere':'Meine Turniere')+'</h1>'+(!events.length?'<p>Noch keine neuen Turniere.</p>':'')+events.map((e,i)=>'<div class="item row"><div><b>'+esc(date(e.date)+' · '+e.time)+'</b><small>'+e.n+' Spieler · '+e.c+' '+(e.c===1?'Platz':'Plätze')+' '+esc(e.owner)+'</small></div>'+btn('ev'+i,'Öffnen')+'</div>').join('')+(admin?'<h2>Bisherige Turniere ('+legacy.length+')</h2><p><a href="https://hirschi-web.github.io/padel/setup.html">Bisheriges Setup öffnen</a></p>'+legacy.map(e=>'<div class="item"><a href="https://hirschi-web.github.io/padel/live.html?id='+encodeURIComponent(e.id)+'">'+esc(e.title||e.id)+'</a></div>').join(''):''),'events')
 events.forEach((e,i)=>click('#ev'+i,()=>openEvent(e.id)))
}
const field=(id,label,type,value,attrs='')=>'<label>'+label+'<input required id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>'
const value=id=>$('#'+id).value.trim(),num=id=>Number(value(id))
const clock=m=>[Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':')
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
function form(prev){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna'}).format(new Date())
 show('<h1>Neues Turnier</h1><p>Americano · wechselnde Partner</p><form><div class="split"><div><div class="grid">'+field('date','Datum','date',prev?.date||today,'min="2020-01-01" max="2100-12-31"')+field('time','Beginn','time',prev?.time||'11:00')+field('n','Spieler','number',prev?.names.length||6,'min="4" max="24"')+field('c','Plätze','number',prev?.courts.length||1,'min="1" max="6"')+field('dur','Dauer (Min.)','number',prev?.duration||180,'min="60" max="360"')+field('target','Spielzeit je Runde (Min.)','number',prev?.slot||20,'min="10" max="40"')+'</div><div id="courts" class="grid"></div><h2>Vorschläge</h2><div id="options"></div></div><div><h2>Spieler</h2><div class="grid" id="names"></div><p></p><details><summary>Namensliste einfügen</summary><p>Vier oder mehr Zeilen aus WhatsApp kopieren oder Namen mit Komma trennen.</p><input id="paste" placeholder="Namen hier einfügen" aria-label="Namensliste"></details><button class="wide go" id="preview">Spielplan prüfen →</button><p></p><small>Vor dem Speichern siehst du die Verteilung von Pausen, Partnern und Gegnern. Der öffentliche Link enthält den Vornamen des Veranstalters und das Datum. Im Spielplan sind die eingegebenen Namen sichtbar.</small></div></div></form>'+(admin?'<p></p><a href="https://hirschi-web.github.io/padel/setup.html">Erweitertes Setup · Gruppen und K.O.</a>':''),'new')
 let names=prev?.names.slice()||[],courts=prev?.courts.slice()||['3','1','2','4','5','6']
 function draw(){
 all('#names input').forEach((el,i)=>names[i]=el.value)
 all('#courts input').forEach((el,i)=>courts[i]=el.value)
 let n=num('n'),c=num('c')
 if(!Number.isInteger(n)||n<4||n>24||!Number.isInteger(c)||c<1||c>6)return
 $('#names').innerHTML=seq(n).map(i=>field('p'+i,'Spieler '+(i+1),'text',names[i]||'','maxlength="36" autocomplete="off"')).join('')
 $('#courts').innerHTML=seq(c).map(i=>field('c'+i,'Platz '+(i+1)+' · Name / Nr.','text',courts[i]||i+1,'maxlength="36"')).join('')
 suggest()
 }
 function suggest(){
 let n=num('n'),c=num('c'),d=num('dur'),t=num('target')
 let opts=options(n,c,d,t),choices=opts.slice(0,3)
 if(!choices.some(o=>o.slot===t)&&opts.some(o=>o.slot===t))choices[2]=opts.find(o=>o.slot===t)
 let msg=n<c*4?'Für '+c+' Plätze brauchst du mindestens '+4*c+' Spieler.':minutes(value('time'))+d>1440?'Bitte vor Mitternacht beenden.':!choices.length?'Die Zeit reicht nicht für alle Spieler.':''
 $('#preview').disabled=!!msg
 $('#options').innerHTML=msg?'<p class="warn">'+msg+'</p>':'<p>Bis '+clock(minutes(value('time'))+d)+' Uhr</p>'+choices.map((o,i)=>'<label class="item row"><input type="radio" name="choice" value="'+o.slot+'" '+(i?'':'checked')+'><div><b>'+o.r+' × '+o.slot+' Min.'+(i?'':' · Vorschlag')+'</b><small>'+(Number.isInteger(o.g)?o.g+' Spiele · '+o.g*o.slot+' Min. pro Person':Math.floor(o.g)+'–'+Math.ceil(o.g)+' Spiele · ungleich')+(o.rest?' · '+o.rest+' Min. Rest':'')+'</small></div></label>').join('')
 }
 $('#paste').onpaste=safe(e=>{let a=e.clipboardData.getData('text').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);if(a.length<4||a.length>24)fail('Bitte 4 bis 24 Namen einfügen.');$('#n').value=a.length;draw();a.forEach((v,i)=>$('#p'+i).value=v);$('#paste').parentElement.open=false})
 for(let s of ['#n','#c'])$(s).onchange=draw
 for(let s of ['#target','#dur','#time'])$(s).oninput=suggest
 draw()
 $('form').onsubmit=safe(async()=>{
 let names=all('#names input').map(x=>x.value.trim()),courts=all('#courts input').map(x=>x.value.trim())
 for(let a of [names,courts])if(a.some(x=>!x||x.length>36||/[<>]/.test(x))||new Set(a.map(x=>x.toLowerCase())).size!==a.length)fail('Bitte eindeutige Namen und Plätze mit 1–36 Zeichen angeben.')
 let slot=Number($('input[name=choice]:checked').value),duration=num('dur')
 draft={names,courts,slot,duration,date:value('date'),time:value('time'),rounds:generate(names.length,courts.length,Math.floor(duration/slot))}
 preview()
 })
}
function audit(p){
 let s=evaluate(p.rounds,p.names.length),games=s.players.map(x=>x.game),issues=[]
 if(Math.min(...games)!==Math.max(...games))issues.push('ungleiche Spielzeit')
 if(s.doubles)issues.push(s.doubles+' Doppelpausen')
 if(s.overlap)issues.push(s.overlap+' Teamwiederholungen mit gleichen Gegnern')
 if(s.repeat)issues.push(s.repeat+' direkte Partnerwiederholungen')
 if(s.players.some(x=>x.max>3)&&games.some(g=>g<p.rounds.length))issues.push('mehr als drei Spiele am Stück')
 return '<div class="item"><b>'+p.rounds.length+' × '+p.slot+' Minuten · '+p.courts.length*p.rounds.length+' Spiele</b><p class="'+(issues.length?'warn':'ok')+'">'+(issues.length?'Bitte prüfen – '+issues.join(', '):'Gleiche Spielzeit · keine Doppelpausen · bei doppelten Teams wechseln beide Gegner')+'</p><div class="scroll"><table><tr><th>Name</th><th>Min.</th><th>Partner</th><th>Gegner</th><th>Pausen (Runde)</th><th>Je Platz</th></tr>'+s.players.map((v,i)=>'<tr><td>'+esc(p.names[i])+'</td><td>'+v.game*p.slot+'</td><td>'+v.p.size+'</td><td>'+v.o.size+'</td><td>'+(v.pause.join(', ')||'–')+'</td><td>'+p.courts.map((_,j)=>v.places[j]||0).join(' / ')+'</td></tr>').join('')+'</table></div><small>Partner und Gegner zählen jeweils unterschiedliche Personen.</small></div>'
}
function heading(p){return '<h1>Americano · '+esc(date(p.date))+'</h1><p>'+esc(p.time)+'–'+clock(minutes(p.time)+p.duration)+' Uhr · '+p.names.length+' Spieler · '+esc(p.courts.join(' / '))+'</p>'}
function schedule(p,scores={},edit=false){
 let team=(r,j)=>esc(p.names[r[j]]+' & '+p.names[r[j+1]])
 return p.rounds.map((row,i)=>'<section class="item"><h3>'+clock(minutes(p.time)+i*p.slot)+' Uhr · Runde '+(i+1)+'</h3>'+p.courts.map((court,j)=>{
 let idx=i*p.courts.length+j,x=scores[idx]
 return '<div class="match"><small>Platz '+esc(court)+'</small><div>'+team(row,j*4)+' <small>gegen</small> '+team(row,j*4+2)+'</div>'+(edit?'<div class="score">'+[0,1].map(a=>'<input aria-label="Games Team '+(a+1)+'" type="number" inputmode="numeric" min="0" max="99" value="'+(x?.[a]??'')+'">').join(' : ')+btn('save'+idx,'Speichern')+'</div>':x?'<b class="ok">'+x.join(' : ')+'</b>':'')+'</div>'
 }).join('')+(row.length<p.names.length?'<small>Pause · '+esc(p.names.filter((_,k)=>!row.includes(k)).join(', '))+'</small>':'')+'</section>').join('')
}
function preview(){
 let p=draft
 show(heading(p)+audit(p)+'<div class="actions">'+btn('back','Ändern')+btn('again','Neu mischen')+btn('create','Turnier erstellen','go')+'</div>'+schedule(p),'new')
 click('#back',()=>form(p));click('#again',()=>{p.rounds=generate(p.names.length,p.courts.length,p.rounds.length);preview()})
 click('#create',async()=>{if($('.warn')&&!confirm('Verteilung trotz der angezeigten Einschränkungen übernehmen?'))return
 let result=await rpc('create',p);location.replace(base+'?edit='+result.id)})
}
function ranking(p,scores){
 let stats=p.names.map((name,i)=>({name,i,g:0,w:0,d:0,diff:0,m:0}))
 p.rounds.forEach((row,r)=>row.forEach((i,j)=>{
 let score=scores[r*p.courts.length+(j>>2)];if(!score)return
 let a=score[(j>>1)%2],b=score[1-((j>>1)%2)],v=stats[i]
 v.g+=a;v.w+=Number(a>b);v.d+=Number(a===b);v.diff+=a-b;v.m++
 }))
 stats.sort((a,b)=>b.g-a.g||b.w-a.w||b.d-a.d||b.diff-a.diff||p.rounds.flat().indexOf(a.i)-p.rounds.flat().indexOf(b.i))
 return '<h2>Tabelle</h2><div class="scroll"><table><tr><th>Rang</th><th>Name</th><th>Sp.</th><th>Games</th><th>Siege</th><th>Remis</th><th>+/−</th></tr>'+stats.map((v,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(v.name)+'</td><td>'+v.m+'</td><td>'+v.g+'</td><td>'+v.w+'</td><td>'+v.d+'</td><td>'+v.diff+'</td></tr>').join('')+'</table></div><small>Bei Gleichstand nach Differenz entscheidet die ausgeloste Reihenfolge im Plan.</small>'
}
async function share(url){
 if(navigator.share){try{await navigator.share({title:'Padel Hirsch',url});return}catch(e){if(e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(url);notice('Link kopiert.')}catch{prompt('Link kopieren',url)}
}
async function openEvent(id){
 let token=screen,e=await rpc('open',{id});if(screen!==token)return
 const link=await access(id,false);if(token!==screen)return
 let p=e.plan,url=link.route?location.origin+'/'+link.route:base+'?live='+id
 show(heading(p)+'<div class="actions">'+btn('share','Live-Link teilen','go')+'<a class="btn" href="'+esc(url)+'">Live-Ansicht</a>'+btn('copy','Duplizieren')+'</div>'+ (link.route?'<div class="item" id="manage"></div>':'')+(admin?'<details><summary>Startseite verwalten</summary><p>Nur für den Administrator · der bisherige Direktlink bleibt gültig.</p>'+btn('feature','Als aktuelles Turnier festlegen')+'</details>':'')+'<div id="ranking">'+ranking(p,e.scores)+'</div><details><summary>Verteilung prüfen</summary>'+audit(p)+'</details><h2>Ergebnisse</h2>'+schedule(p,e.scores,true),'events')
 if(link.route)manage(id,link,url)
 click('#share',()=>share(url));click('#copy',()=>form({...p,date:null}))
 if(admin)click('#feature',async()=>{if(confirm('Auf padel-hirsch.at und unter /live/ als aktuelles Turnier anzeigen?')){await rpc('feature',{id});notice('Veröffentlicht · https://padel-hirsch.at/live/')}})
 bindScores(e,change=>rpc('score',{id,...change}))
}
function bindScores(e,save){
 let p=e.plan
 all('.score').forEach((row,index)=>{
 let button=row.querySelector('button')
 click('#'+button.id,async()=>{
 let fields=[...row.querySelectorAll('input')],v=fields.map(f=>f.value)
 if(fields.some(f=>!f.validity.valid)||v.filter(Boolean).length===1)fail('Bitte beide Ergebnisse von 0 bis 99 eingeben.')
 let score=v[0]?v.map(Number):null,previous=e.scores[index]??null
 if(!score&&(!previous||!confirm('Ergebnis entfernen?')))return
 let updated=await save({index,score,previous});e.scores[index]=updated.scores[index]??null
 if(row.isConnected){$('#ranking').innerHTML=ranking(p,e.scores);button.textContent='Gespeichert ✓'}
 })
 row.oninput=()=>button.textContent='Speichern'
 })
}
async function watch(id){
 if(!/^[a-f0-9-]{36}$/.test(id))fail('Ungültiger Turnierlink.')
 let last=''
 async function load(){
 let {data,error}=await client.rpc('ph_watch',{event_id:id})
 if(error||!data)fail('Spielplan gerade nicht verfügbar. Bitte den Link prüfen oder neu laden.')
 notice();if(JSON.stringify(data)===last)return
 last=JSON.stringify(data);let y=window.scrollY
 main.innerHTML=heading(data.plan)+btn('share','Live-Link teilen','go')+ranking(data.plan,data.scores)+'<h2>Spielplan</h2>'+schedule(data.plan,data.scores)
 click('#share',()=>share(base+'?live='+id));window.scrollTo(0,y)
 }
 await load();timer=setInterval(()=>{if(!document.hidden)load().catch(()=>notice('Verbindung unterbrochen. Neuer Versuch folgt.'))},20000)
}
async function access(id,renew){
 const {data,error}=await client.rpc('ph_share',{eid:id,renew})
 if(error||!data)throw Error()
 return data
}
function manage(id,link,url){
 const el=$('#manage')
 const expiry=new Date(link.expires).toLocaleString('de-AT',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'})
 el.innerHTML='<h3>Links für Gäste</h3><p>'+esc(url)+'</p>'+(link.code?'<div class="actions">'+btn('scoreShare','Score-Link teilen')+btn('renew','Score-Link erneuern')+'</div><small>Wer diesen Link hat, kann bis '+esc(expiry)+' Uhr (Wien) Ergebnisse eintragen und korrigieren. Nur an ausgewählte Gäste senden.</small>':'<p>Score-Link abgelaufen. Die Live-Ansicht bleibt erhalten.</p>')
 if(!link.code)return
 click('#scoreShare',()=>share(url+'/#'+link.code))
 click('#renew',async()=>{
 if(!confirm('Bisherigen Score-Link sofort ungültig machen? Der Live-Link bleibt gleich.'))return
 let updated=await access(id,true)
 if(el.isConnected){manage(id,updated,url);notice('Neuer Score-Link erstellt. Bitte erneut teilen.')}
 })
}
async function guest(slug){
 if(!/^[a-z0-9]{2,24}[/][0-9]{6}(-[0-9]+)?$/.test(slug))return show('<h1>Ungültiger Link</h1>')
 const url=location.origin+'/'+slug,code=location.hash.slice(1)
 history.replaceState(null,'',url+(code?'/#'+encodeURIComponent(code):''))
 window.onhashchange=()=>location.reload()
 async function read(change=null){
 const {data,error}=await client.rpc('ph_match',{slug,code,change})
 if(error||!data)fail('Verbindung fehlgeschlagen. Bitte neu laden.')
 if(data.missing)fail('Turnier nicht gefunden. Bitte den Link prüfen.')
 return data
 }
 let e=await read(),p=e.plan
 function render(){
 show(heading(p)+(code?(e.allowed?'<p class="ok">Score-Zugang · Ergebnisse bearbeiten</p>':'<p class="warn">Score-Link ungültig, abgelaufen oder kurz gesperrt. Bitte nach einer Minute erneut versuchen oder einen neuen Link anfordern.</p>'):'')+btn('share','Live-Link teilen','go')+'<div id="ranking">'+ranking(p,e.scores)+'</div><h2>Spielplan</h2>'+schedule(p,e.scores,e.allowed===true))
 click('#share',()=>share(url))
 if(e.allowed)bindScores(e,async change=>{
 const updated=await read(change)
 if(!updated.allowed){e=updated;render();fail('Score-Zugang nicht mehr gültig.')}
 if(updated.conflict)fail('Ergebnis inzwischen geändert. Bitte neu laden.')
 return updated
 })
 }
 render()
 if(!code)timer=setInterval(async()=>{
 if(document.hidden)return
 try{let fresh=await read();notice();if(JSON.stringify(fresh.scores)!==JSON.stringify(e.scores)){
 const y=scrollY;e=fresh;main.querySelector('#ranking').innerHTML=ranking(p,e.scores)
 all('section.item').forEach(el=>el.remove());main.insertAdjacentHTML('beforeend',schedule(p,e.scores));window.scrollTo(0,y)
 }}catch{notice('Verbindung unterbrochen. Neuer Versuch folgt.')}
 },20000)
}
safe(start)()
