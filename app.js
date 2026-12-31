const $=id=>document.getElementById(id)
const money=n=>'Rs '+n.toLocaleString('en-US',{maximumFractionDigits:2})
const iso=d=>d.toISOString().slice(0,10)
const pkTime=()=>new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit'})
function stamp(r){
 const d=new Date(r.date+'T12:00:00Z')
 const day=['Itwaar','Peer','Mangal','Budh','Jumeraat','Jumma','Hafta'][d.getUTCDay()]
 const date=d.toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
 if(!r.time)return day+' · '+date
 const [h,m]=r.time.split(':')
 return day+' · '+date+'\n'+(h%12||12)+':'+m+(+h>=12?' PM':' AM')+' PKT'
}
function tick(){
 if(!$('time').dataset.manual&&document.activeElement!==$('time'))$('time').value=pkTime()
 $('clock').textContent=pkTime()+' PKT'
}
$('time').oninput=()=>{$('time').dataset.manual='1'}
tick()
setInterval(tick,10000)
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
$('day').value=$('date').value=today
$('date').max=today
const key='dukaan.v1'
let rows=[],version=-1,busy=false
async function request(action,data={}){
 const response=await fetch('/api/book',{method:'POST',headers:{'Content-Type':'application/json','X-Dukaan':'1'},body:JSON.stringify({action,...data})})
 if(response.status===401){
  $('shop').hidden=true
  $('login').hidden=false
  throw Error('Dobara login karein')
 }
 if(response.status===409)throw Error('Doosre device par record badla hai. Reload kar ke entry dobara karein.')
 if(!response.ok)throw Error('Database se rabta nahi hua. Reload karein.')
 return response.json()
}
async function refresh(action='read'){
 if(busy)return
 busy=true
 try{
  const result=await request(action,{pass:action==='login'?$('pass').value:undefined})
  $('pass').value=''
  if(version!==result.version){
    rows=result.entries
    version=result.version
    render();update()
  }
  $('importOld').hidden=rows.length>0||!localStorage.getItem(key)
  $('login').hidden=true
  $('shop').hidden=false
  $('sync').textContent='Cloud • Updated '+pkTime()+' PKT'
 }catch(err){$('error').textContent=$('sync').textContent=err.message}
 finally{busy=false}
}
$('login').onsubmit=e=>{e.preventDefault();refresh('login')}
$('logout').onclick=async()=>{try{await request('logout');location.reload()}catch(err){alert(err.message)}}
$('importOld').onclick=async()=>{
 try{
 const old=JSON.parse(localStorage.getItem(key))
 if(!rows.length&&confirm(old.length+' purani entries cloud mein save karein?'))await commit(old)
 }catch(err){alert(err.message)}
}
setInterval(()=>{if(!document.hidden&&!$('shop').hidden)refresh()},30000)
function statusButtons(entry,balances){
 const box=document.createElement('div')
 box.className='paymentState'
 const id=entry.index, row=rows[id]
 const left=balances.get(id)
 const pending=left===undefined?!!row.pending:left>1e-7
 const currentVersion=version
 for(const [label,wantPending] of [['✓ Done',false],['◷ Pending',true]]){
  const button=document.createElement('button')
  button.textContent=label
  button.className=wantPending?'waiting':'received'
  button.setAttribute('aria-pressed',String(pending===wantPending))
  button.onclick=async()=>{
    if(pending===wantPending)return
    if(version!==currentVersion)return
    const next={...row,pending:wantPending}
    const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
    if(wantPending){
      if(left!==undefined&&!row.paidOn)return alert('Is bikri ki wasooli alag entry mein hai. Us wasooli ko Pending karein.')
      delete next.paidOn
      delete next.paidAmount
      delete next.channel
      if(row.type==='Sale'&&!row.customer.trim()){
        const customer=prompt('Baqaya ke liye customer ka naam ya phone')
        if(!customer?.trim())return
        next.customer=customer.trim()
      }
    }else{
      next.paidOn=date
      if(row.type==='Sale'){
        const channel=prompt(money(left)+' wasool huay? Cash ya Online likhein',row.mode==='Online'?'Online':'Cash')
        if(channel===null)return
        next.channel=({cash:'Cash',online:'Online'})[channel.trim().toLowerCase()]
        if(!['Cash','Online'].includes(next.channel))return alert('Cash ya Online chunein')
        next.paidAmount=(row.paidAmount||0)+left
        next.pending=false
      }
    }
    try{await commit(rows.map((r,i)=>i===id?next:r))}
    catch(err){alert(err.message)}
  }
  box.append(button)
 }
 if(left>1e-7){
   const note=document.createElement('small')
   note.textContent='Baqaya '+money(left)
   box.append(note)
 }
 return box
}
function table(id,heads,data){
 const node=$(id)
 node.replaceChildren()
 if(!data.length){node.textContent='Abhi koi record nahi';return}
 const t=document.createElement('table')
 for(const [i,line] of [heads,...data].entries()){
   const tr=t.insertRow()
   for(const value of line){
     const cell=document.createElement(i?'td':'th')
     cell.dataset.label=heads[tr.cells.length]
     if(value instanceof HTMLElement)cell.append(value)
     else cell.textContent=value
     if(id==='history'&&i&&tr.cells.length===1){
       const pill=document.createElement('span')
       pill.className='pill '+value
       pill.textContent=({Sale:'Bikri',Purchase:'Kharidari',Recovery:'Wasooli',Expense:'Kharcha'})[value]
       cell.replaceChildren(pill)
     }
     tr.append(cell)
   }
 }
 node.append(t)
}
function render(){
 let start=$('day').value||today,end=start
 const d=new Date(start),p=$('period').value
 if(p==='Hafta'){
   d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
   start=iso(d)
   d.setUTCDate(d.getUTCDate()+6)
   end=iso(d)
 }
 if(p==='Mahina'){
   start=start.slice(0,8)+'01'
   d.setUTCMonth(d.getUTCMonth()+1,0)
   end=iso(d)
 }
 if(p==='Sab'){start='';end=today}
 $('range').textContent=(start?start+' — ':'Shuru se ')+end+' · Stock aur udhaar aakhri tareekh tak'
 const {totals:t,entries,stock,dues}=calculate(rows,start,end)
 $('cards').innerHTML=['Net profit','Bikri','Kharidari','Bikay maal ki laagat','Kharchay'].map((s,i)=>'<article>'+s+'<b>'+money([t.Profit,t.Sale,t.Purchase,t.Cost,t.Expense][i])+'</b></article>').join('')
 $('summary').textContent='Wasool huay  •  Cash '+money(t.Cash)+'   /   Online '+money(t.Online)
 const {balances}=calculate(rows)
 table('history',['Din / Waqt','Type','Naam','Qty × Rate','Payment','Total','Status'],entries.reverse().map(r=>[stamp(r),r.type,r.name+(r.customer?' / '+r.customer:''),['Purchase','Sale'].includes(r.type)?r.qty+' '+r.unit+' × '+r.rate:'—',r.channel||(r.pending&&r.type==='Sale'?'Udhaar':r.mode),money(r.amount),statusButtons(r,balances)]))
 table('stock',['Item','Quantity','Avg cost','Value'],[...stock.values()].map(r=>[r.name,(+r.qty.toFixed(3))+' '+r.unit,money(r.avg),money(r.qty*r.avg)]))
 table('dues',['Customer','Baqaya'],[...dues].filter(([,v])=>v>.004).map(([k,v])=>[k||'Benaam',money(v)]))
 $('items').replaceChildren(...[...calculate(rows).stock.values()].map(r=>new Option(r.name,r.name)))
 $('undo').disabled=!rows.length
}
for(const u of units)$('unit').add(new Option(u,u))
let lastProduct=null
function update(){
 const type=$('kind').value,unit=['Sale','Purchase'].includes(type),rec=type==='Recovery'
 $('mode').options[2].disabled=type!=='Sale'
 if(type!=='Sale'&&$('mode').value==='Udhaar') $('mode').value='Cash'
 const person=rec||$('mode').value==='Udhaar'
 for(const [label,id,show] of [['quantity','qty',unit],['person','customer',person],['product','item',!rec]]){
   $(label).style.display=show?'block':'none'
   $(id).disabled=!show
   $(id).required=show
 }
 const name=$('item').value.trim().toLowerCase()
 const saved=productUnits(rows).get(name)
 if(saved||name!==lastProduct)$('unit').value=saved||suggestUnit(name)
 lastProduct=name
 $('quantity').style.display=unit?'grid':'none'
 $('unit').disabled=!unit||!!saved
 $('price').textContent=unit?'Rate per '+($('unit').value||'unit'):'Raqam'
 $('amount').textContent='Total '+money((unit?+$('qty').value:1)*+$('rate').value)
}
async function commit(next){
 if(busy)throw Error('Sync ho raha hai, dobara koshish karein')
 calculate(next)
 busy=true
 try{
 const result=await request('save',{rows:next,version})
 version=result.version
 rows=next
 $('importOld').hidden=true
 $('sync').textContent='Cloud mein save ho gaya'
 render()
 }finally{busy=false}
}
$('entry').oninput=()=>{update();$('msg').textContent=''}
$('entry').onsubmit=async e=>{
 e.preventDefault()
 try{
 const date=$('date').value
 await commit([...rows,{date,time:$('time').dataset.manual?$('time').value:pkTime(),type:$('kind').value,name:$('item').disabled?'Wasooli':$('item').value.trim(),unit:$('qty').disabled?undefined:$('unit').value,qty:$('qty').disabled?1:+$('qty').value,rate:+$('rate').value,mode:$('mode').value,customer:$('customer').disabled?'':$('customer').value.trim()}])
 delete $('time').dataset.manual;tick()
 $('day').value=date
 $('rate').value=$('customer').value=''
 $('qty').value=1
 update();render()
 $('msg').textContent='Entry save ho gayi'
 }catch(err){$('msg').textContent=err.message}
}
$('period').onchange=$('day').onchange=render
$('undo').onclick=async()=>{try{
 const r=rows.at(-1)
 if(confirm(stamp(r)+' '+r.type+' '+r.name+' '+money(r.qty*r.rate)+' hataein?')) await commit(rows.slice(0,-1))
 }catch(err){alert(err.message)}
}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}))
 a.download='dukaan-'+today+'.json'
 a.click()
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 try{
 const next=JSON.parse(await e.target.files[0].text())
 if(!Array.isArray(next)) throw Error('Invalid backup')
 calculate(next)
 if(confirm('Maujooda data replace kar ke '+next.length+' entries restore karein?')) await commit(next)
 }catch(err){alert(err.message)}
 e.target.value=''
}
update();refresh()
