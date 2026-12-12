const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const recent=new Map<string,number[]>();
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:corsHeaders});
 try{
  const key=Deno.env.get("GEMINI_API_KEY");
  if(!key)return Response.json({error:"SR IA is not configured"},{status:503,headers:corsHeaders});
  const ip=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown",now=Date.now();
  const attempts=(recent.get(ip)||[]).filter(t=>now-t<60000);
  if(attempts.length>=8)return Response.json({error:"Rate limit reached"},{status:429,headers:corsHeaders});
  attempts.push(now);recent.set(ip,attempts);
  const body=await req.json(),message=String(body.message||"").slice(0,700);
  if(!message.trim())return Response.json({error:"Message required"},{status:400,headers:corsHeaders});
  const mods=Array.isArray(body.mods)?body.mods.slice(0,80):[];
  const history=Array.isArray(body.history)?body.history.slice(-6):[];
  const system=[
   "أنت SR IA، المساعد الرسمي لموقع DZAIR V MODS، مجتمع جزائري لمودات GTA V وLSPDFR.",
   "جاوب بالدارجة الجزائرية الغربية وبأسلوب واضح ومختصر. اشرح خطوات آمنة للمبتدئين.",
   "اعتمد على معلومات المودات المرفقة فقط؛ لا تخترع أسماء مودات أو روابط تحميل.",
   "إذا لم تعرف الجواب، قل للمستخدم يفتح تذكرة في Discord.",
   "لا تساعد في قرصنة الألعاب أو الغش في GTA Online أو البرمجيات الضارة.",
   "مكتبة المودات الحالية: "+JSON.stringify(mods),"رابط مجتمع Discord: "+String(body.discord||"")
  ].join("\n");
  const contents=[
   ...history.filter((m:any)=>["user","assistant"].includes(m.role)).map((m:any)=>({role:m.role==="assistant"?"model":"user",parts:[{text:String(m.content||"").slice(0,700)}]})),
   {role:"user",parts:[{text:message}]}
  ];
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key="+encodeURIComponent(key),{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{temperature:0.5,maxOutputTokens:650}})
  });
  const result=await response.json();
  if(!response.ok)return Response.json({error:"AI provider error"},{status:502,headers:corsHeaders});
  const reply=result.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||"").join("")||"ما قدرتش نولد إجابة هاذ المرة.";
  return Response.json({reply},{headers:corsHeaders});
 }catch{return Response.json({error:"Unexpected server error"},{status:500,headers:corsHeaders});}
});
