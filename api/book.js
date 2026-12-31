const {Pool}=require('pg')
const crypto=require('node:crypto')
const calculate=require('../ledger')
const password=process.env.DUKAAN_PASSWORD?.trim()
const pool=new Pool({connectionString:process.env.DATABASE_URL?.trim(),max:2,connectionTimeoutMillis:10000})
function signature(time){
 return crypto.createHmac('sha256',password).update('dukaan:'+time).digest('hex')
}
function equal(a,b){
 const x=Buffer.from(a),y=Buffer.from(b)
 return x.length===y.length&&crypto.timingSafeEqual(x,y)
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const fail=status=>res.status(status).json({error:status})
 if(!password||!process.env.DATABASE_URL)return fail(503)
 if(req.method!=='POST'||req.headers['x-dukaan']!=='1')return fail(403)
 const {action,pass,rows,version}=req.body||{}
 const cookie=(value,age)=>res.setHeader('Set-Cookie','__Host-shop='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age)
 if(action==='logout'){cookie('',0);return res.json({ok:true})}
 if(action==='login'){
   if(typeof pass!=='string'||!equal(pass,password))return fail(401)
   const expires=String(Date.now()+86400000)
   cookie(expires+'.'+signature(expires),86400)
 }else{
   const [,time,mac]=/(?:^|; *)__Host-shop=(\d+)\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')||[]
   if(!time||Number(time)<=Date.now()||!equal(signature(time),mac))return fail(401)
 }
 try{
   if(action==='save'){
     if(!Array.isArray(rows)||!Number.isInteger(version))return fail(400)
     try{calculate(rows)}catch{return fail(400)}
     const result=await pool.query('UPDATE dukaan_ledger_v1 SET entries=$1::jsonb, version=version+1 WHERE id=1 AND version=$2 RETURNING version',[JSON.stringify(rows),version])
     return result.rowCount?res.json(result.rows[0]):fail(409)
   }
   if(action==='login'){
     await pool.query("CREATE TABLE IF NOT EXISTS dukaan_ledger_v1 (id integer primary key, version integer NOT NULL DEFAULT 0, entries jsonb NOT NULL DEFAULT '[]')")
     await pool.query('INSERT INTO dukaan_ledger_v1(id) VALUES(1) ON CONFLICT DO NOTHING')
   }
   const result=await pool.query('SELECT entries,version FROM dukaan_ledger_v1 WHERE id=1')
   return res.json(result.rows[0])
 }catch(error){console.error(error.code);return fail(503)}
}
