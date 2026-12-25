const crypto=require('crypto');
module.exports=async q=>{
 const configured=process.env.IDENTITY_KEY;
 if(configured && !/^[a-fA-F0-9]{64}$/.test(configured)) throw new Error('IDENTITY_KEY must contain 64 hexadecimal characters');
 const saved=(await q("select value from site_settings where key='internal_identity_key'"))[0]?.value;
 if(saved && configured && saved.toLowerCase()!==configured.toLowerCase()) throw new Error('Identity key mismatch: restore the original key');
 if(saved){process.env.IDENTITY_KEY=saved;return;}
 if(configured)return;
 const existing=(await q('select count(*)::int n from users where identity_enc is not null'))[0].n;
 if(existing)throw new Error('Restore the original IDENTITY_KEY before starting; encrypted identities already exist');
 await q("insert into site_settings(key,value) values('internal_identity_key',$1) on conflict do nothing",[crypto.randomBytes(32).toString('hex')]);
 process.env.IDENTITY_KEY=(await q("select value from site_settings where key='internal_identity_key'"))[0].value;
};
