const units=['kg','dozen','litre','piece','gram','ml','packet','bag','box','bottle','carton','metre','pair','ton']
function suggestUnit(name){
 const n=name.trim().toLowerCase()
 const explicit=n.match(/\(([^)]+)\)$/)?.[1]
 if(units.includes(explicit))return explicit
 if(/\b(oranges?|bananas?|kele?|kela|kelay|santre?|santra|sangtaray|kinnows?|kinno|malta|eggs?|anday|anda|ande)\b|کیلے|کینو|مالٹا|انڈے/.test(n))return 'dozen'
 if(/\b(milk|doodh|dudh|oil|tail|tel|juice|petrol|water|pani)\b|دودھ|تیل/.test(n))return 'litre'
 if(/\b(soap|sabun|pens?|bread|brush|bulbs?)\b/.test(n))return 'piece'
 if(/\b(rice|chawal|chaawal|chaval|basmati|sugar|cheeni|cheni|chini|flour|atta|aata|lentils|dal|daal|salt|namak|ghee|wheat|apples?|potatoes|onions|aloo|pyaz|mangoes|aam)\b|چاول|چینی|آٹا|دال/.test(n))return 'kg'
 return ''
}
function productUnits(rows){
 const map=new Map()
 for(const row of rows){
   if(row.items!==undefined){
     if(!Array.isArray(row.items)||row.items.length<2||row.type!=='Sale'||!row.direct||row.qty!==1||row.items.some(i=>typeof i.name!=='string'||!i.name.trim()||!units.includes(i.unit)||![i.qty,i.rate,i.unitCost].every(Number.isFinite)||i.qty<=0||i.rate<=0||i.unitCost<0)||row.items.reduce((n,i)=>n+i.qty*i.rate,0)!==row.rate||row.items.reduce((n,i)=>n+i.qty*i.unitCost,0)!==row.unitCost)throw Error('Check order items and totals')
   }
   for(const r of row.items||[row]){
   if(!['Purchase','Sale','Stock'].includes(row.type)||r.unit===undefined)continue
   const key=r.name.trim().toLowerCase()
   if(!units.includes(r.unit)||(map.has(key)&&map.get(key)!==r.unit))throw Error('Check the product unit')
   map.set(key,r.unit)
   }
 }
 return map
}
function calculateLoans(rows,end){
 const events=[],balances=new Map(),dues=new Map(),debts=new Map()
 for(const [index,r] of rows.entries()){
  if(r.date>end)continue
  if(r.type==='Sale'){
   const credit=r.mode==='Udhaar'||r.pending||r.paidOn
   if(!credit||r.delivered===false)continue
   const deliveryDate=r.deliveredOn||r.date
   if(deliveryDate>end)continue
   const amount=r.qty*r.rate,paid=r.paidOn&&r.paidOn<=end?r.paidAmount:0
   const paidBeforeDelivery=r.paidOn&&r.paidOn<=deliveryDate?paid:0
   const person=r.customerId||r.customer.trim().toLowerCase()
   events.push({date:deliveryDate,priority:0,type:'delivery',index,person,amount:amount-paidBeforeDelivery})
   if(r.paidOn&&r.paidOn>deliveryDate&&r.paidOn<=end)
    events.push({date:r.paidOn,priority:1,type:'payment',index,person,amount:paid})
  }else if(r.type==='Recovery'&&!r.pending){
   const date=r.paidOn||r.date
   if(date<=end)events.push({date,priority:2,type:'recovery',index,person:r.customerId||r.customer.trim().toLowerCase(),amount:r.qty*r.rate,mode:r.mode})
  }
 }
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.priority-b.priority||a.index-b.index)
 for(const event of events){
  if(event.type==='delivery'){
   balances.set(event.index,event.amount)
   if(!debts.has(event.person))debts.set(event.person,[])
   debts.get(event.person).push(event.index)
   dues.set(event.person,(dues.get(event.person)||0)+event.amount)
  }else if(event.type==='payment'){
   const left=balances.get(event.index)
   if(event.amount>left+1e-7)throw Error('Payment exceeds the outstanding balance')
   balances.set(event.index,Math.max(0,left-event.amount))
   dues.set(event.person,Math.max(0,(dues.get(event.person)||0)-event.amount))
  }else{
   if(!event.person||event.amount>(dues.get(event.person)||0)+1e-7)
    throw Error('Payment exceeds the outstanding balance')
   let remaining=event.amount
   for(const id of debts.get(event.person)||[]){
    const used=Math.min(remaining,balances.get(id))
    balances.set(id,balances.get(id)-used)
    remaining-=used
    if(remaining<=0)break
   }
   dues.set(event.person,Math.max(0,dues.get(event.person)-event.amount))
  }
 }
 return {dues,balances}
}

