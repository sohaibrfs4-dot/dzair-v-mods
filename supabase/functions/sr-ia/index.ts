import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:corsHeaders});
 try{
  const apiKey=Deno.env.get("OPENAI_API_KEY");
  if(!apiKey)return Response.json({error:"SR IA is not configured"},{status:503,headers:corsHeaders});
  const body=await req.json(),message=String(body.message||"").slice(0,700);
  if(!message.trim())return Response.json({error:"Message required"},{status:400,headers:corsHeaders});
  const mods=Array.isArray(body.mods)?body.mods.slice(0,80):[],history=Array.isArray(body.history)?body.history.slice(-6):[];
  const system=[
   "أنت SR IA، المساعد الرسمي لموقع DZAIR V MODS، مجتمع جزائري لمودات GTA V وLSPDFR.",
   "جاوب بالدارجة الجزائرية الغربية وبأسلوب واضح ومختصر. اشرح خطوات آمنة للمبتدئين.",
   "اعتمد على معلومات المودات المرفقة فقط؛ لا تخترع أسماء مودات أو روابط تحميل.",
   "إذا لم تعرف الجواب، قل للمستخدم يفتح تذكرة في Discord.",
   "لا تساعد في قرصنة الألعاب أو الغش في GTA Online أو تجاوز الحماية أو البرمجيات الضارة.",
   "مكتبة المودات الحالية: "+JSON.stringify(mods),"رابط مجتمع Discord: "+String(body.discord||"")
  ].join("\n");
  const messages=[{role:"system",content:system},...history.filter((m:any)=>["user","assistant"].includes(m.role)).map((m:any)=>({role:m.role,content:String(m.content||"").slice(0,700)})),{role:"user",content:message}];
  const upstream=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini",messages,temperature:0.5,max_tokens:650})});
  const result=await upstream.json();if(!upstream.ok)return Response.json({error:"AI provider error"},{status:502,headers:corsHeaders});
  return Response.json({reply:result.choices?.[0]?.message?.content||"ما قدرتش نولد إجابة هاذ المرة."},{headers:corsHeaders});
 }catch{return Response.json({error:"Unexpected server error"},{status:500,headers:corsHeaders});}
});
