const limit=require('express-rate-limit');
module.exports=({app,q,send,auth,admin,esc,fail})=>{
const add=(t,s,b)=>q('insert into messages(trainee_id,sender,body) values($1,$2,$3)',[t,s,b]);
const clean=v=>String(v||'').trim().slice(0,800)||fail(400,'اكتب رسالتك');
const slow=limit({windowMs:6e4,limit:12});
const when=d=>new Date(d).toLocaleString('ar-SA-u-ca-gregory',{timeZone:'Asia/Riyadh',dateStyle:'short',timeStyle:'short'});
async function bot(uid,text){
 if(/طلب|دفع|إيصال|ايصال|اعتماد|pay|order/i.test(text)){const o=(await q('select o.status,o.reason,c.title from orders o join courses c on c.id=o.course_id where user_id=$1 order by o.id desc limit 1',[uid]))[0];return o?`آخر طلب لك في «${o.title}»: ${({pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض'})[o.status]}${o.reason?'، السبب: '+o.reason:''}.`:'لا يوجد لديك طلب بعد. اختر دورة من صفحة الدورات.'}
 if(/محاضر|موعد|لقاء|lecture/i.test(text)){const l=(await q("select l.title,l.starts from lectures l join orders o on o.course_id=l.course_id and o.status='approved' and o.user_id=$1 where l.starts>now() order by l.starts limit 1",[uid]))[0];return l?`محاضرتك القادمة: ${l.title}، ${when(l.starts)}.`:'لا توجد محاضرة قادمة مسجلة لك.'}
 if(/شهاد|certif/i.test(text))return'شهاداتك في صفحة «شهاداتي»، ويشترط لإصدارها استيفاء متطلبات الدورة.';
 return'وصلت رسالتك إلى الإدارة، وسيظهر ردها هنا.'}
app.get('/api/chat',auth,async(req,res)=>{if(req.user.role==='admin')return res.json({admin:true,unread:(await q("select count(*)::int n from messages where sender='trainee' and not seen"))[0].n});
 const unread=(await q("select count(*)::int n from messages where trainee_id=$1 and sender='admin' and not seen",[req.user.id]))[0].n;
 if(req.query.open)await q("update messages set seen=true where trainee_id=$1 and sender='admin'",[req.user.id]);
 res.json({unread,list:(await q('select sender,body,at from messages where trainee_id=$1 order by id desc limit 50',[req.user.id])).reverse()})});
app.post('/api/chat',auth,slow,async(req,res)=>{if(req.user.role==='admin')fail(403,'استخدم صندوق الدعم');const b=clean(req.body.body);await add(req.user.id,'trainee',b);await add(req.user.id,'bot',await bot(req.user.id,b));res.sendStatus(204)});
app.get('/admin/support',admin,async(req,res)=>{const l=await q("select u.id,u.name,count(*) filter(where m.sender='trainee' and not m.seen)::int n,max(m.at) at from messages m join users u on u.id=m.trainee_id group by u.id order by n desc,at desc");
 send(req,res,'صندوق الدعم',`<h1>صندوق الدعم</h1><form class="card" method="post" action="/admin/support/all"><label>إعلان لجميع المتدربين<textarea name="body" required maxlength="800"></textarea></label><button>إرسال للجميع</button></form><div class="grid">${l.map(x=>`<article><h2>${esc(x.name)}</h2><p>${x.n?`<span class="pending">${x.n} جديدة</span> `:''}${when(x.at)}</p><a class="btn" href="/admin/support/${x.id}">فتح المحادثة</a></article>`).join('')||'<p>لا توجد محادثات.</p>'}</div>`)});
app.get('/admin/support/:id',admin,async(req,res)=>{const id=parseInt(req.params.id)||0,u=(await q("select name from users where id=$1 and role='trainee'",[id]))[0];if(!u)fail(404,'غير موجود');
 await q("update messages set seen=true where trainee_id=$1 and sender='trainee'",[id]);const l=await q('select sender,body,at from messages where trainee_id=$1 order by id',[id]);
 send(req,res,'محادثة',`<h1>${esc(u.name)}</h1><a class="btn quiet" href="/admin/users/${id}">ملف المتدرب</a><div class="panel chat-log">${l.map(m=>`<p class="msg ${m.sender}">${esc(m.body)}<small>${when(m.at)}</small></p>`).join('')}</div><form class="card" method="post"><label>ردك<textarea name="body" required maxlength="800"></textarea></label><button>إرسال الرد</button></form>`)});
app.post('/admin/support/all',admin,async(req,res)=>{await q("insert into messages(trainee_id,sender,body) select id,'admin',$1 from users where role='trainee'",[clean(req.body.body)]);res.redirect('/admin/support')});
app.post('/admin/support/:id',admin,async(req,res)=>{const id=parseInt(req.params.id)||0;if(!(await q("select 1 from users where id=$1 and role='trainee'",[id]))[0])fail(404,'غير موجود');await add(id,'admin',clean(req.body.body));res.redirect('/admin/support/'+id)});
app.get('/api/pulse',admin,async(req,res)=>res.json((await q("select (select count(*)::int from orders where status='pending') orders,(select count(*)::int from messages where sender='trainee' and not seen) msgs,(select count(*)::int from lectures where starts::date=current_date) today"))[0]));
app.get('/my/notifications',auth,async(req,res)=>{const l=await q(`select * from (select 'رسالة من الإدارة' t,body d,at,'#chat' h from messages where trainee_id=$1 and sender='admin'
 union all select 'اعتماد طلبك',c.title,o.reviewed_at,'/course/'||c.id||'/learn' from orders o join courses c on c.id=o.course_id where o.user_id=$1 and o.status='approved' and o.reviewed_at is not null
 union all select 'طلبك يحتاج تعديلاً',c.title||': '||coalesce(o.reason,''),o.reviewed_at,'/payments' from orders o join courses c on c.id=o.course_id where o.user_id=$1 and o.status='rejected') x order by at desc limit 40`,[req.user.id]);
 send(req,res,'الإشعارات',`<h1>الإشعارات</h1>${l.map(n=>`<article><h2><a href="${n.h}">${n.t}</a></h2><p>${esc(n.d)}</p><small>${when(n.at)}</small></article><br>`).join('')||'<p>لا توجد إشعارات.</p>'}`)});
};
