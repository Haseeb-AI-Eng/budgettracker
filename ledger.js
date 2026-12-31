const units=['kg','dozen','litre','piece','gram','ml','packet','bag','box','bottle','carton','metre','pair','ton']
function suggestUnit(name){
 const n=name.trim().toLowerCase()
 const explicit=n.match(/\(([^)]+)\)$/)?.[1]
 if(units.includes(explicit))return explicit
 if(/\b(oranges?|bananas?|kele?|kela|kelay|santre?|santra|sangtaray|kinnows?|kinno|malta|eggs?|anday|anda|ande)\b|کیلے|کینو|مالٹا|انڈے/.test(n))return 'dozen'
 if(/\b(milk|doodh|dudh|oil|tail|tel|juice|petrol|water|pani)\b|دودھ|تیل/.test(n))return 'litre'
 if(/\b(soap|sabun|pens?|bread|brush|bulbs?)\b/.test(n))return 'piece'
 if(/\b(rice|chawal|chaawal|chaval|basmati|sugar|cheeni|cheni|chini|flour|atta|aata|dal|daal|salt|namak|ghee|wheat|apples?|potatoes|onions|aloo|pyaz|mangoes|aam)\b|چاول|چینی|آٹا|دال/.test(n))return 'kg'
 return ''
}
function productUnits(rows){
 const map=new Map()
 for(const r of rows){
   if(!['Purchase','Sale'].includes(r.type)||r.unit===undefined)continue
   const key=r.name.trim().toLowerCase()
   if(!units.includes(r.unit)||(map.has(key)&&map.get(key)!==r.unit))throw Error('Product ki unit check karein')
   map.set(key,r.unit)
 }
 return map
}
function calculate(rows, start='', end='9999-12-31') {
  const savedUnits=productUnits(rows)
  const stock=new Map(), dues=new Map()
  const totals={Sale:0,Purchase:0,Expense:0,Cost:0,Profit:0,Cash:0,Online:0}
  const entries=[]
  const debts=new Map(), balances=new Map()
  for(const r of rows.map((row,index)=>({...row,index})).sort((a,b)=>a.date.localeCompare(b.date))){
    const {date,type,name,qty,rate,mode,customer}=r
    if(r.time!==undefined&&(typeof r.time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))) throw Error("Waqt check karein")
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date).toISOString().slice(0,10)!==date ||
       !['Sale','Purchase','Expense','Recovery'].includes(type)||!['Cash','Online','Udhaar'].includes(mode)||
       typeof name!='string'||!name.trim()||typeof customer!='string'||!(qty>0&&rate>0&&Number.isFinite(rate)&&Number.isFinite(qty)&&qty*rate<1e13))
      throw Error('Entry check karein')
    if(date>end) continue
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
      if(type!=='Sale'||!Number.isFinite(r.unitCost)||r.unitCost<0||!Number.isFinite(qty*r.unitCost))throw Error('Cost check karein')
      cost=qty*r.unitCost
    }else if(type==='Sale'){
      if(qty>item.qty+1e-9) throw Error(name+' ka stock kam hai on '+date)
      cost=item.avg*qty
      item.qty=Math.max(0,item.qty-qty)
    }
    const person=customer.trim().toLowerCase()
    const credit=type==='Sale'&&(mode==='Udhaar'||r.pending||r.paidOn)
    if(mode==='Udhaar'&&!credit)throw Error('Payment check karein')
    if(r.paidOn && (!/^\d{4}-\d{2}-\d{2}$/.test(r.paidOn)||r.paidOn<date||new Date(r.paidOn).toISOString().slice(0,10)!==r.paidOn))throw Error('Payment date check karein')
    if(credit){
      const paid=r.paidOn&&r.paidOn<=end?r.paidAmount:0
      if(!Number.isFinite(paid)||paid<0||paid>amount+1e-7||paid&&!['Cash','Online'].includes(r.channel))throw Error('Payment check karein')
      const left=Math.max(0,amount-paid)
      balances.set(r.index,left)
      if(!debts.has(person))debts.set(person,[])
      debts.get(person).push(r.index)
      dues.set(person,(dues.get(person)||0)+left)
      if(paid&&r.paidOn>=start)totals[r.channel]+=paid
    }
    if(type==='Recovery'&&!r.pending&&(r.paidOn||date)<=end){
      if(!person||amount>(dues.get(person)||0)+1e-7)throw Error('Raqam udhaar se zyada hai')
      let remaining=amount
      for(const id of debts.get(person)||[]){
        const used=Math.min(remaining,balances.get(id))
        balances.set(id,balances.get(id)-used)
        remaining-=used
        if(remaining<=0)break
      }
      dues.set(person,Math.max(0,dues.get(person)-amount))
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
  return {stock,dues,totals,entries,balances}
}
if(typeof module!=='undefined') module.exports=calculate
