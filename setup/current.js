import {createClient} from '/setup/neon.mjs'
const shortcut=location.pathname.startsWith('/live/')
const legacy='https://hirschi-web.github.io/padel/live.html?id=261226'
async function current(){
 const client=createClient({auth:{url:'https://ep-rough-fog-awwpb54i.neonauth.c-12.us-east-1.aws.neon.tech/neondb/auth',allowAnonymous:true},dataApi:{url:'https://ep-rough-fog-awwpb54i.apirest.c-12.us-east-1.aws.neon.tech/neondb/rest/v1'}})
 const {data,error}=await client.rpc('ph_current')
 if(error)throw error
 if(!data){if(shortcut)location.replace(legacy);return}
 if(!/^[a-f0-9-]{36}$/.test(data.id))throw Error()
 let url='/setup/?live='+data.id
 if(shortcut){location.replace(url);return}
 const link=document.querySelector('#live'),edit=document.querySelector('#edit')
 link.href=url
 edit.onclick=()=>location.assign('/setup/?edit='+data.id)
 let end=Number(data.time.slice(0,2))*60+Number(data.time.slice(3))+data.duration
 document.querySelector('.hint').textContent='Turnier am '+data.date.split('-').reverse().join('.')+' · '+data.time+'–'+String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0')
}
current().catch(()=>{if(shortcut)document.querySelector('p').textContent='Turnier gerade nicht erreichbar. Bitte Seite neu laden.'})
