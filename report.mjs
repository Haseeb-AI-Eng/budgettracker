import {jsPDF} from 'jspdf'
import {autoTable} from 'jspdf-autotable'

export function dailyReport(data,date,calculate,product){
 const doc=new jsPDF({unit:'pt',format:'a4',compress:true})
 const label=new Date(date).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
 const {entries,balances,customers,totals,dues}=calculate(data,date,date)
 const cash=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 const name=r=>r.customerId?customers.get(r.customerId).name+' / '+r.customerId:r.customer.trim()||'Unnamed customer'
 const sales=entries.filter(r=>r.type==='Sale').map(r=>{
   const due=balances.get(r.index)??(r.paidOn?(r.paidOn<=date?r.amount-r.paidAmount:r.amount):r.pending||r.mode==='Udhaar'?r.amount:0)
   const status=due<1e-7?'Paid':due<r.amount-1e-7?'Partial':'Pending'
   return {r,due,status}
 })
 const receipts=[]
 for(const r of data){
   if(r.type==='Recovery'&&!r.pending&&(r.paidOn||r.date)===date)receipts.push([name(r),'Loan payment',r.date,r.mode,cash(r.qty*r.rate)])
   if(r.type==='Sale'&&(r.paidOn===date||(!r.paidOn&&r.date===date&&!r.pending&&r.mode!=='Udhaar')))
     receipts.push([name(r),product(r.name),r.date,r.channel||r.mode,cash(r.paidOn?r.paidAmount:r.qty*r.rate)])
 }
 const sum=sales.reduce((s,x)=>s+x.r.amount,0),open=sales.reduce((s,x)=>s+x.due,0)
 const green='#10372f'
 function text(str,x,y,size=10,bold=false,color=green){
   doc.setTextColor(color).setFont('helvetica',bold?'bold':'normal').setFontSize(size).text(str,x,y)
 }
 let y=106
 text('Orders placed',32,y);text('Unpaid on these orders',210,y);text('Received on date',397,y)
 ;[sum,open,totals.Cash+totals.Online].forEach((v,i)=>text(cash(v),[32,210,397][i],y+21,13,true))
 text('Cash '+cash(totals.Cash)+'     /     Online '+cash(totals.Online)+'     /     Receipts include payments for earlier orders.',32,150,9)
 y=184
 function section(title,heads,body){
   if(y>708){doc.addPage();y=101}
   text(title,32,y,13,true)
   if(!body.length){text('No records',32,y+20);y+=55;return}
   autoTable(doc,{startY:y+10,head:[heads],body,margin:{top:88,bottom:52,left:32,right:32},theme:'striped',rowPageBreak:'avoid',
    styles:{fontSize:9,cellPadding:6,overflow:'linebreak',textColor:green},
    headStyles:{fillColor:green,textColor:'#ffffff'},alternateRowStyles:{fillColor:'#eef5f1'},
    columnStyles:{[heads.length-1]:{halign:'right'}},didParseCell:c=>{if(c.section==='head'&&c.column.index===heads.length-1)c.cell.styles.halign='right'}})
   y=doc.lastAutoTable.finalY+31
 }
 for(const paid of [false,true]){
   const group=sales.filter(x=>(x.status==='Paid')===paid)
   section((paid?'Paid':'Pending and partial')+' orders ('+group.length+')',['Customer','Order / PKT','Qty x rate','Status','Total','Paid','Due'],group.map(({r,due,status})=>[
     name(r),product(r.name)+'\n'+(r.time||'')+((r.delivered===false||r.deliveredOn>date)?'  Undelivered':''),(r.items||[r]).map(i=>(r.items?product(i.name)+' ':'')+i.qty+' '+i.unit+' x '+cash(i.rate)).join('\n'),status,cash(r.amount),cash(r.amount-due),cash(due)]))
 }
 section('Payments received on this date',['Customer','For','Original date','Method','Received'],receipts)
 section('Outstanding delivered loans at day end (all dates)',['Customer','Balance'],[...dues].filter(([,v])=>v>0.004).map(([id,v])=>[customers.get(id)?name({customerId:customers.get(id).id,customer:customers.get(id).name}):id||'Unnamed customer',cash(v)]))
 const count=doc.getNumberOfPages()
 for(let i=1;i<=count;i++){
   doc.setPage(i)
   doc.setFillColor(green).rect(0,0,596,69,'F')
   text('MadinaTraders',32,31,18,true,'#c9f58e')
   text('Daily sales & payments',32,51,10,false,'#ffffff')
   text(label,356,41,11,true,'#ffffff')
   text('PKR   /   End of day in Pakistan   /   Based on saved records',32,817,9)
   text(i+' / '+count,520,817,9)
 }
 return doc
}
