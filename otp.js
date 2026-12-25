const crypto=require('crypto');
module.exports=({app,q,send,fail,login,slow,sha,esc})=>{
 const cookieOpts={httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:600000,path:'/'};
 const token=req=>/(?:^|; )otp_pending=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
 const digest=(t,s,c)=>crypto.createHmac('sha256',t).update(s+':'+c).digest('hex');
 async function issue(req,res,u,target){
  const key=(process.env.RESEND_API_KEY||'').trim(),from=(process.env.MAIL_FROM||'').trim();
  if(!key||!from)fail(503,'خدمة التحقق بالبريد غير متاحة حاليًا. تواصل مع مسؤول المنصة.');
  const t=crypto.randomBytes(32).toString('hex'),s=crypto.randomBytes(16).toString('hex'),code=String(crypto.randomInt(0,1000000)).padStart(6,'0');
  const rows=await q(`insert into login_otp(user_id,token,salt,digest,email,pass_snapshot,target,expires) values($1,$2,$3,$4,$5,$6,$7,now()+interval '10 minutes') on conflict(user_id) do update set token=excluded.token,salt=excluded.salt,digest=excluded.digest,email=excluded.email,pass_snapshot=excluded.pass_snapshot,target=excluded.target,expires=excluded.expires,attempts=0,sent_at=now() where login_otp.sent_at < now()-interval '60 seconds' returning user_id`,[u.id,sha(t),s,digest(t,s,code),u.email,u.pass,target]);
  if(!rows.length)fail(429,'انتظر دقيقة قبل طلب رمز جديد.');
  try{await require('./mail').deliver(u.email,'رمز تأكيد الدخول | أُفُق',`رمز تأكيد دخولك: ${code}\nصالح لمدة 10 دقائق ولمرة واحدة.`)}catch(e){await q('delete from login_otp where token=$1',[sha(t)]);console.error('[OTP_MAIL_FAILURE]',e.message);await q('insert into audit(user_id,action) values($1,$2)',[u.id,'otp:mail:'+e.message]);fail(503,'تعذر إرسال رمز التحقق. حاول تسجيل الدخول مجددًا أو تواصل مع الإدارة.');}
  res.cookie('otp_pending',t,cookieOpts);res.redirect('/verify-login');
 }
 async function pending(req){const t=token(req);if(!t)return null;return (await q(`select o.*,u.role,u.account_state from login_otp o join users u on u.id=o.user_id where o.token=$1 and o.expires>now() and u.email=o.email and u.pass=o.pass_snapshot and u.account_state='active'`,[sha(t)]))[0];}
 app.get('/verify-login',async(req,res)=>{const p=await pending(req);if(!p)return res.redirect('/login');const masked=p.email.replace(/^(.{1,2})[^@]*@/,'$1***@');send(req,res,'تأكيد الدخول',`<section class="card otp-card"><h1>تأكيد تسجيل الدخول</h1><p>أرسلنا رمزًا من 6 أرقام إلى ${esc(masked)}</p><p>الرمز صالح لمدة 10 دقائق.</p><form method="post"><label>رمز التحقق<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required dir="ltr"></label><button>تأكيد الدخول</button></form><form method="post" action="/verify-login/resend"><button class="quiet">إعادة إرسال الرمز (بعد دقيقة)</button></form><a href="/login">العودة لتسجيل الدخول</a></section>`)});
 app.post('/verify-login',slow,async(req,res)=>{const t=token(req),p=await pending(req);if(!p||p.attempts>=5)fail(401,'انتهت صلاحية الرمز أو المحاولات. سجل الدخول مجددًا.');const code=String(req.body.code||'');if(!/^\d{6}$/.test(code))fail(400,'أدخل ستة أرقام.');const d=digest(t,p.salt,code);const used=await q(`delete from login_otp o using users u where o.token=$1 and o.digest=$2 and o.attempts<5 and o.expires>now() and u.id=o.user_id and u.email=o.email and u.pass=o.pass_snapshot and u.account_state='active' returning o.user_id,o.target`,[sha(t),d]);if(!used.length){await q('update login_otp set attempts=attempts+1 where token=$1 and attempts<5',[sha(t)]);fail(401,'رمز غير صحيح أو منتهي. ارجع إلى صفحة التحقق للمحاولة مجددًا.');}res.clearCookie('otp_pending',{path:'/'});await login(req,res,used[0].user_id,used[0].target);});
 app.post('/verify-login/resend',slow,async(req,res)=>{const p=await pending(req);if(!p)return res.redirect('/login');await issue(req,res,{id:p.user_id,email:p.email,pass:p.pass_snapshot},p.target)});
 return issue;
};
