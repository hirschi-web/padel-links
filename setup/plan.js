const twelve=[[0, 5, 3, 6, 1, 4, 2, 7], [6, 8, 7, 9, 4, 10, 5, 11], [9, 2, 11, 0, 8, 3, 10, 1], [0, 4, 1, 5, 2, 6, 3, 7], [4, 8, 6, 10, 5, 9, 7, 11], [9, 1, 10, 2, 8, 0, 11, 3], [0, 3, 7, 4, 1, 2, 6, 5], [6, 7, 11, 10, 4, 5, 9, 8], [9, 11, 3, 1, 8, 10, 2, 0]];
const six=['ACDF','BCEF','ADBF','AECD','BEDF','ABCF','BDCE','AFDE','ACBE'].map(x=>Array.from(x,c=>c.charCodeAt(0)-65))
const seq=n=>Array.from({length:n},(_,i)=>i),rand=n=>Math.floor(Math.random()*n)
function shuffle(x){for(let i=x.length-1;i;i--){let j=rand(i+1);[x[i],x[j]]=[x[j],x[i]]}return x}
function options(n,c,d,target){
 return seq(31).map(x=>x+10).map(slot=>{
 let r=Math.floor(d/slot),g=r*c*4/n,rest=d-r*slot
 return {slot,r,g,rest,cost:(Number.isInteger(g)?0:200)+(r>=3?0:50)+Math.abs(slot-target)*2+rest}
 }).filter(x=>x.g>=1).sort((a,b)=>a.cost-b.cost)
}
function evaluate(rows,n){
 let players=seq(n).map(()=>({p:new Map,o:new Map,pause:[],run:0,max:0,game:0,places:{}})),overlap=0,repeat=0,doubles=0,teams=new Map()
 rows.forEach((row,r)=>{
 players.forEach((v,i)=>{
 let j=row.indexOf(i)
 if(j<0){if(v.pause.at(-1)===r)doubles++;v.pause.push(r+1);v.run=0;return}
 v.game++;v.max=Math.max(v.max,++v.run)
 let k=j>>2;v.places[k]=(v.places[k]||0)+1
 const a=row[j^1],b=row[j^2],c=row[j^3]
 if(v.last===a)repeat++
 v.last=a
 v.p.set(a,(v.p.get(a)||0)+1)
 for(let t of [b,c])v.o.set(t,(v.o.get(t)||0)+1)
 if(i<a){let key=i*n+a,old=teams.get(key)||new Set;if(old.has(b)||old.has(c))overlap++;old.add(b);old.add(c);teams.set(key,old)}
 })
 })
 return {players,overlap,repeat:repeat/2,doubles}
}
function generate(n,c,r){
 let ids=shuffle(seq(n)),m=c*4
 if(r===9&&n===6*c&&c<=2)return (c===1?six:twelve).map(row=>row.map(i=>ids[i]))
 let best,low=Infinity
 for(let run=0;run<24;run++){
 let rows=[],p=new Int16Array(n*n),o=new Int16Array(n*n),z=new Int16Array(n*c),last=seq(n).map(()=>-1),value=0
 let queue=shuffle(ids.slice())
 for(let t=0;t<r;t++){
 let line,score=Infinity,active=queue.splice(0,m)
 for(let trial=0;trial<120;trial++){
 shuffle(active);let s=0
 for(let j=0;j<m;j++){
 let a=active[j],b=active[j^1],u=active[j^2],v=active[j^3]
 s+=40*p[a*n+b]+7*o[a*n+u]+7*o[a*n+v]+z[a*c+(j>>2)]+(last[a]===b?80:0)
 if(p[a*n+b]&&(o[a*n+u]||o[a*n+v]))s+=10
 }
 if(s<score){score=s;line=active.slice()}
 }
 value+=score;rows.push(line)
 line.forEach((a,j)=>{last[a]=line[j^1];p[a*n+line[j^1]]++;o[a*n+line[j^2]]++;o[a*n+line[j^3]]++;z[a*c+(j>>2)]++})
 queue.push(...active.sort((a,b)=>ids.indexOf(a)-ids.indexOf(b)))
 // Keep playing time balanced by giving priority to those with fewer matches.
 const count=seq(n).map(i=>rows.reduce((s,x)=>s+Number(x.includes(i)),0))
 queue.sort((a,b)=>count[a]-count[b])
 }
 let stat=evaluate(rows,n)
 value+=stat.overlap*500+stat.doubles*300+stat.players.reduce((s,v)=>s+Math.max(0,v.max-3)*20,0)
 if(value<low){best=rows;low=value}
 }
 return best
}
export {generate,evaluate,options,seq}
