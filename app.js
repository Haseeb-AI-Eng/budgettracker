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
function ensureCustomerIds(source){
 const result=[...source],customers=result.filter(r=>r.type==='Customer'),byId=new Map(),byName=new Map()
 let max=0,changed=false
 for(const customer of customers){
  if(typeof customer.customerId!=='string'||!/^C\d{4,}$/.test(customer.customerId)||
     typeof customer.customer!=='string'||!customer.customer.trim()||byId.has(customer.customerId))
   throw Error('Check customer details')
  byId.set(customer.customerId,customer)
  const match=/^C(\d+)$/.exec(customer.customerId)
  if(match)max=Math.max(max,+match[1])
  const name=customer.customer.trim().toLowerCase()
  if(!byName.has(name))byName.set(name,customer)
 }
 function addCustomer(name,id){
  const customer={type:'Customer',customerId:id,customer:name}
  result.push(customer)
  byId.set(id,customer)
  const normalized=name.trim().toLowerCase()
  if(!byName.has(normalized))byName.set(normalized,customer)
  changed=true
  return customer
 }
 function allocateId(){
  let id
  do{id='C'+String(++max).padStart(4,'0')}while(byId.has(id))
  return id
 }
 for(let i=0;i<source.length;i++){
  const row=source[i]
  if(!['Sale','Recovery'].includes(row.type))continue
  const name=typeof row.customer==='string'?row.customer.trim():''
  if(!name)continue
  let customer=row.customerId&&byId.get(row.customerId)
  if(!customer&&row.customerId&&/^C\d{4,}$/.test(row.customerId)){
   customer=addCustomer(name,row.customerId)
   const match=/^C(\d+)$/.exec(row.customerId)
   if(match)max=Math.max(max,+match[1])
  }
  if(!customer)customer=byName.get(name.toLowerCase())
  if(!customer)customer=addCustomer(name,allocateId())
  if(row.customerId!==customer.customerId){
   result[i]={...row,customerId:customer.customerId,customer:customer.customer}
   changed=true
  }
 }
 return {rows:result,changed}
}
function nextCustomerId(source){
 const used=new Set(source.filter(r=>r.type==='Customer').map(r=>r.customerId))
 const max=[...used].reduce((value,id)=>Math.max(value,Number(/^C(\d+)$/.exec(id)?.[1]||0)),0)
 let number=max+1,id='C'+String(number).padStart(4,'0')
 while(used.has(id))id='C'+String(++number).padStart(4,'0')
 return id
}
function hasTransactions(source){return source.some(r=>r.type!=='Customer')}
function lastTransactionIndex(){
 for(let i=rows.length-1;i>=0;i--)if(!['Customer','Store','Stock'].includes(rows[i].type))return i
 return -1
}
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
  const migration=ensureCustomerIds(result.entries)
  let loadedVersion=result.version
  if(migration.changed)loadedVersion=(await request('save',{rows:migration.rows,version:loadedVersion})).version
  if(version!==loadedVersion){
    rows=migration.rows
    version=loadedVersion
    render();update()
  }
  $('importOld').hidden=hasTransactions(rows)||!localStorage.getItem(key)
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
 if(!hasTransactions(rows)&&confirm(old.length+' records will be uploaded. Continue?'))await commit([...rows,...old])
 }catch(err){alert(err.message)}
}
setInterval(()=>{if(!document.hidden&&!$('shop').hidden)refresh()},30000)
function statusButtons(entry,balances){
 const box=document.createElement('div')
 box.className='orderStatus'
 const id=entry.index, row=rows[id]
 const left=balances.get(id)
 const currentVersion=version
 const paymentPending=balances.has(id)?left>1e-7:!!row.pending
 const delivered=row.delivered!==false
 const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
 function addStatusGroup(title,pending,onChange){
  const group=document.createElement('div')
  group.className='statusGroup'
  const label=document.createElement('small')
  label.textContent=title
  group.append(label)
  const select=document.createElement('select')
  select.setAttribute('aria-label',title+' status')
  for(const value of ['Done','Pending'])select.add(new Option(title==='Payment'?(value==='Pending'?'Loan':'Paid'):value,value))
  select.value=pending?'Pending':'Done'
  select.onchange=()=>onChange(select.value==='Pending',select)
  group.append(select)
  return group
 }
 box.append(addStatusGroup('Delivery',!delivered,async (pending,select)=>{
  if(pending===!delivered||version!==currentVersion){select.value=delivered?'Done':'Pending';return}
  const next={...row,delivered:!pending}
  if(pending)delete next.deliveredOn
  else next.deliveredOn=row.deliveredOn||(date<row.date?row.date:date)
  try{await commit(rows.map((r,i)=>i===id?next:r))}
  catch(err){select.value=delivered?'Done':'Pending';alert(err.message)}
 }))
 const paymentGroup=addStatusGroup('Payment',paymentPending,async (pending,select)=>{
  if(pending===paymentPending||version!==currentVersion){select.value=paymentPending?'Pending':'Done';return}
  const next={...row,pending}
  if(pending){
   if(balances.has(id)&&!row.paidOn){select.value=paymentPending?'Pending':'Done';return alert('This sale has a separate payment. Mark that payment as pending first.')}
   delete next.paidOn
   delete next.paidAmount
   delete next.channel
  }else{
   const outstanding=balances.has(id)?left:Math.max(0,row.qty*row.rate-(row.paidAmount||0))
   next.paidOn=date
   next.paidAmount=(row.paidAmount||0)+outstanding
   next.channel=row.mode==='Online'?'Online':'Cash'
   next.pending=false
  }
  try{await commit(rows.map((r,i)=>i===id?next:r))}
  catch(err){select.value=paymentPending?'Pending':'Done';alert(err.message)}
 })
 if(left>1e-7){
  const note=document.createElement('small')
  note.className='balanceNote'
  note.textContent='Balance '+money(left)
  paymentGroup.append(note)
 }
 box.append(paymentGroup)
 const edit=document.createElement('button')
 edit.type='button'
 edit.className='editSale'
 edit.title='Edit sale'
 edit.setAttribute('aria-label','Edit sale: '+englishProduct(row.name))
 edit.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L21 6a2.83 2.83 0 0 0-4-4L4 15zM13 20h8"/></svg>'
 edit.onclick=()=>openEditor(entry,currentVersion,balances)
 box.append(edit)
 return box
}
function table(id,heads,data){
 const node=$(id)
 node.replaceChildren()
 if(!data.length){
  node.className='empty'
  node.textContent={storeProducts:'No products in this store yet.',stockLog:'No additions yet.',customerDirectory:'No customers yet',customerOrders:'No orders for this customer',customerPayments:'No loan payments recorded'}[id]||($('search').value||$('filter').selectedIndex?'No matching sales':'No sales for this period')
  return
 }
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
function customerLink(customer,includeId=true){
 const link=document.createElement('a')
 link.href='#customer='+encodeURIComponent(customer.key)
 link.textContent=includeId?customer.name+' ('+customer.id+')':customer.name
 return link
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
 $('cards').innerHTML=['Net profit','Total sales','Total cost','Customer loans'].map((s,i)=>'<article><span>'+s+'</span><b>'+money(metrics[i])+'</b></article>').join('')
 $('summary').innerHTML='<span>Received</span> Cash <b>'+money(t.Cash)+'</b> Online <b>'+money(t.Online)+'</b>'
 const all=calculate(rows,'',today)
 renderStores()
 const {balances,customers}=all
 const query=$('search').value.trim().toLowerCase()
 const sales=entries.filter(r=>r.type==='Sale'&&(englishProduct(r.name)+' '+r.name+' '+r.customer+' '+(r.customerId||'')).toLowerCase().includes(query)&&(!$('filter').selectedIndex||$('filter').value===(balances.has(r.index)?(balances.get(r.index)>1e-7?'Pending':'Done'):(r.pending?'Pending':'Done'))))
 $('count').textContent=sales.length+' '+(sales.length===1?'sale':'sales')
 table('history',['Date / Time','Product','Client','Qty × Rate','Method','Total','Status'],sales.reverse().map(r=>[stamp(r),(r.items?r.items.map(i=>i.name).join(' / '):englishProduct(r.name))+storeLabel(r),customers.get(r.customerId||r.customer.trim().toLowerCase())?customerLink(customers.get(r.customerId||r.customer.trim().toLowerCase())):'—',r.items?orderDetails(r):r.qty+' '+r.unit+' × '+r.rate,r.channel||(r.mode==='Udhaar'?'Credit':r.mode),money(r.amount),statusButtons(r,balances)]))
 const amounts=customerAmounts(all)
 table('customerDirectory',['ID','Customer','Orders','Total paid','Pending delivery','Pending payment','Outstanding loan','Completed value'],[...customers.values()].filter(c=>(c.name+' '+c.id).toLowerCase().includes($('findClient').value.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).map(c=>[c.id,customerLink(c,false),c.orders,money(c.paid),money(amounts.get(c.key).delivery),money(amounts.get(c.key).payment),money(c.loan),money(amounts.get(c.key).completed)]))
 fillCustomerSelect($('customerId'),$('customerId').value)
 $('items').replaceChildren(...[...new Set(rows.filter(r=>['Sale','Purchase','Stock'].includes(r.type)).flatMap(r=>(r.items||[r]).map(i=>englishProduct(i.name))))].map(n=>new Option(n,n)))
 const undoIndex=lastTransactionIndex()
 $('undo').disabled=undoIndex<0||rows[undoIndex].type!=='Sale'
 renderCustomerPage(all)
}
function fillCustomerSelect(select,selectedId=''){
 const customers=rows.filter(r=>r.type==='Customer').sort((a,b)=>a.customer.localeCompare(b.customer)||a.customerId.localeCompare(b.customerId))
 select.replaceChildren(new Option('Select customer',''))
 for(const customer of customers)select.add(new Option(customer.customer+' ('+customer.customerId+')',customer.customerId))
 select.value=selectedId
}
function customerAmounts(summary){
 const totals=new Map()
 for(const c of summary.customers.values()){
   totals.set(c.key,{delivery:0,payment:Math.max(0,c.sales-c.paid),completed:0})
 }
 for(const order of summary.entries){
   if(order.type!=='Sale')continue
   const amounts=totals.get(order.customerId||order.customer.trim().toLowerCase())
   if(!amounts)continue
   if(order.delivered===false||order.deliveredOn>today){
     amounts.delivery+=order.amount
   }else{
     const due=summary.balances.get(order.index)??(order.pending?order.amount:0)
     if(due<=1e-7)amounts.completed+=order.amount
   }
 }
 return totals
}
function renderCustomerPage(summary=calculate(rows,'',today)){
 const key=new URLSearchParams(location.hash.slice(1)).get('customer')?.trim()
 $('storesPage').hidden=location.hash!=='#stores'
 $('directoryPage').hidden=location.hash!=='#customers'
 if(!key){
  $('dashboardPage').hidden=!$('directoryPage').hidden||!$('storesPage').hidden
  $('customerPage').hidden=true
  return
 }
 $('dashboardPage').hidden=true
 $('customerPage').hidden=false
 const customer=summary.customers.get(key)
 $('customerName').textContent=customer?customer.name:'Customer not found'
 $('customerIdLabel').textContent=customer?customer.id:''
 if(!customer){
  $('customerCards').replaceChildren()
  table('customerOrders',['Date / Time','Product','Order total','Paid to date','Unpaid','Loan balance','Status'],[])
  table('customerPayments',['Date / Time','Activity','Amount','Method','Status'],[])
  return
 }
 const amounts=customerAmounts(summary).get(key)
 const cards=[
  ['Orders',customer.orders.toLocaleString()],
  ['Total order value',money(customer.sales)],
  ['Total paid',money(customer.paid)],
  ['Pending delivery',money(amounts.delivery)],
  ['Pending payment',money(amounts.payment)],
  ['Outstanding loan',money(customer.loan)],
  ['Completed value',money(amounts.completed)]
 ]
 $('customerCards').replaceChildren(...cards.map(([label,value])=>{
  const card=document.createElement('article')
  const title=document.createElement('span')
  title.textContent=label
  const total=document.createElement('b')
  total.textContent=value
  card.append(title,total)
  return card
 }))
 const orders=summary.entries.filter(r=>r.type==='Sale'&&(r.customerId||r.customer.trim().toLowerCase())===key).sort((a,b)=>b.date.localeCompare(a.date)||b.index-a.index)
 table('customerOrders',['Date / Time','Product','Order total','Paid to date','Unpaid','Loan balance','Status'],orders.map(r=>{
  const loan=summary.balances.get(r.index)||0
  const paid=summary.balances.has(r.index)?Math.max(0,r.amount-loan):r.paidOn?(r.paidOn<=today?r.paidAmount||0:0):!r.pending&&r.mode!=='Udhaar'?r.amount:r.paidAmount||0
  return [stamp(r),orderDetails(r)+storeLabel(r),money(r.amount),money(paid),money(Math.max(0,r.amount-paid)),money(loan),statusButtons(r,summary.balances)]
 }))
 const payments=rows.map((row,index)=>({...row,index})).filter(r=>r.type==='Recovery'&&(r.customerId||r.customer.trim().toLowerCase())===key).sort((a,b)=>b.date.localeCompare(a.date)||b.index-a.index)
 table('customerPayments',['Date / Time','Activity','Amount','Method','Status'],payments.map(r=>[stamp({...r,date:r.paidOn||r.date}),'Loan repayment',money(r.qty*r.rate),r.mode,r.pending?'Unpaid':'Paid']))
}
window.addEventListener('hashchange',()=>{renderCustomerPage();window.scrollTo(0,0)})
for(const u of units)$('unit').add(new Option(u,u))
let lastProduct=null
$('findClient').oninput=render
function orderDetails(row){
 return (row.items||[row]).map(i=>englishProduct(i.name)+' · '+i.qty+' '+(i.unit||'')+' × '+money(i.rate)).join('\n')
}
function setupItems(form,preview,initial=[]){
 const list=form.querySelector('.moreItems'),add=form.querySelector('.addLine')
 list.replaceChildren()
 function append(item={}){
   const el=document.createElement('fieldset')
   el.innerHTML='<label>Product<input class="product" list="items" required></label><div class="pair"><label>Quantity<input type="number" min=".001" step=".001" class="qty" required></label><label>Unit<select class="unit" required><option value="">Select</option></select></label></div><div class="pair"><label>Selling price<input type="number" min=".01" step=".01" class="rate" required></label><label>Purchase price<input type="number" min="0" step=".01" class="cost" required></label></div><div class="line"><b></b><button type="button">Remove item</button></div>'
   const field=k=>el.querySelector('.'+k)
   for(const u of units)field('unit').add(new Option(u,u))
   for(const k of ['qty','unit','rate','product','cost'])field(k).value=({qty:item.qty||1,unit:item.unit,product:item.name,cost:item.unitCost,rate:item.rate})[k]??''
   el.read=()=>({name:englishProduct(field('product').value.trim()),unit:field('unit').value,qty:+field('qty').value,rate:+field('rate').value,unitCost:+field('cost').value})
   el.oninput=e=>{
     if(e.target===field('product')){
       const name=el.read().name.toLowerCase()
       const fixed=productUnits(rows).get(name)
       field('unit').value=fixed||suggestUnit(name)
       field('unit').disabled=!!fixed
     }
   }
   el.querySelector('button').onclick=()=>{el.remove();preview()}
   list.append(el)
   return field('product')
 }
 for(const item of initial)append(item)
 add.onclick=()=>{append().focus();preview()}
}
function extras(form){
 return Array.from(form.querySelector('.moreItems').children,el=>{
  const i=el.read()
  el.querySelector('b').textContent=money(i.qty*i.rate)
  return i
 })
}
function addItems(form,row){
 const more=extras(form)
 delete row.items
 if(!more.length)return row
 const {name,unit,qty,rate,unitCost}=row
 const items=[{name,unit,qty,rate,unitCost},...more]
 return Object.assign(row,{items,name:items.map(i=>i.name).join(' / '),qty:1,unit:undefined,rate:items.reduce((n,i)=>n+i.qty*i.rate,0),unitCost:items.reduce((n,i)=>n+i.qty*i.unitCost,0)})
}
setupItems($('entry'),update)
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
 showAvailable($('entry'))
 $('amount').innerHTML='<span>Total</span><b>'+money(+$('qty').value*+$('rate').value+extras($('entry')).reduce((n,i)=>n+i.qty*i.rate,0))+'</b>'
}
async function commit(next){
 if(busy)throw Error('Sync in progress. Please try again.')
 next=ensureCustomerIds(next).rows
 calculate(next)
 busy=true
 try{
 const result=await request('save',{rows:next,version})
 version=result.version
 rows=next
 $('importOld').hidden=hasTransactions(rows)||!localStorage.getItem(key)
 $('sync').textContent='Saved to cloud'
 render()
 }finally{busy=false}
}
$('customerForm').onsubmit=async e=>{
 e.preventDefault()
 const name=$('newCustomerName').value.trim()
 try{
  const id=nextCustomerId(rows)
  await commit([...rows,{type:'Customer',customerId:id,customer:name}])
  $('newCustomerName').value=''
  $('customerMessage').textContent='Customer added with ID '+id+'.'
 }catch(err){$('customerMessage').textContent=err.message}
}
$('entry').oninput=()=>{update();$('msg').textContent=''}
$('entry').onsubmit=async e=>{
 e.preventDefault()
 try{
 const date=$('date').value
 const delivered=$('deliveryStatus').value==='Done'
 const customer=rows.find(r=>r.type==='Customer'&&r.customerId===$('customerId').value)
 if(!customer)throw Error('Select a customer.')
 await commit([...rows,addItems($('entry'),{date,time:$('time').dataset.manual?$('time').value:pkTime(),type:'Sale',storeId:$('storeId').value,direct:true,pending:$('paymentStatus').value==='Pending',delivered,...(delivered?{deliveredOn:date}:{}),unitCost:+$('cost').value,name:englishProduct($('item').value.trim()),unit:$('qty').disabled?undefined:$('unit').value,qty:$('qty').disabled?1:+$('qty').value,rate:+$('rate').value,mode:$('mode').value,customer:customer.customer,customerId:customer.customerId})])
 $('entry').querySelector('.moreItems').replaceChildren()
 delete $('time').dataset.manual;tick()
 $('search').value='';$('filter').selectedIndex=0
 $('day').value=date
 $('cost').value=$('rate').value=''
 $('customerId').value=''
 $('deliveryStatus').value=$('paymentStatus').value=''
 $('qty').value=1
 update();render()
 $('msg').textContent='Order saved.'
 }catch(err){$('msg').textContent=err.message}
}
$('search').oninput=$('filter').onchange=render
$('period').onchange=$('day').onchange=render
$('undo').onclick=async()=>{try{
  const index=lastTransactionIndex(),r=rows[index]
  if(index>=0&&r.type==='Sale'&&confirm(stamp(r)+' '+r.type+' '+r.name+' '+money(r.qty*r.rate)+' — Remove this sale?'))await commit(rows.filter((_,i)=>i!==index))
 }catch(err){alert(err.message)}
}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}))
 a.download='MadinaTraders-'+today+'.json'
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
initStores()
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



