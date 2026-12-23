import { questions } from "../public/js/questions.js";
import { senderKey } from "../public/js/letter-identity.js";
import { initialize } from "./schema.js";

const validId = v => typeof v === "string" && /^[a-f0-9]{32}$/.test(v);
const newId = () => crypto.randomUUID().replace(/-/g, "");
const str = value => typeof value === "string" ? value.trim() : "";
const cookie = "christmas-visitor";
const fields = "id, tree_id AS treeId, sender, question, answer, design, created_at AS createdAt";
const treeFields = "id, name, created_at AS createdAt";

function identify(request) {
  const old = (request.headers.get("cookie") || "").split(";").map(c=>c.trim()).find(c=>c.startsWith(cookie+"="))?.slice(cookie.length+1) || "";
  const id = validId(old) ? old : newId();
  function json(body, status=200) {
    const headers = new Headers({"Cache-Control":"no-store"});
    if (!validId(old)) headers.set("Set-Cookie", cookie+"="+id+"; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax"+(new URL(request.url).protocol==="https:"?"; Secure":""));
    return Response.json(body, {status, headers});
  }
  return {id,json};
}

async function api(request, env) {
  const visitor = identify(request), {json} = visitor;
  const db = env.DB;
  try {
    if (request.method !== "GET" && request.method !== "POST") return json({error:"지원하지 않는 요청이에요."},405);
    await initialize(db);
    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id");
      if (!validId(id)) return json({error:"트리를 찾을 수 없어요."},404);
      const tree = await db.prepare("SELECT "+treeFields+" FROM trees WHERE id=?").bind(id).first();
      if (!tree) return json({error:"트리를 찾을 수 없어요."},404);
      const [data, already] = await Promise.all([
        db.prepare("SELECT "+fields+" FROM letters WHERE tree_id=? ORDER BY created_at,id LIMIT 1000").bind(id).all(),
        db.prepare("SELECT id FROM letters WHERE tree_id=? AND visitor_id=? LIMIT 1").bind(id,visitor.id).first()
      ]);
      return json({tree,letters:data.results,hasWritten:!!already});
    }

    if (Number(request.headers.get("content-length")||0)>12000) return json({error:"입력이 너무 길어요."},413);
    const raw=await request.text();
    if (raw.length>12000) return json({error:"입력이 너무 길어요."},413);
    let data;
    try { data=JSON.parse(raw) } catch { return json({error:"잘못된 요청이에요."},400) }
    if (!data || typeof data !== "object" || Array.isArray(data)) return json({error:"잘못된 요청이에요."},400);
    if (data.action==="create") {
      const name=str(data.name);
      if(!name||name.length>20) return json({error:"이름을 1~20자로 입력해 주세요."},400);
      const tree={id:newId(),name,createdAt:Date.now()};
      await db.prepare("INSERT INTO trees(id,name,created_at) VALUES(?,?,?)").bind(tree.id,tree.name,tree.createdAt).run();
      return json({tree,letters:[],hasWritten:false},201);
    }
    if (data.action==="letter") {
      const treeId=str(data.treeId), sender=str(data.sender), answer=str(data.answer), question=str(data.question), design=Number(data.design), id=str(data.id), key=senderKey(sender);
      if(!validId(treeId)||!validId(id)||!key||sender.length>20||!answer||answer.length>120||!questions.includes(question)||!Number.isInteger(design)||design<0||design>7)
        return json({error:"이름과 편지 내용을 확인해 주세요."},400);
      if(!await db.prepare("SELECT id FROM trees WHERE id=?").bind(treeId).first())
        return json({error:"트리가 존재하지 않아요."},404);
      const retry=await db.prepare("SELECT "+fields+" FROM letters WHERE id=? AND tree_id=? AND visitor_id=?").bind(id,treeId,visitor.id).first();
      if(retry) return json({letter:retry,hasWritten:true});
      const mine=await db.prepare("SELECT id FROM letters WHERE tree_id=? AND visitor_id=?").bind(treeId,visitor.id).first();
      if(mine) return json({error:"이미 이 트리에 편지를 작성했어요.",hasWritten:true},409);
      const legacy=await db.prepare("SELECT sender FROM letters WHERE tree_id=? AND sender_key IS NULL").bind(treeId).all();
      if(legacy.results.some(l=>senderKey(l.sender)===key))
        return json({error:"이미 같은 이름으로 작성된 편지가 있어요.",hasWritten:false},409);
      const inserted=await db.prepare("INSERT INTO letters(id,tree_id,sender,question,answer,design,created_at,visitor_id,sender_key) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING "+fields).bind(id,treeId,sender,question,answer,design,Date.now(),visitor.id,key).first();
      if(inserted) return json({letter:inserted,hasWritten:true},201);
      const written=await db.prepare("SELECT "+fields+" FROM letters WHERE tree_id=? AND visitor_id=?").bind(treeId,visitor.id).first();
      if(written?.id===id) return json({letter:written,hasWritten:true});
      return json({error:written?"이미 이 트리에 편지를 작성했어요.":"이미 같은 이름으로 작성된 편지가 있어요.",hasWritten:!!written},409);
    }
    return json({error:"잘못된 요청이에요."},400);
  } catch(error) {
    console.error(error);
    return json({error:request.method==="GET"?"트리를 불러오지 못했어요. 다시 시도해 주세요.":"저장하지 못했어요. 다시 시도해 주세요."},503);
  }
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname==="/api/tree") return api(request,env);
    if(url.pathname.startsWith("/api/")) return Response.json({error:"Not found"},{status:404});
    const response=await env.ASSETS.fetch(request);
    if(response.headers.get("content-type")?.includes("text/html") && response.ok){
      const headers=new Headers(response.headers);
      headers.set("Cache-Control","no-cache");
      const html=new Response(response.body,{status:response.status,headers});
      return new HTMLRewriter().on('meta[property="og:image"]',{element(el){el.setAttribute("content",new URL("/a/og.jpg",url).href)}}).transform(html);
    }
    return response;
  }
};
