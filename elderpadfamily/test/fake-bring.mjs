// Nachgebauter Bring!-Dienst nach dem Paket bring-api
export function fakeBring(){
 const f={aus:false,logins:0,pw:'geheim',token:'t1',gilt:604800,log:[],listen:[{listUuid:'eigen',name:'Zuhause',theme:'x'},{listUuid:'fam',name:'Zuhause',theme:'x'}],
  purchase:[{uuid:'u1',itemId:'Rüebli',specification:'1 kg',attributes:[]},{uuid:'u2',itemId:'Milch',specification:'2 Liter',attributes:[]}],recently:[{uuid:'u3',itemId:'Brot',specification:'',attributes:[]}]};
 const j=(d,s=200)=>new Response(JSON.stringify(d),{status:s});let nr=9;
 f.fetch=async(u,o={})=>{u=String(u);const m=o.method||'GET';f.log.push(m+' '+u);
  if(f.aus)throw new TypeError('netz');
  if(u==='https://web.getbring.com/locale/articles.de-DE.json')return j({'Rüebli':'Karotten','Milch':'Milch','Brot':'Brot','Poulet':'Hähnchen'});
  const w=u.replace('https://api.getbring.com/rest/','');const p=new URLSearchParams(m==='POST'?o.body:'');
  if(w==='v2/bringauth'){f.logins++;if(p.get('password')!==f.pw)return j({message:'nein'},401);return j({uuid:'nutz',publicUuid:'pub',bringListUUID:'eigen',access_token:f.token,refresh_token:'r1',token_type:'Bearer',expires_in:f.gilt})}
  if(w==='v2/bringauth/token'){if(p.get('refresh_token')!=='r1')return j({},401);f.token='t-neu';return j({access_token:'t-neu',refresh_token:'r1',token_type:'Bearer',expires_in:604800})}
  if(o.headers.Authorization!=='Bearer '+f.token||!o.headers['X-BRING-API-KEY'])return j({message:'x'},401);
  if(w==='bringusers/nutz/lists')return j({lists:f.listen});
  if(w==='bringusersettings/nutz')return j({usersettings:[],userlistsettings:[{listUuid:'fam',usersettings:[{key:'listArticleLanguage',value:'de-DE'}]}]});
  if(w==='v2/bringlists/fam'&&m==='GET')return j({uuid:'fam',status:'SHARED',items:{purchase:f.purchase,recently:f.recently}});
  if(w==='v2/bringlists/fam/items'&&m==='PUT'){for(const c of JSON.parse(o.body).changes){
    const alt=[...f.purchase,...f.recently].find(x=>c.uuid?x.uuid===c.uuid:x.itemId===c.itemId);f.purchase=f.purchase.filter(x=>x!==alt);f.recently=f.recently.filter(x=>x!==alt);
    const n={uuid:alt?alt.uuid:'n'+ ++nr,itemId:c.itemId,specification:c.spec,attributes:[]};
    if(c.operation==='TO_PURCHASE')f.purchase.push(n);else if(c.operation==='TO_RECENTLY')f.recently.unshift(n);else if(c.operation!=='REMOVE')throw Error(c.operation)}return new Response(null,{status:204})}
  throw Error('unerwartet '+m+' '+w)};
 return f}
