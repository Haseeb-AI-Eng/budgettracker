function englishProduct(value){
 const names={chawal:'Rice',chaawal:'Rice',chaval:'Rice',cheni:'Sugar',cheeni:'Sugar',chini:'Sugar',anda:'Egg',anday:'Eggs',ande:'Eggs',kela:'Banana',kele:'Bananas',kelay:'Bananas',santra:'Orange',santre:'Oranges',malta:'Orange',doodh:'Milk',dudh:'Milk',atta:'Flour',aata:'Flour',daal:'Lentils',dal:'Lentils',namak:'Salt',pani:'Water',aloo:'Potatoes',pyaz:'Onions',aam:'Mangoes',sabun:'Soap',tel:'Oil'}
 return value.replace(/[a-z]+/gi,word=>Object.hasOwn(names,word.toLowerCase())?names[word.toLowerCase()]:word)
}
const $=id=>document.getElementById(id)
const money=n=>'Rs '+n.toLocaleString('en-US',{maximumFractionDigits:2})
const iso=d=>d.toISOString().slice(0,10)
const pkTime=()=>new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit'})
function stamp(r){
 const d=new Date(r.date+'T12:00:00Z')
 const day=d.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'})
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
  throw Error(action==='login'?'Incorrect password. Try again.':version<0?'':'Please log in again.')
 }
 if(response.status===409)throw Error('Records changed on another device. Reload and try again.')
 if(!response.ok)throw Error('Unable to reach the database. Please reload.')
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
 if(!rows.length&&confirm(old.length+' records will be uploaded. Continue?'))await commit(old)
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
      if(left!==undefined&&!row.paidOn)return alert('This sale has a separate payment. Mark that payment as pending first.')
      delete next.paidOn
      delete next.paidAmount
      delete next.channel

    }else{
      next.paidOn=date
      if(row.type==='Sale'){
        next.channel=row.mode==='Online'?'Online':'Cash'
        next.paidAmount=(row.paidAmount||0)+left
        next.pending=false
      }
    }
    try{await commit(rows.map((r,i)=>i===id?next:r))}
    catch(err){alert(err.message)}
  }
  box.append(button)
 }
 const edit=document.createElement('button')
 edit.type='button'
 edit.className='editSale'
 edit.title='Edit sale'
 edit.setAttribute('aria-label','Edit sale: '+englishProduct(row.name))
 edit.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L21 6a2.83 2.83 0 0 0-4-4L4 15zM13 20h8"/></svg>'
 edit.onclick=()=>openEditor(entry,currentVersion)
 box.append(edit)
 if(left>1e-7){
   const note=document.createElement('small')
   note.textContent='Balance '+money(left)
   box.append(note)
 }
 return box
}
function table(id,heads,data){
 const node=$(id)
 node.replaceChildren()
 if(!data.length){node.className='empty';node.textContent=id==='dues'?'No outstanding payments':$('search').value||$('filter').selectedIndex?'No matching sales':'No sales for this period';return}
 node.className=''
 const t=document.createElement('table')
 for(const [i,line] of [heads,...data].entries()){
   const tr=t.insertRow()
   for(const value of line){
     const cell=document.createElement(i?'td':'th')
     cell.dataset.label=heads[tr.cells.length]
     if(value instanceof HTMLElement)cell.append(value)
     else cell.textContent=value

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
 const pretty=date=>new Date(date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 $('range').textContent=(start===end?'':start?pretty(start)+' – ':'Through ')+pretty(end)
 $('day').disabled=p==='Sab'
 const {totals:t,entries,stock,dues}=calculate(rows,start,end)
 const metrics=[t.Profit,t.Sale,t.Cost,[...dues.values()].reduce((a,b)=>a+b,0)]
 $('cards').innerHTML=['Net profit','Total sales','Total cost','Pending'].map((s,i)=>'<article><span>'+s+'</span><b>'+money(metrics[i])+'</b></article>').join('')
 $('summary').innerHTML='<span>Received</span> Cash <b>'+money(t.Cash)+'</b> Online <b>'+money(t.Online)+'</b>'
 const {balances}=calculate(rows)
 const query=$('search').value.trim().toLowerCase()
 const sales=entries.filter(r=>r.type==='Sale'&&(englishProduct(r.name)+' '+r.name+' '+r.customer).toLowerCase().includes(query)&&(!$('filter').selectedIndex||$('filter').value===((balances.get(r.index)||0)>1e-7?'Pending':'Done')))
 $('count').textContent=sales.length+' '+(sales.length===1?'sale':'sales')
 table('history',['Date / Time','Product','Qty × Rate','Payment','Total','Status'],sales.reverse().map(r=>[stamp(r),englishProduct(r.name)+(r.customer?' / '+r.customer:''),r.qty+' '+r.unit+' × '+r.rate,r.channel||(r.mode==='Udhaar'?'Credit':r.mode),money(r.amount),statusButtons(r,balances)]))
 table('dues',['Customer','Balance'],[...dues].filter(([,v])=>v>.004).map(([k,v])=>[k||'Unnamed',money(v)]))
 $('items').replaceChildren(...[...new Set(rows.filter(r=>['Sale','Purchase'].includes(r.type)).map(r=>englishProduct(r.name)))].map(n=>new Option(n,n)))
 $('undo').disabled=rows.at(-1)?.type!=='Sale'
}
for(const u of units)$('unit').add(new Option(u,u))
let lastProduct=null
function update(){
 const unit=true
 const name=$('item').value.trim().toLowerCase()
 const saved=productUnits(rows).get(name)||rows.find(r=>r.unit&&englishProduct(r.name).toLowerCase()===name)?.unit
 if(saved||name!==lastProduct)$('unit').value=saved||suggestUnit(name)
 lastProduct=name
 $('quantity').style.display=unit?'grid':'none'
 $('unit').disabled=!unit||!!saved
 const suffix=' / '+($('unit').value||'unit')
 $('price').textContent='Selling price'+suffix
 $('costLabel').textContent='Purchase price'+suffix
 $('amount').innerHTML='<span>Total</span><b>'+money(+$('qty').value*+$('rate').value)+'</b>'
}
async function commit(next){
 if(busy)throw Error('Sync in progress. Please try again.')
 calculate(next)
 busy=true
 try{
 const result=await request('save',{rows:next,version})
 version=result.version
 rows=next
 $('importOld').hidden=true
 $('sync').textContent='Saved to cloud'
 render()
 }finally{busy=false}
}
$('entry').oninput=()=>{update();$('msg').textContent=''}
$('entry').onsubmit=async e=>{
 e.preventDefault()
 try{
 const date=$('date').value
 await commit([...rows,{date,time:$('time').dataset.manual?$('time').value:pkTime(),type:'Sale',direct:true,pending:true,unitCost:+$('cost').value,name:englishProduct($('item').value.trim()),unit:$('qty').disabled?undefined:$('unit').value,qty:$('qty').disabled?1:+$('qty').value,rate:+$('rate').value,mode:$('mode').value,customer:$('customer').disabled?'':$('customer').value.trim()}])
 delete $('time').dataset.manual;tick()
 $('search').value='';$('filter').selectedIndex=0
 $('day').value=date
 $('cost').value=$('rate').value=$('customer').value=''
 $('qty').value=1
 update();render()
 $('msg').textContent='Sale saved as pending.'
 }catch(err){$('msg').textContent=err.message}
}
$('search').oninput=$('filter').onchange=render
$('period').onchange=$('day').onchange=render
$('undo').onclick=async()=>{try{
 const r=rows.at(-1)
 if(confirm(stamp(r)+' '+r.type+' '+r.name+' '+money(r.qty*r.rate)+' — Remove this sale?')) await commit(rows.slice(0,-1))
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
 if(confirm('Replace current records with '+next.length+' entries from backup?')) await commit(next)
 }catch(err){alert(err.message)}
 e.target.value=''
}
$('retry').onclick=()=>location.reload()
update()
refresh().finally(()=>{
 if($('shop').hidden&&$('login').hidden){
   $('bootText').textContent='Unable to load your account.'
   $('retry').hidden=false
 }else $('boot').hidden=true
})
$('reveal').onclick=()=>{
 const show=$('pass').type==='password'
 $('pass').type=show?'text':'password'
 $('reveal').setAttribute('aria-pressed',String(show))
 $('reveal').setAttribute('aria-label',show?'Hide password':'Show password')
}
$('pass').oninput=()=>{$('error').textContent=''}



function openEditor(entry,revision){
 const source=rows[entry.index]
 const dialog=document.createElement('dialog')
 dialog.setAttribute('aria-label','Edit sale')
 const form=$('entry').cloneNode(true)
 form.id='editForm'
 form.querySelectorAll('[id]').forEach(el=>{el.id='edit-'+el.id})
 form.querySelector('datalist').remove()
 form.querySelector('h2').textContent='Edit sale'
 const get=id=>form.querySelector('#edit-'+id)
 const submit=form.querySelector('.primary')
 submit.textContent='Save changes'
 const cancel=document.createElement('button')
 cancel.textContent='Cancel'
 cancel.type='button'
 cancel.onclick=()=>dialog.close()
 submit.after(cancel)
 get('msg').textContent=''
 get('msg').setAttribute('role','alert')
 for(const [key,value] of Object.entries({
  date:source.date,time:source.time||'',item:englishProduct(source.name),qty:source.qty,
  rate:source.rate,cost:source.direct?source.unitCost:entry.cost/source.qty,
  mode:source.channel||source.mode,customer:source.customer,unit:entry.unit
 }))get(key).value=value
 get('time').required=!!source.time
 get('date').max=source.paidOn||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
 if(!source.direct)get('cost').disabled=true
 if(source.mode==='Udhaar'){
   get('mode').add(new Option('Credit','Udhaar'))
   get('mode').value=source.channel||'Udhaar'
   get('mode').disabled=!source.channel
   get('customer').required=true
 }
 const saved=productUnits(rows.filter((_,i)=>i!==entry.index))
 let last=englishProduct(source.name).trim().toLowerCase()
 function preview(){
   const name=get('item').value.trim().toLowerCase()
   const fixed=saved.get(name)
   if(fixed||name!==last)get('unit').value=fixed||suggestUnit(name)
   last=name
   get('unit').disabled=!!fixed
   const unit=get('unit').value||'unit'
   get('price').textContent='Selling price / '+unit
   get('costLabel').textContent=source.direct?'Purchase price / '+unit:'Stock cost / '+unit
   get('amount').textContent='Total  '+money(+get('qty').value*+get('rate').value)
 }
 form.oninput=()=>{preview();get('msg').textContent=''}
 form.onsubmit=async event=>{
   event.preventDefault()
   if(submit.disabled)return
   submit.disabled=cancel.disabled=true
   try{
     if(version!==revision)throw Error('This record changed. Cancel and reopen the editor.')
     const sale={...source,date:get('date').value,time:get('time').value||undefined,
      name:get('item').value.trim()===englishProduct(source.name)?source.name:englishProduct(get('item').value.trim()),qty:+get('qty').value,rate:+get('rate').value,
      unit:get('unit').value,customer:get('customer').value.trim()}
     if(source.direct)sale.unitCost=+get('cost').value
     if(source.mode!=='Udhaar')sale.mode=get('mode').value
     if(source.paidOn){
       sale.channel=get('mode').value
       sale.paidAmount=source.paidAmount+(sale.qty*sale.rate-source.qty*source.rate)
       if(sale.paidAmount<0)throw Error('Total is below the amount already received.')
     }
     await commit(rows.map((r,i)=>i===entry.index?sale:r))
     $('day').value=sale.date
     $('search').value=''
     render();update()
     dialog.close()
     $('sync').textContent='Sale updated.'
   }catch(err){get('msg').textContent=err.message}
   finally{submit.disabled=cancel.disabled=false}
 }
 dialog.oncancel=e=>{if(submit.disabled)e.preventDefault()}
 dialog.onclose=()=>dialog.remove()
 dialog.append(form)
 document.body.append(dialog)
 preview()
 dialog.showModal()
}



