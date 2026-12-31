const $=id=>document.getElementById(id)
const money=n=>'Rs '+n.toLocaleString('en-US',{maximumFractionDigits:2})
const iso=d=>d.toISOString().slice(0,10)
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Karachi'})
$('day').value=$('date').value=today
$('date').max=today
const key='dukaan.v1'
let rows=JSON.parse(localStorage.getItem(key)||'[]')
function table(id,heads,data){
 const node=$(id)
 node.replaceChildren()
 if(!data.length){node.textContent='Abhi koi record nahi';return}
 const t=document.createElement('table')
 for(const [i,line] of [heads,...data].entries()){
   const tr=t.insertRow()
   for(const value of line){
     const cell=document.createElement(i?'td':'th')
     cell.textContent=value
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
 table('history',['Date','Type','Naam','Qty × Rate','Payment','Total'],entries.reverse().map(r=>[r.date,r.type,r.name+(r.customer?' / '+r.customer:''),r.qty+' × '+r.rate,r.mode,money(r.amount)]))
 table('stock',['Item','Quantity','Avg cost','Value'],[...stock.values()].map(r=>[r.name,+r.qty.toFixed(3),money(r.avg),money(r.qty*r.avg)]))
 table('dues',['Customer','Baqaya'],[...dues].filter(([,v])=>v>.004).map(([k,v])=>[k,money(v)]))
 $('items').replaceChildren(...[...calculate(rows).stock.values()].map(r=>new Option(r.name,r.name)))
 $('undo').disabled=!rows.length
}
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
 $('price').textContent=unit?'Rate per unit':'Raqam'
 $('amount').textContent='Total '+money((unit?+$('qty').value:1)*+$('rate').value)
}
function commit(next){
 if(JSON.stringify(rows)!==(localStorage.getItem(key)||'[]')) throw Error('Page reload karein')
 calculate(next)
 localStorage.setItem(key,JSON.stringify(next))
 rows=next
 render()
}
$('entry').oninput=()=>{update();$('msg').textContent=''}
$('entry').onsubmit=e=>{
 e.preventDefault()
 try{
 const date=$('date').value
 commit([...rows,{date,type:$('kind').value,name:$('item').disabled?'Wasooli':$('item').value.trim(),qty:$('qty').disabled?1:+$('qty').value,rate:+$('rate').value,mode:$('mode').value,customer:$('customer').disabled?'':$('customer').value.trim()}])
 $('day').value=date
 $('rate').value=$('customer').value=''
 $('qty').value=1
 update();render()
 $('msg').textContent='Entry save ho gayi'
 }catch(err){$('msg').textContent=err.message}
}
$('period').onchange=$('day').onchange=render
$('undo').onclick=()=>{
 const r=rows.at(-1)
 if(confirm(r.date+' '+r.type+' '+r.name+' '+money(r.qty*r.rate)+' hataein?')) commit(rows.slice(0,-1))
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
 if(confirm('Maujooda data replace kar ke '+next.length+' entries restore karein?')) commit(next)
 }catch(err){alert(err.message)}
 e.target.value=''
}
update();render()
