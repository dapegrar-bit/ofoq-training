(async()=>{const T=(a,e)=>document.documentElement.lang==='en'?e:a,el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
const get=async u=>{const r=await fetch(u,{redirect:'manual'});if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw 0;return r.json()};
let s;try{s=await get('/api/chat')}catch{return}
const path=location.pathname,main=document.querySelector('main');
const link=(box,h,t)=>{const a=el('a',h===path?'on':'',t);a.href=h;box.append(a);return a};
if(s.admin){const aside=document.querySelector('aside');if(aside)link(aside,'/admin/support',T('صندوق الدعم','Support inbox')+(s.unread?` (${s.unread})`:''));
 const m=/^\/admin\/users\/(\d+)$/.exec(path);if(m)link(main,'/admin/support/'+m[1],T('محادثة المتدرب','Message trainee')).classList.add('btn');
 if(path==='/admin')try{const p=await get('/api/pulse'),g=el('div','pulse');for(const[n,a,e,h]of[[p.orders,'طلبات تنتظر قرارك','Requests to review','/admin/orders'],[p.msgs,'رسائل جديدة','New messages','/admin/support'],[p.today,'محاضرات اليوم','Lectures today','/admin/courses/content']]){const c=link(g,h,'');c.append(el('b','',n),el('span','',T(a,e)))}(document.querySelector('aside')?.nextElementSibling||main).prepend(g)}catch{}return}
const sub=document.querySelector('.sub');if(sub)link(sub,'/my/notifications',T('الإشعارات','Notifications'));
const fab=el('button','fab'),box=el('section','chatbox'),log=el('div','chat-log'),form=el('form'),input=el('input'),chips=el('div','chips');box.hidden=true;input.maxLength=800;input.required=true;input.placeholder=T('اكتب رسالتك','Type a message');
const send=async body=>{const r=await fetch('/api/chat',{method:'POST',body:new URLSearchParams({body})});if(r.ok)await load();else log.append(el('p','msg bot',T('تعذر الإرسال، حاول بعد قليل','Could not send, try again shortly')))};
for(const t of['حالة طلبي','محاضرتي القادمة','شهادتي','أريد التحدث مع الإدارة']){const b=el('button','quiet',t);b.type='button';b.onclick=()=>send(t);chips.append(b)}
const draw=d=>{fab.textContent=T('✦ الدعم','✦ Support')+(d.unread&&box.hidden?` (${d.unread})`:'');log.replaceChildren(...[{sender:'bot',body:T('أهلاً، أنا مساعد الدعم الآلي. رسائلك تصل إلى الإدارة أيضاً.','Hi, I am the automated assistant. Your messages also reach the admin.')},...d.list].map(m=>el('p','msg '+m.sender,m.body)));log.scrollTop=log.scrollHeight};
const load=async()=>{try{draw(await get('/api/chat'+(box.hidden?'':'?open=1')))}catch{}};
fab.onclick=()=>{box.hidden=!box.hidden;load()};form.onsubmit=e=>{e.preventDefault();const v=input.value;input.value='';send(v)};
form.append(input,el('button','',T('إرسال','Send')));box.append(log,chips,form);document.body.append(box,fab);draw(s);
if(location.hash==='#chat')fab.click();addEventListener('hashchange',()=>{if(location.hash==='#chat'&&box.hidden)fab.click()});setInterval(()=>{if(!document.hidden)load()},8000)})();
