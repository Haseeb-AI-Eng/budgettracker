function calculate(rows, start='', end='9999-12-31') {
  const stock=new Map(), dues=new Map()
  const totals={Sale:0,Purchase:0,Expense:0,Cost:0,Profit:0,Cash:0,Online:0}
  const entries=[]
  for(const r of [...rows].sort((a,b)=>a.date.localeCompare(b.date))){
    const {date,type,name,qty,rate,mode,customer}=r
    if(r.time!==undefined&&(typeof r.time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))) throw Error("Waqt check karein")
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date).toISOString().slice(0,10)!==date ||
       !['Sale','Purchase','Expense','Recovery'].includes(type)||!['Cash','Online','Udhaar'].includes(mode)||
       typeof name!='string'||!name.trim()||typeof customer!='string'||!(qty>0&&rate>0&&Number.isFinite(rate)&&Number.isFinite(qty)&&qty*rate<1e13))
      throw Error('Entry check karein')
    if(date>end) continue
    const key=name.trim().toLowerCase(), amount=qty*rate
    const item=stock.get(key)||{name,qty:0,avg:0}
    let cost=0
    if(type==='Purchase'){
      item.avg=(item.qty*item.avg+amount)/(qty+item.qty)
      item.qty+=qty
      stock.set(key,item)
    }
    if(type==='Sale'){
      if(qty>item.qty+1e-9) throw Error(name+' ka stock kam hai on '+date)
      cost=item.avg*qty
      item.qty=Math.max(0,item.qty-qty)
    }
    if(mode==='Udhaar'||type==='Recovery'){
      const person=customer.trim().toLowerCase()
      if(!person||!(type==='Sale'||(type==='Recovery'&&mode!=='Udhaar'))) throw Error('Customer aur payment check karein')
      const balance=(dues.get(person)||0)+(type==='Sale'?amount:-amount)
      if(balance< -1e-7) throw Error('Raqam udhaar se zyada hai')
      dues.set(person,Math.max(0,balance))
    }
    if(date<start) continue
    if(type!=='Recovery') totals[type]+=amount
    totals.Cost+=cost
    if(mode!=='Udhaar'&&['Sale','Recovery'].includes(type)) totals[mode]+=amount
    entries.push({...r,amount,cost})
  }
  totals.Profit=totals.Sale-totals.Cost-totals.Expense
  return {stock,dues,totals,entries}
}
if(typeof module!=='undefined') module.exports=calculate
