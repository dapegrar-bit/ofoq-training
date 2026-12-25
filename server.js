const express=require('express'),multer=require('multer'),limit=require('express-rate-limit'),{Pool}=require('pg'),crypto=require('crypto'),fs=require('fs');
const db=new Pool({connectionString:process.env.DATABASE_URL});
const q=async(s,p)=>(await db.query(s,p)).rows;
const app=express();app.set('trust proxy',1);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const verify=(p,h)=>crypto.timingSafeEqual(Buffer.from(hash(p,h.split(':')[0])),Buffer.from(h));
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const log=(u,a)=>q('insert into audit(user_id,action) values($1,$2)',[u,a]);
const bank=()=>process.env.BANK_INSTRUCTIONS||'بيانات التحويل لم تُضبط بعد. تواصل مع الإدارة قبل التحويل.';
const fail=(c,m)=>{throw Object.assign(new Error(m),{status:c,show:true})};
const page=(req,title,body)=>`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | أُفُق</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;800&display=swap"><link rel="stylesheet" href="/style.css"></head><body><header><a class="logo" href="/">أُفُق</a><nav><a href="/">الدورات</a>${req.user?`<a href="/me">رحلتي</a>${req.user.role==='admin'?'<a href="/admin">الإدارة</a>':''}<form method="post" action="/logout"><button class="quiet">خروج</button></form>`:'<a href="/login">دخول</a><a href="/register">حساب جديد</a>'}</nav></header><main>${body}</main><footer>© جميع الحقوق محفوظة  · إصدار 1.0  · تنفيذ بأيدٍ سعودية -  تنفيذ وبرمجة يحيى حمدي</footer></body></html>`;
const send=(req,res,t,b)=>res.send(page(req,t,b));
const field=(n,l,type='text',x='')=>`<label>${l}<input name="${n}" type="${type}" required ${x}></label>`;

