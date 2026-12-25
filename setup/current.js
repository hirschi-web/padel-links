import {createClient} from '/setup/neon.mjs'
const shortcut=location.pathname.startsWith('/live/')

async function current(){
 const client=createClient({auth:{url:'https://ep-rough-fog-awwpb54i.neonauth.c-12.us-east-1.aws.neon.tech/neondb/auth',allowAnonymous:true},dataApi:{url:'https://ep-rough-fog-awwpb54i.apirest.c-12.us-east-1.aws.neon.tech/neondb/rest/v1'}})
 const {data,error}=await client.rpc('ph_current')
 if(error)throw error
 if(!data){
   if(!shortcut)return
   const response=await fetch('/',{cache:'no-store'})
   if(!response.ok)throw Error()
   const home=new DOMParser().parseFromString(await response.text(),'text/html')
   const url=new URL(home.querySelector('#live').getAttribute('href'))
   if(url.origin!=='https://hirschi-web.github.io'||url.pathname!=='/padel/live.html'||!url.searchParams.get('id'))throw Error()
   location.replace('https://hirschi-web.github.io/padel/live.html?id='+encodeURIComponent(url.searchParams.get('id')))
   return
 }
 if(!/^[a-f0-9-]{36}$/.test(data.id))throw Error()
 let url=data.route?'/'+data.route:'/setup/?live='+data.id
 if(shortcut){location.replace(url);return}
 const link=document.querySelector('#live'),edit=document.querySelector('#edit')
 link.href=url
 edit.onclick=()=>location.assign('/setup/?edit='+data.id)
 let end=Number(data.time.slice(0,2))*60+Number(data.time.slice(3))+data.duration
 document.querySelector('.hint').textContent='Turnier am '+data.date.split('-').reverse().join('.')+' · '+data.time+'–'+String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0')
}
current().catch(()=>{if(shortcut)document.querySelector('p').textContent='Turnier gerade nicht erreichbar. Bitte Seite neu laden.'})
