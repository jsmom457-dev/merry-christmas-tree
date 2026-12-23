import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base=process.env.TEST_URL||"http://127.0.0.1:8793";
const id=()=>randomUUID().replaceAll("-","");
const user=()=>{
 let cookie="";
 return async(path,body)=>{
  const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(response.headers.get("set-cookie"))cookie=response.headers.get("set-cookie").split(";")[0];
  return response;
 };
};
const api=async(user,body,tree)=>{const r=await user("/api/tree"+(tree?"?id="+tree:""),body);return [r.status,await r.json()]};

test("frontend and shared D1 API", async()=>{
 const [owner,alice,bob,charlie]=[user(),user(),user(),user()];
 const page=await owner("/?demo=1&v=14"), html=await page.text();
 assert.equal(page.status,200);
 assert(html.includes('data-layout-revision="14"'));
 assert(html.includes(new URL("/a/og.jpg",base).href));
 assert.equal((await owner("/a/bigtree.webp")).status,200);
 assert.equal((await owner("/js/capsule-client.js")).status,200);
 const [status,created]=await api(owner,{action:"create",name:"테스트 트리"});
 assert.equal(status,201,JSON.stringify(created));
 const treeId=created.tree.id;
 assert.deepEqual((await api(alice,undefined,treeId))[1].letters,[]);
 const letter={action:"letter",id:id(),treeId,sender:"테스트 친구 A",question:"올해 나와 함께한 가장 행복했던 순간은?",answer:"행복한 추억",design:3};
 assert.equal((await api(alice,letter))[0],201);
 assert.equal((await api(alice,letter))[0],200);
 assert.equal((await api(alice,{...letter,id:id(),sender:"다른 이름"}))[0],409);
 assert.equal((await api(bob,{...letter,id:id(),sender:"테스트친구a"}))[0],409);
 assert.equal((await api(bob,{...letter,id:id(),sender:"테스트 친구 B",design:1}))[0],201);
 assert.equal((await api(charlie,{...letter,id:id(),sender:"테스트 친구 C",design:7}))[0],201);
 const [loaded,tree]=await api(owner,undefined,treeId);
 assert.equal(loaded,200);
 assert.equal(tree.letters.length,3);
 assert.equal(tree.hasWritten,false);
 assert(tree.letters.every(x=>!("visitorId" in x)&&!("senderKey" in x)));
 assert.equal((await api(alice,undefined,treeId))[1].hasWritten,true);
 const [otherStatus,other]=await api(owner,{action:"create",name:"다른 트리"});
 assert.equal(otherStatus,201);
 assert.equal((await api(alice,{...letter,treeId:other.tree.id,id:id()}))[0],201);
 assert.equal((await api(owner,undefined,"bad"))[0],404);
});
