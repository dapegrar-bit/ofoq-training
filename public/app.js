(()=>{const R=document.documentElement,get=(k,d)=>{try{return localStorage.getItem(k)||d}catch{return d}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let theme=get('theme',matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),lang=get('lang','ar');
const apply=()=>{R.dataset.theme=theme;R.lang=lang;R.dir=lang==='ar'?'rtl':'ltr'};apply();
addEventListener('DOMContentLoaded',()=>{const nav=document.querySelector('header nav');if(!nav)return;
const P={'/':'M3 11l9-8 9 8 M5 10v11h14V10','/courses':'M4 4h16v12H4z M2 20h20','/paths':'M5 19a2 2 0 1 0 .1 0 M19 5a2 2 0 1 0 .1 0 M7 19h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7','/stats':'M4 20V10 M10 20V4 M16 20v-7 M2 20h20','/faq':'M12 3a9 9 0 1 0 .1 0 M9 9a3 3 0 1 1 3 3v2 M12 17h0','/about':'M12 3a9 9 0 1 0 .1 0 M12 11v6 M12 7h0'};
const en={'الرئيسية':'Home','الدورات التدريبية':'Courses','المسارات':'Paths','الأرقام':'Numbers','الأسئلة':'FAQ','عن المنصة':'About','رحلتي التدريبية':'My journey','لوحة التحكم':'Dashboard','الإشعارات':'Notifications','الملف الشخصي':'Profile','الدعم':'Support','تسجيل الخروج':'Sign out','دخول':'Sign in','حساب جديد':'Register'};
const anchor=nav.querySelector('a[href="/courses"]');let last=anchor;
for(const[h,t]of[['/paths','المسارات'],['/stats','الأرقام'],['/faq','الأسئلة'],['/about','عن المنصة']]){const a=document.createElement('a');a.href=h;a.textContent=t;last?last.after(a):nav.append(a);last=a}
const items=[...nav.querySelectorAll('a,button')].map(e=>[e,e.textContent.trim()]);
const label=()=>items.forEach(([e,t])=>{e.textContent=lang==='en'&&en[t]||t;const d=P[e.getAttribute('href')];if(d)e.insertAdjacentHTML('afterbegin',`<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`)});
const btn=(text,fn)=>{const b=document.createElement('button');b.type='button';b.className='tool';const draw=()=>b.textContent=text();b.onclick=()=>{fn();apply();label();draw()};draw();nav.append(b)};
btn(()=>theme==='dark'?'☀ نهاري':'☾ ليلي',()=>set('theme',theme=theme==='dark'?'light':'dark'));
btn(()=>lang==='ar'?'EN':'ع',()=>{set('lang',lang=lang==='ar'?'en':'ar');location.reload()});label();
const path=location.pathname,link=(h,t)=>{const a=document.createElement('a');a.href=h;a.textContent=t;if(h===path)a.className='on';return a};
const side=document.querySelector('aside');if(side)for(const[h,t]of[['/admin/reports','التقارير'],['/admin/certificates','الشهادات'],['/admin/calendar','التقويم'],['/admin/audit','سجل العمليات'],['/admin/insights','مؤشرات اليوم'],['/admin/attendance','سجل الحضور'],['/admin/quizzes','نتائج الاختبارات']])side.append(link(h,t));
if(/^\/(dashboard|my|profile|payments|certificates|journey)/.test(path)){const n=document.createElement('nav');n.className='sub';for(const[h,t]of[['/dashboard','لوحة التحكم'],['/my-courses','دوراتي التدريبية'],['/my/lectures','محاضراتي'],['/my/results','نتائجي'],['/my/calendar','التقويم'],['/my/achievements','إنجازاتي'],['/payments','المدفوعات'],['/certificates','شهاداتي'],['/profile','ملفي الشخصي'],['/my/support','الدعم']])n.append(link(h,t));document.querySelector('main').prepend(n)}
document.querySelectorAll('main h1').forEach((h,i)=>h.dataset.num=String(i+1).padStart(2,'0'));
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)for(const b of document.querySelectorAll('.kpi b,.num.big')){const end=+b.textContent;if(!Number.isFinite(end))continue;const done=b.textContent,t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/900);b.textContent=p<1?Math.round(end*p):done;if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
if(lang==='en'){const E=window.EN,T=v=>{const k=v.trim();return E[k]?v.replace(k,E[k]):v};const w=document.createTreeWalker(document.body,4);let t;while(t=w.nextNode())t.nodeValue=T(t.nodeValue);for(const el of document.querySelectorAll('[placeholder],[aria-label]'))for(const a of['placeholder','aria-label'])if(el.hasAttribute(a))el.setAttribute(a,T(el.getAttribute(a)));document.title=document.title.split(' | ').map(T).join(' | ')}
const hero=document.querySelector('.hero');if(!hero||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
const c=document.createElement('canvas');c.className='rain';c.setAttribute('aria-hidden','true');hero.prepend(c);const x=c.getContext('2d');let y=[];
const size=()=>{c.width=hero.clientWidth;c.height=hero.clientHeight;y=Array.from({length:Math.ceil(c.width/22)},()=>Math.random()*c.height)};size();addEventListener('resize',size);
setInterval(()=>{if(document.hidden)return;x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,.18)';x.fillRect(0,0,c.width,c.height);x.globalCompositeOperation='source-over';x.fillStyle='#ffd1ec';x.font='14px monospace';y.forEach((v,i)=>{x.fillText(Math.random()*10|0,i*22,v);y[i]=v>c.height&&Math.random()>.95?0:v+18})},90)})})();

addEventListener('DOMContentLoaded',()=>{const s=document.createElement('script');s.src='/chat.js';document.body.append(s)});
