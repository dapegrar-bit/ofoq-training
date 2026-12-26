module.exports=({app,q,send,auth,admin,esc})=>{
const tz='Asia/Riyadh',fmt=(d,o)=>new Intl.DateTimeFormat(o.l||'en-CA',{timeZone:tz,...o}).format(d);
const view=(path,guard,mine)=>app.get(path,guard,async(req,res)=>{
 const m=/^20\d\d-(0[1-9]|1[0-2])$/.test(req.query.m)?req.query.m:fmt(new Date(),{}).slice(0,7),[y,mo]=m.split('-').map(Number);
 const l=await q(`select l.title,l.starts,l.course_id,c.title course from lectures l join courses c on c.id=l.course_id ${mine?"join orders o on o.course_id=c.id and o.status='approved' and o.user_id=$2":''} where to_char(l.starts at time zone '${tz}','YYYY-MM')=$1 order by l.starts`,mine?[m,req.user.id]:[m]);
 const by={};for(const x of l)(by[Number(fmt(x.starts,{}).slice(8))]??=[]).push(x);
 const first=new Date(Date.UTC(y,mo-1,1)).getUTCDay(),days=new Date(Date.UTC(y,mo,0)).getUTCDate(),today=fmt(new Date(),{});
 const shift=n=>new Date(Date.UTC(y,mo-1+n,1)).toISOString().slice(0,7),href=x=>mine?`/course/${x.course_id}/learn`:`/admin/course/${x.course_id}`;
 const cells=Array(first).fill('<div></div>').concat(Array.from({length:days},(_,i)=>{const d=i+1,e=by[d]||[];return `<div class="day ${e.length?'busy':''} ${today===`${m}-${String(d).padStart(2,'0')}`?'today':''}"><b>${d}</b>${e.map(x=>`<a href="${href(x)}" title="${esc(x.course)}">${fmt(x.starts,{l:'ar-SA',hour:'numeric',minute:'2-digit'})} ${esc(x.title)}</a>`).join('')}</div>`}));
 send(req,res,'التقويم',`<h1>التقويم</h1><div class="cal-head"><a class="btn" href="?m=${shift(-1)}">السابق</a><h2>${fmt(new Date(Date.UTC(y,mo-1,15)),{l:'ar-SA-u-ca-gregory',month:'long',year:'numeric'})}</h2><a class="btn" href="?m=${shift(1)}">التالي</a></div><div class="cal">${['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'].map(x=>`<strong>${x}</strong>`).join('')}${cells.join('')}</div><p><span class="pending">${l.length} محاضرة هذا الشهر</span></p>`)});
view('/my/calendar',auth,true);view('/admin/calendar',admin,false);
};
