const calc=require('./ledger'),assert=require('node:assert/strict')
const row=(type,qty,rate,mode='Cash',date='2026-01-01')=>({type,qty,rate,mode,date,name:'Rice',customer:'Ali'})
const rows=[row('Purchase',10,200),row('Purchase',10,220),row('Sale',10,250,'Udhaar','2026-01-02'),row('Expense',1,50,'Cash','2026-01-02'),row('Recovery',1,500,'Online','2026-01-03')]
const daily=calc(rows,'2026-01-02','2026-01-02')
assert.equal(daily.totals.Profit,350)
assert.equal(daily.totals.Purchase,0)
assert.equal(daily.stock.get('rice').qty,10)
assert.equal(daily.dues.get('ali'),2500)
assert.equal(calc(rows).dues.get('ali'),2000)
assert.equal(calc(rows).totals.Online,500)
assert.equal(calc(rows).totals.Sale,2500)
assert.throws(()=>calc([...rows,row('Sale',21,250)]))
assert.throws(()=>calc([...rows,row('Recovery',1,3000)]))
console.log('Ledger tests passed')
assert.throws(()=>calc([{...rows[0],time:'24:01'}]))
assert.equal(calc([{...rows[0],time:'12:30'}]).entries[0].time,'12:30')
for(const [name,unit] of [['Chawal','kg'],['Rice','kg'],['Bananas','dozen'],['Oranges','dozen'],['Doodh','litre']]){
 assert.equal(calc([{...rows[0],name}]).entries[0].unit,unit)
}
assert.equal(calc([{...rows[0],unit:'bag'},rows[2]]).entries[1].unit,'bag')
assert.throws(()=>calc([{...rows[0],unit:'bag'},{...rows[2],unit:'kg'}]))
const settled=rows.map((r,i)=>i===2?{...r,paidAmount:2000,channel:'Cash',paidOn:'2026-01-04'}:r)
assert.equal(calc(settled).balances.get(2),0)
assert.equal(calc(settled).totals.Cash,2000)
assert.equal(calc(settled,'2026-01-04').totals.Cash,2000)
assert.equal(calc(settled,'','2026-01-03').dues.get('ali'),2000)
assert.equal(calc(settled).totals.Profit,350)
assert.equal(calc([...rows.slice(0,4),{...rows[4],pending:true}]).dues.get('ali'),2500)
assert.equal(calc([rows[0],{...rows[2],mode:'Cash',pending:true}]).totals.Cash,0)
const direct={...rows[2],mode:'Cash',direct:true,unitCost:200,pending:true}
assert.equal(calc([direct]).totals.Profit,0)
assert.equal(calc([direct]).balances.get(0),2500)
const done={...direct,pending:false,paidOn:direct.date,paidAmount:2500,channel:'Cash'}
assert.equal(calc([done]).totals.Profit,500)
assert.equal(calc([done]).totals.Cash,2500)
assert.equal(calc([done]).balances.get(0),0)
const awaitingDelivery={...direct,delivered:false}
assert.equal(calc([awaitingDelivery]).dues.size,0)
const paidUndelivered={...awaitingDelivery,pending:false,paidOn:'2026-01-02',paidAmount:2500,channel:'Cash'}
assert.equal(calc([paidUndelivered]).dues.size,0)
const deliveredLater={...awaitingDelivery,delivered:true,deliveredOn:'2026-01-03'}
assert.equal(calc([deliveredLater],'','2026-01-02').dues.size,0)
assert.equal(calc([deliveredLater]).dues.get('ali'),2500)
assert.throws(()=>calc([awaitingDelivery,row('Recovery',1,100,'Cash','2026-01-02')]))
const paidBeforeDelivery={...deliveredLater,pending:false,paidOn:'2026-01-02',paidAmount:2500,channel:'Cash'}
assert.equal(calc([paidBeforeDelivery]).dues.get('ali'),0)
assert.throws(()=>calc([{...deliveredLater,deliveredOn:'2025-12-31'}]))
const overpaidAcrossRecovery={...deliveredLater,pending:true,paidOn:'2026-01-05',paidAmount:1000,channel:'Cash'}
assert.throws(()=>calc([overpaidAcrossRecovery,row('Recovery',2,1000,'Cash','2026-01-04')]))
const paidUndeliveredOrder={...direct,date:'2026-01-05',qty:1,rate:1000,unitCost:500,pending:false,delivered:false}
const customer=calc([deliveredLater,row('Recovery',1,500,'Cash','2026-01-04'),paidUndeliveredOrder]).customers.get('ali')
assert.equal(customer.orders,2)
assert.equal(customer.sales,3500)
assert.equal(customer.paid,1500)
assert.equal(customer.loan,2000)
const sameNameCustomers=[
 {type:'Customer',customerId:'C0001',customer:'Sam'},
 {type:'Customer',customerId:'C0002',customer:'Sam'},
 {...direct,customer:'Sam',customerId:'C0001',delivered:true,deliveredOn:'2026-01-02'},
 {...direct,qty:2,rate:100,unitCost:50,customer:'Sam',customerId:'C0002',delivered:true,deliveredOn:'2026-01-02'},
 {...row('Recovery',1,500,'Cash','2026-01-03'),customerId:'C0001'}
]
const separateCustomers=calc(sameNameCustomers).customers
assert.equal(separateCustomers.get('C0001').loan,2000)
assert.equal(separateCustomers.get('C0001').paid,500)
assert.equal(separateCustomers.get('C0002').loan,200)
assert.equal(separateCustomers.get('C0002').paid,0)
assert.throws(()=>calc([{...direct,customerId:'C9999'}]))

{
 const clients=['C0001','C0002'].map(customerId=>({customerId,type:'Customer',customer:'Same'}))
 const items=[50,55].map(rate=>({name:'Sugar',qty:200,rate,unitCost:40,unit:'kg'}))
 const order={date:'2026-12-31',name:'Sugar / Sugar',customer:'Same',customerId:'C0001',items,type:'Sale',direct:true,qty:1,rate:21000,unitCost:16000,mode:'Cash',pending:true,delivered:true}
 const report=calc([...clients,order])
 assert.equal(report.customers.get('C0001').loan,21000)
 assert.equal(report.customers.get('C0002').orders,0)
 assert.equal(calc([...clients,{...order,pending:false}]).totals.Profit,5000)
 assert.throws(()=>calc([...clients,{...order,rate:55}]))
}
{
 const stock={type:'Stock',kind:'Opening',storeId:'S1',name:'Sugar',unit:'kg',qty:500,date:'2026-12-31'}
 const order={...stock,type:'Sale',direct:true,qty:400,rate:50,unitCost:40,mode:'Cash',customer:'A',pending:true,delivered:false}
 const base=[stock,{...stock,kind:'Restock',qty:100},{...stock,storeId:'S2',qty:10}]
 assert.equal(calc(base).totals.Sale,0)
 assert.doesNotThrow(()=>calc([...base,order]))
 assert.throws(()=>calc([...base,order,{...order,qty:201}]))
 assert.throws(()=>calc([...base,{...order,storeId:'S2'}]))
 assert.throws(()=>calc([...base,{...order,storeId:'S3'}]))
 assert.throws(()=>calc([...base,stock]))
 assert.doesNotThrow(()=>calc([...base,{...order,delivered:true},{...order,qty:200}]))
}