app.use((req,res,next)=>{res.set({'Content-Security-Policy':"default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cache-Control':'no-store'});
 // CSRF: رفض أي طلب تعديل من أصل مختلف (مع كوكي SameSite=Strict)
 if(req.method==='POST'){let h;try{h=new URL(req.get('origin')).host}catch{}if(h!==req.get('host'))return res.status(403).send('طلب مرفوض')}next()});
app.use(express.static('public'));
app.use(express.urlencoded({extended:false,limit:'20kb'}));
app.get('/health',async(req,res)=>{await q('select 1');res.send('ok')});
app.use(async(req,res,next)=>{const t=/(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie||'')?.[1];req.token=t;
 if(t)req.user=(await q('select u.id,u.name,u.role from sessions s join users u on u.id=s.user_id where token=$1 and expires>now()',[sha(t)]))[0];next()});
const auth=(req,res,next)=>req.user?next():res.redirect('/login');
const admin=(req,res,next)=>req.user?.role==='admin'?next():res.status(403).send('غير مصرح');
const login=async(req,res,id)=>{const t=crypto.randomBytes(32).toString('hex');await q("insert into sessions values($1,$2,now()+interval '8 hours')",[sha(t),id]);res.cookie('sid',t,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:288e5});res.redirect('/me')};
const slow=limit({windowMs:9e5,limit:20});

app.get('/',async(req,res)=>{const s=String(req.query.s||'');const list=await q("select c.*,seats-(select count(*) from orders o where o.course_id=c.id and status='approved') as free from courses c where title ilike $1 order by id desc",[`%${s}%`]);
 send(req,res,'الدورات',`<section class="hero"><div><h1>أفقك القادم يبدأ بخطوة تتعلّمها</h1><p>دورات تدريبية مباشرة. اختر دورتك، حوّل رسومها، ويُفتح مقعدك بعد مراجعة الإدارة.</p><form><input name="s" value="${esc(s)}" placeholder="ابحث عن دورة" aria-label="بحث"><button>بحث</button></form></div><div class="arch" aria-hidden="true"><i></i><i></i><i></i></div></section><div class="grid">${list.map(c=>`<article><div class="cover c${c.id%3}"></div><h2>${esc(c.title)}</h2><p>${esc(c.summary)}</p><p>${c.hours} ساعة، المقاعد المتاحة: ${c.free}</p><strong>${esc(c.price)} ر.س</strong><a class="btn" href="/course/${c.id|0}">تفاصيل الدورة</a></article>`).join('')||'<p>لا توجد دورات مطابقة.</p>'}</div>`)});
app.get('/register',(req,res)=>send(req,res,'حساب جديد',`<form class="card" method="post"><h1>حساب جديد</h1>${field('name','الاسم الكامل')}${field('email','البريد','email')}${field('phone','الجوال','tel','pattern="(05|\\+9665)[0-9]{8}"')}${field('password','كلمة المرور (10 أحرف على الأقل)','password','minlength="10"')}<button>إنشاء الحساب</button></form>`));
app.post('/register',slow,async(req,res)=>{const{name,email,phone,password}=req.body;if(!name?.trim()||!/^\S+@\S+\.\S+$/.test(email)||!/^(05|\+9665)\d{8}$/.test(phone)||!(password?.length>=10))fail(400,'تحقق من البيانات المدخلة');
 const r=await q('insert into users(name,email,phone,pass) values($1,$2,$3,$4) on conflict do nothing returning id',[name.trim(),email.toLowerCase(),phone,hash(password)]);if(!r[0])fail(400,'تعذر إنشاء الحساب بهذا البريد');await login(req,res,r[0].id)});
app.get('/login',(req,res)=>send(req,res,'دخول',`<form class="card" method="post"><h1>دخول</h1>${field('email','البريد','email')}${field('password','كلمة المرور','password')}<button>دخول</button></form>`));
app.post('/login',slow,async(req,res)=>{const u=(await q('select * from users where email=$1',[String(req.body.email).toLowerCase()]))[0];if(!u||!verify(String(req.body.password),u.pass))fail(401,'البريد أو كلمة المرور غير صحيحة');await login(req,res,u.id)});
app.post('/logout',async(req,res)=>{if(req.token)await q('delete from sessions where token=$1',[sha(req.token)]);res.clearCookie('sid');res.redirect('/')});

app.get('/course/:id',async(req,res)=>{const id=parseInt(req.params.id)||0;const c=(await q('select * from courses where id=$1',[id]))[0];if(!c)fail(404,'الدورة غير موجودة');
 const o=req.user&&(await q('select status,reason from orders where user_id=$1 and course_id=$2 order by id desc limit 1',[req.user.id,id]))[0];
 let part;if(!req.user)part='<a class="btn" href="/login">سجّل الدخول لطلب مقعد</a>';
 else if(o?.status==='approved')part=`<h2>مساحة الدورة</h2><a class="btn" href="/course/${id}/learn">المحاضرات والتحضير والاختبارات</a>${c.link?`<a class="btn" href="${esc(c.link)}" rel="noreferrer">دخول اللقاء المباشر</a>`:'<p>سيظهر رابط اللقاء هنا.</p>'}`;
 else if(o?.status==='pending')part='<p class="note">سيتم اعتماد طلبكم بعد مراجعة الإدارة</p>';
 else part=`${o?`<p class="note">رُفض طلبك: ${esc(o.reason)}. يمكنك إعادة الرفع.</p>`:''}<h2>طلب مقعد بالتحويل البنكي</h2><p class="note">${esc(bank())}</p><form method="post" action="/course/${id}/order" enctype="multipart/form-data">${field('bank_ref','الرقم المرجعي للتحويل')}${field('amount','المبلغ المحوّل (ر.س)','number','step="0.01"')}${field('receipt','الإيصال: PDF أو صورة حتى 2 م.ب','file','accept=".pdf,.png,.jpg,.jpeg"')}<button>إرسال الطلب</button></form>`;
 send(req,res,c.title,`<div class="card"><h1>${esc(c.title)}</h1><p>${esc(c.summary)}</p><p><strong>${esc(c.price)} ر.س</strong>، ${c.hours} ساعة</p>${part}</div>`)});
const upload=multer({limits:{fileSize:2*1024*1024,files:1,fields:5}}).single('receipt');
const sniff=b=>b.subarray(0,5).toString()==='%PDF-'?'application/pdf':b.subarray(0,4).toString('hex')==='89504e47'?'image/png':b.subarray(0,3).toString('hex')==='ffd8ff'?'image/jpeg':null;
app.post('/course/:id/order',auth,slow,upload,async(req,res)=>{const id=parseInt(req.params.id)||0,ref=String(req.body.bank_ref||'').trim().toUpperCase(),amt=Number(req.body.amount),mime=req.file&&sniff(req.file.buffer);
 const c=(await q('select price from courses where id=$1',[id]))[0];if(!c||!ref||!(amt>0)||!mime)fail(400,'تحقق من المرجع والمبلغ ونوع الملف');
 try{await q('insert into orders(user_id,course_id,amount,bank_ref,receipt,mime) values($1,$2,$3,$4,$5,$6)',[req.user.id,id,amt,ref,req.file.buffer,mime])}catch(e){if(e.code==='23505')fail(409,'يوجد طلب سابق لهذه الدورة أو بهذا المرجع');throw e}
 res.redirect('/me')});
app.get('/me',auth,async(req,res)=>{const l=await q('select o.id,o.status,o.reason,c.id cid,c.title from orders o join courses c on c.id=o.course_id where user_id=$1 order by o.id desc',[req.user.id]);const ar={pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض'};
 send(req,res,'رحلتي',`<h1>مرحباً ${esc(req.user.name)}</h1><div class="grid">${l.map(o=>`<article><h2>${esc(o.title)}</h2><p>طلب رقم OF-${o.id}</p><p class="${o.status}">${ar[o.status]}${o.reason?': '+esc(o.reason):''}</p><a class="btn" href="/course/${o.cid}">فتح الدورة</a></article>`).join('')||'<p>لا توجد طلبات بعد. <a href="/">تصفح الدورات</a></p>'}</div>`)});

app.get('/admin',admin,async(req,res)=>{const s=(await q("select count(*) filter(where status='pending') p,count(*) filter(where status='approved') a,coalesce(sum(amount) filter(where status='approved'),0) m from orders"))[0];
 const l=await q("select o.id,o.amount,o.bank_ref,u.name,c.title,c.price from orders o join users u on u.id=o.user_id join courses c on c.id=o.course_id where status='pending' order by o.id");
 send(req,res,'الإدارة',`<h1>لوحة الإدارة</h1><div class="stats"><p><b>${s.p}</b>طلبات تنتظر</p><p><b>${s.a}</b>مقاعد معتمدة</p><p><b>${s.m}</b>إيرادات معتمدة (ر.س)</p></div><a class="btn" href="/admin/bank">المطابقة البنكية</a>${(await q('select id,title from courses order by id')).map(c=>`<a class="btn quiet" href="/admin/course/${c.id}">محتوى: ${esc(c.title)}</a>`).join('')}<h2>طلبات المراجعة</h2><div class="grid">${l.map(o=>`<article><h2>OF-${o.id}: ${esc(o.name)}</h2><p>${esc(o.title)}</p><p>المرجع ${esc(o.bank_ref)}، المبلغ ${o.amount} من ${o.price}</p><a href="/admin/receipt/${o.id}">تنزيل الإيصال</a><form method="post" action="/admin/review/${o.id}"><input name="reason" placeholder="سبب الرفض" aria-label="سبب الرفض"><button name="status" value="approved">اعتماد</button><button class="quiet" name="status" value="rejected">رفض</button></form></article>`).join('')||'<p>لا توجد طلبات معلقة.</p>'}</div><form class="card" method="post" action="/admin/course"><h2>إضافة دورة</h2>${field('title','العنوان')}${field('summary','الوصف')}${field('price','السعر','number','min="0" step="0.01"')}${field('hours','الساعات','number','min="1"')}${field('seats','المقاعد','number','min="1"')}<label>رابط اللقاء<input name="link" type="url" pattern="https://.*"></label><button>نشر الدورة</button></form>`)});
app.get('/admin/receipt/:id',admin,async(req,res)=>{const r=(await q('select receipt,mime from orders where id=$1',[parseInt(req.params.id)||0]))[0];if(!r)fail(404,'غير موجود');res.attachment('receipt.'+r.mime.split('/')[1]).type(r.mime).send(r.receipt)});
app.post('/admin/course',admin,async(req,res)=>{const{title,summary,price,hours,seats,link=''}=req.body;if(!title||!summary||(link&&!link.startsWith('https://')))fail(400,'بيانات الدورة غير صحيحة');await q('insert into courses(title,summary,price,hours,seats,link) values($1,$2,$3,$4,$5,$6)',[title,summary,price,hours,seats,link]);await log(req.user.id,'course:create');res.redirect('/admin')});
app.post('/admin/review/:id',admin,async(req,res)=>{const id=parseInt(req.params.id)||0,{status,reason}=req.body;if(!['approved','rejected'].includes(status)||(status==='rejected'&&!reason?.trim()))fail(400,'اكتب سبب الرفض');
 const c=await db.connect();try{await c.query('begin');
  const o=(await c.query("select course_id from orders where id=$1 and status='pending' for update",[id])).rows[0];if(!o)fail(409,'تمت مراجعة الطلب سابقاً');
  if(status==='approved'){const s=(await c.query('select seats from courses where id=$1 for update',[o.course_id])).rows[0].seats;const n=(await c.query("select count(*)::int n from orders where course_id=$1 and status='approved'",[o.course_id])).rows[0].n;if(n>=s)fail(409,'اكتملت المقاعد')}
  await c.query('update orders set status=$1,reason=$2,reviewed_by=$3,reviewed_at=now() where id=$4',[status,status==='rejected'?reason.trim():null,req.user.id,id]);
  await c.query('insert into audit(user_id,action) values($1,$2)',[req.user.id,`order:${id}:${status}`]);await c.query('commit')}catch(e){await c.query('rollback');throw e}finally{c.release()}
 res.redirect('/admin')});
require('./features')({app,q,db,esc,send,field,auth,admin,slow,fail,log});
app.use((e,req,res,next)=>{const code=e.status||(e.name==='MulterError'?400:500);if(code===500)console.error(e.message);res.status(code).send(page(req,'تنبيه',`<p class="note">${e.show?esc(e.message):'تعذر تنفيذ الطلب'}</p>`))});

(async()=>{await db.query(fs.readFileSync('schema.sql','utf8'));const{ADMIN_EMAIL:e,ADMIN_PASSWORD:p}=process.env;
 if (e?.trim() && p?.length >= 12) {   await q(     `INSERT INTO users(name,email,phone,pass,role)      VALUES('المدير',$1,'-',$2,'admin')      ON CONFLICT (email) DO UPDATE      SET pass = EXCLUDED.pass      WHERE users.role = 'admin'`,     [e.trim().toLowerCase(), hash(p)]   );   console.log('Admin account initialization completed'); } else {   console.warn('Admin credentials missing or password too short'); }
 if(process.env.SEED==='1'&&process.env.NODE_ENV!=='production'&&!(await q('select 1 from courses'))[0])await q("insert into courses(title,summary,price,hours,seats) values('[تجريبي] إدارة المشاريع','بيانات معاينة',750,12,20),('[تجريبي] تحليل البيانات','بيانات معاينة',900,16,15)");
 app.listen(process.env.PORT||3000,()=>console.log('ready'))})();