function openEditor(entry,revision,balances){
 const source=rows[entry.index]
 const first=source.items?.[0]||source
 const paymentPending=balances.has(entry.index)?balances.get(entry.index)>1e-7:!!source.pending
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
  date:source.date,time:source.time||'',item:englishProduct(first.name),qty:first.qty,
  rate:first.rate,cost:source.direct?first.unitCost:entry.cost/source.qty,
  mode:source.channel||source.mode,customerId:source.customerId,unit:first.unit||entry.unit,
  deliveryStatus:source.delivered===false?'Pending':'Done',paymentStatus:paymentPending?'Pending':'Done'
 }))get(key).value=value
 if(!source.storeId){
   get('storeId').required=false
   get('storeId').options[0].textContent='Previous order (unassigned)'
 }
 get('storeId').value=source.storeId||''
 get('time').required=!!source.time
 get('date').max=source.paidOn||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
 if(!source.direct)get('cost').disabled=true
 if(source.mode==='Udhaar'){
   get('mode').add(new Option('Credit','Udhaar'))
   get('mode').value=source.channel||'Udhaar'
   get('mode').disabled=!source.channel
   get('customerId').required=true
 }
 const saved=productUnits(rows.filter((_,i)=>i!==entry.index))
 setupItems(form,preview,source.items?.slice(1))
 form.querySelector('.addLine').hidden=!source.direct
 let last=englishProduct(first.name).trim().toLowerCase()
 function preview(){
   const name=get('item').value.trim().toLowerCase()
   const fixed=saved.get(name)
   if(fixed||name!==last)get('unit').value=fixed||suggestUnit(name)
   last=name
   get('unit').disabled=!!fixed
   const unit=get('unit').value||'unit'
   get('price').textContent='Selling price / '+unit
   get('costLabel').textContent=source.direct?'Purchase price / '+unit:'Stock cost / '+unit
   showAvailable(form,entry.index)
   get('amount').textContent='Total  '+money(+get('qty').value*+get('rate').value+extras(form).reduce((n,i)=>n+i.qty*i.rate,0))
 }
 form.oninput=()=>{preview();get('msg').textContent=''}
 form.onsubmit=async event=>{
   event.preventDefault()
   if(submit.disabled)return
   submit.disabled=cancel.disabled=true
   try{
     if(version!==revision)throw Error('This record changed. Cancel and reopen the editor.')
     const date=get('date').value
     const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
     const delivered=get('deliveryStatus').value==='Done'
     const pending=get('paymentStatus').value==='Pending'
     const customer=rows.find(r=>r.type==='Customer'&&r.customerId===get('customerId').value)
     if(!customer)throw Error('Select a customer.')
     const sale={...source,date:get('date').value,time:get('time').value||undefined,
      name:get('item').value.trim()===englishProduct(source.name)?source.name:englishProduct(get('item').value.trim()),qty:+get('qty').value,rate:+get('rate').value,
      unit:get('unit').value,customer:customer.customer,customerId:customer.customerId,delivered,pending}
     if(delivered){
       const deliveryDate=source.delivered===false?today:source.deliveredOn||source.date
       sale.deliveredOn=deliveryDate<date?date:deliveryDate<today?deliveryDate:today
     }else delete sale.deliveredOn
     if(get('storeId').value)sale.storeId=get('storeId').value
     if(source.direct){sale.unitCost=+get('cost').value;addItems(form,sale)}
     if(source.mode!=='Udhaar')sale.mode=get('mode').value
     if(pending&&!paymentPending){
       if(balances.has(entry.index)&&!source.paidOn)throw Error('This sale has a separate payment. Mark that payment as pending first.')
       delete sale.paidOn
       delete sale.paidAmount
       delete sale.channel
     }else if(!pending&&paymentPending){
       const oldAmount=source.qty*source.rate
       const outstanding=balances.has(entry.index)?balances.get(entry.index):Math.max(0,oldAmount-(source.paidAmount||0))
       sale.paidOn=today
       sale.paidAmount=(source.paidAmount||0)+outstanding+(sale.qty*sale.rate-oldAmount)
       sale.channel=get('mode').value==='Online'?'Online':'Cash'
       if(sale.paidAmount<0||sale.paidAmount>sale.qty*sale.rate)throw Error('Check the amount already received.')
     }else if(source.paidOn){
       sale.paidAmount=source.paidAmount+(sale.qty*sale.rate-source.qty*source.rate)
       if(sale.paidAmount<0)throw Error('Total is below the amount already received.')
       sale.channel=get('mode').value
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




$('pdfDate').value=today
$('day').addEventListener('change',()=>{$('pdfDate').value=$('day').value})
$('pdfDownload').onclick=async()=>{
 const button=$('pdfDownload'),date=$('pdfDate').value
 if(!date)return alert('Choose a report date.')
 button.disabled=true
 button.textContent='Preparing PDF...'
 try{
   const {dailyReport}=await import('./daily-pdf.js')
   const latest=await request('read')
   dailyReport(latest.entries,date,calculate,englishProduct).save('MadinaTraders-'+date+'.pdf')
 }catch(error){alert(error.message||'Unable to download the report. Please try again.')}
 finally{button.disabled=false;button.textContent='Download PDF'}
}
$('customerDirectory').addEventListener('click',event=>{
 if(event.target.closest('a'))return
 const link=event.target.closest('tr')?.querySelector('a')
 if(link)location.hash=link.hash
})

function storeLabel(r){
 return r.storeId?'\n'+storeData.get(r.storeId).name:''
}
var storeData
function fillStores(field,blank){
 const selected=field.value
 field.replaceChildren()
 if(blank)field.add(new Option('Select store',''))
 for(const [id,store] of storeData)field.add(new Option(store.name,id))
 field.value=storeData.has(selected)?selected:blank?'':storeIds[0]
}
function showAvailable(form,editing=-1){
 const field=form.querySelector('[id$="storeId"]')
 const store=storeData?.get(field.value)
 const note=form.querySelector('.available')
 note.textContent=''
 if(!store)return
 const names=new Set(Array.from(form.querySelectorAll('[id$="item"],.product'),el=>englishProduct(el.value.trim()).toLowerCase()).filter(Boolean))
 note.textContent=Array.from(names,name=>{
   const product=store.products.get(name)
   const prior=rows[editing]
   const credit=prior?.storeId===field.value?(prior.items||[prior]).reduce((sum,i)=>sum+(i.name.toLowerCase()===name?i.qty:0),0):0
   return product?product.name+': '+(+(product.available+credit).toFixed(3))+' '+product.unit+' available':name+': no stock'
 }).join(' • ')
}
function renderStores(){
 storeData=inventory(rows)
 fillStores($('storeId'),true)
 fillStores($('storeView'),false)
 const id=$('storeView').value
 const products=[...storeData.get(id).products.values()]
 table('storeProducts',['Product','Unit','Added','Sent','On hand','Reserved','Available'],products.map(p=>[p.name,p.unit,+p.added.toFixed(3),+p.sent.toFixed(3),p.onHand,+p.reserved.toFixed(3),p.available]))
 const log=rows.filter(r=>r.type==='Stock'&&r.storeId===id).reverse()
 table('stockLog',['Date','Type','Product','Added'],log.map(r=>[r.date,r.kind,r.name,r.qty+' '+r.unit]))
 $('undoStock').disabled=!log.length
 stockPreview()
 showAvailable($('entry'))
}
function stockPreview(){
 const name=englishProduct($('stockName').value.trim()).toLowerCase()
 const current=storeData.get($('storeView').value).products.get(name)
 const unit=productUnits(rows).get(name)
 $('stockUnit').disabled=!!unit
 $('stockUnit').value=unit||suggestUnit(name)
 $('stockKind').value=current?'Restock':'Opening'
 $('stockHint').textContent=current?'On hand: '+current.onHand+' '+current.unit+'. New stock adds to this quantity.':'Enter the starting quantity for this product.'
}
function initStores(){
 for(const unit of units)$('stockUnit').add(new Option(unit,unit))
 renderStores()
 $('storeView').onchange=()=>{$('stockMsg').textContent='';renderStores()}
 $('stockName').oninput=()=>{$('stockMsg').textContent='';stockPreview()}
 $('stockForm').onsubmit=async e=>{
   e.preventDefault()
   const storeId=$('storeView').value
   const row={type:'Stock',storeId,kind:$('stockKind').value,name:englishProduct($('stockName').value.trim()),qty:+$('stockQty').value,unit:$('stockUnit').value,date:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})}
   try{
     await commit([...rows,row])
     $('stockQty').value=''
     $('stockMsg').textContent=row.qty+' '+row.unit+' of '+row.name+' added to '+storeData.get(storeId).name
   }catch(err){$('stockMsg').textContent=err.message}
 }
 $('renameStore').onclick=async()=>{
   const storeId=$('storeView').value
   const name=prompt('Store name',storeData.get(storeId).name)?.trim()
   if(!name)return
   try{await commit([...rows.filter(r=>r.type!=='Store'||r.storeId!==storeId),{type:'Store',storeId,name}])}catch(err){alert(err.message)}
 }
 $('undoStock').onclick=async()=>{
   const id=$('storeView').value
   const last=rows.findLast(r=>r.type==='Stock'&&r.storeId===id)
   if(last&&confirm('Remove '+last.qty+' '+last.unit+' of '+last.name+' from '+storeData.get(id).name+'?')){
     try{await commit(rows.filter(r=>r!==last));$('stockMsg').textContent='Addition removed.'}catch(err){alert(err.message)}
   }
 }
}
