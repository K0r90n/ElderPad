import { DatabaseSync } from 'node:sqlite';
export function d1(){const db=new DatabaseSync(':memory:');
 const st=(sql,a=[])=>({bind:(...x)=>st(sql,x),run:async()=>db.prepare(sql).run(...a),all:async()=>({results:db.prepare(sql).all(...a)}),first:async()=>db.prepare(sql).get(...a)??null});
 return {prepare:s=>st(s),batch:async l=>{const o=[];for(const x of l)o.push(await x.run());return o},roh:db}}