const storeIds=['S1','S2','S3']
function inventory(rows){
 const stores=new Map(storeIds.map((id,i)=>[id,{name:'Store '+(i+1),products:new Map()}]))
 const movements=rows.filter(row=>row.type==='Stock'||row.type==='Store'||(row.type==='Sale'&&row.storeId!==undefined))
 for(const row of movements){
   const store=stores.get(row.storeId)
   if(!store)throw Error('Select a valid store.')
   if(row.type==='Store'){
     if(typeof row.name!=='string'||!row.name.trim()||row.name.length>48)throw Error('Check store name.')
     store.name=row.name.trim()
     continue
   }
   if(row.type==='Stock'&&(!['Opening','Restock'].includes(row.kind)||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||new Date(row.date).toISOString().slice(0,10)!==row.date||row.items!==undefined))throw Error('Check stock entry.')
   for(const item of row.items||[row]){
     if(typeof item.name!=='string'||!item.name.trim()||!units.includes(item.unit)||!Number.isFinite(item.qty)||item.qty<=0||item.qty>1e10)throw Error('Check product, quantity and unit.')
     const key=item.name.trim().toLowerCase()
     const p=store.products.get(key)||{name:item.name.trim(),unit:item.unit,added:0,reserved:0,sent:0}
     if(row.type==='Stock'){
       if(row.kind==='Opening'&&p.added)throw Error('Stock already exists. Choose Restock to add more.')
       p.added+=item.qty
     }else if(row.delivered===false)p.reserved+=item.qty
     else p.sent+=item.qty
     store.products.set(key,p)
   }
 }
 if(new Set([...stores.values()].map(s=>s.name.toLowerCase())).size!==stores.size)throw Error('Store names must be unique.')
 for(const store of stores.values())for(const p of store.products.values()){
   p.onHand=+(p.added-p.sent).toFixed(3)
   p.available=+(p.onHand-p.reserved).toFixed(3)
   if(p.available<0)throw Error(store.name+' needs '+(-p.available)+' more '+p.unit+' of '+p.name+'. Check quantity or add stock.')
 }
 return stores
}
function calculate(rows, start='', end='9999-12-31') {
  const customerRecords=new Map()
  for(const row of rows){
    if(row.type!=='Customer')continue
    if(typeof row.customerId!=='string'||!/^C\d{4,}$/.test(row.customerId)||
       typeof row.customer!=='string'||!row.customer.trim()||customerRecords.has(row.customerId))
      throw Error('Check customer details')
    customerRecords.set(row.customerId,{key:row.customerId,id:row.customerId,name:row.customer.trim(),orders:0,sales:0,paid:0,loan:0})
  }
  const savedUnits=productUnits(rows)
  inventory(rows)
  const stock=new Map()
  const totals={Sale:0,Purchase:0,Expense:0,Cost:0,Profit:0,Cash:0,Online:0}
  const entries=[],customers=customerRecords
  function customerAccount(name,id){
    const key=id||name.trim().toLowerCase()
    if(!key)return null
    if(id&&!customers.has(id))throw Error('Check customer details')
    if(!customers.has(key))customers.set(key,{key,id:'',name:name.trim(),orders:0,sales:0,paid:0,loan:0})
    return customers.get(key)
  }
  for(const r of rows.map((row,index)=>({...row,index})).filter(row=>!['Customer','Stock','Store'].includes(row.type)).sort((a,b)=>a.date.localeCompare(b.date))){
    const {date,type,name,qty,rate,mode,customer}=r
    if(r.time!==undefined&&(typeof r.time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))) throw Error("Check the time")
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date).toISOString().slice(0,10)!==date ||
       !['Sale','Purchase','Expense','Recovery'].includes(type)||!['Cash','Online','Udhaar'].includes(mode)||
       typeof name!='string'||!name.trim()||typeof customer!='string'||!(qty>0&&rate>0&&Number.isFinite(rate)&&Number.isFinite(qty)&&qty*rate<1e13))
      throw Error('Check the entry')
    if(date>end) continue
    if(r.customerId!==undefined&&(!['Sale','Recovery'].includes(type)||!customerRecords.has(r.customerId)))
      throw Error('Check customer details')
    if((r.delivered!==undefined&&typeof r.delivered!=='boolean')||
       (r.deliveredOn!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(r.deliveredOn)||r.deliveredOn<date||new Date(r.deliveredOn).toISOString().slice(0,10)!==r.deliveredOn))||
       (r.delivered===false&&r.deliveredOn!==undefined))throw Error('Check delivery details')
    const key=name.trim().toLowerCase(), amount=qty*rate
    const unit=savedUnits.get(key)||suggestUnit(name)
    const item=stock.get(key)||{name,unit,qty:0,avg:0}
    let cost=0
    if(type==='Purchase'){
      item.avg=(item.qty*item.avg+amount)/(qty+item.qty)
      item.qty+=qty
      stock.set(key,item)
    }
    if(r.direct===true){
      if(type!=='Sale'||!Number.isFinite(r.unitCost)||r.unitCost<0||!Number.isFinite(qty*r.unitCost))throw Error('Check the cost')
      cost=qty*r.unitCost
    }else if(type==='Sale'){
      if(qty>item.qty+1e-9) throw Error(name+' has insufficient stock on '+date)
      cost=item.avg*qty
      item.qty=Math.max(0,item.qty-qty)
    }
    const account=type==='Sale'||type==='Recovery'?customerAccount(customer,r.customerId):null
    const credit=type==='Sale'&&(mode==='Udhaar'||r.pending||r.paidOn)
    if(mode==='Udhaar'&&!credit)throw Error('Check payment details')
    if(r.paidOn && (!/^\d{4}-\d{2}-\d{2}$/.test(r.paidOn)||r.paidOn<date||new Date(r.paidOn).toISOString().slice(0,10)!==r.paidOn))throw Error('Check payment date')
    if(credit){
      const paid=r.paidOn&&r.paidOn<=end?r.paidAmount:0
      if(!Number.isFinite(paid)||paid<0||paid>amount+1e-7||paid&&!['Cash','Online'].includes(r.channel))throw Error('Check payment details')
      if(paid&&r.paidOn>=start)totals[r.channel]+=paid
    }
    if(type==='Sale'&&account){
      account.orders++
      account.sales+=amount
      if(r.paidOn){
        if(r.paidOn<=end)account.paid+=r.paidAmount
      }else if(!r.pending&&mode!=='Udhaar')account.paid+=amount
    }
    if(type==='Recovery'&&!r.pending&&(r.paidOn||date)<=end){
      if(account)account.paid+=amount
      if((r.paidOn||date)>=start)totals[mode]+=amount
    }
    if(date<start) continue
    if(!r.direct||!r.pending){
      if(type!=='Recovery') totals[type]+=amount
      totals.Cost+=cost
    }
    if(type==='Sale'&&!credit) totals[mode]+=amount
    entries.push({...r,unit:['Purchase','Sale'].includes(type)?unit:'',amount,cost})
  }
  totals.Profit=totals.Sale-totals.Cost-totals.Expense
  const {dues,balances}=calculateLoans(rows,end)
  for(const [key,account] of customers)account.loan=dues.get(key)||0
  return {stock,dues,totals,entries,balances,customers}
}
if(typeof module!=='undefined') module.exports=calculate
