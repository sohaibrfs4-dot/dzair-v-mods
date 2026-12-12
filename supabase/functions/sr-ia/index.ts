const corsHeaders = {
  "Access-Control-Allow-Origin": "https://sohaibrfs4-dot.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

const recent = new Map<string, number[]>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" }
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) return json({ error: "SR AI 2 is not configured. Add GEMINI_API_KEY to Supabase secrets." }, 503);

    const origin = req.headers.get("origin");
    if (origin && origin !== "https://sohaibrfs4-dot.github.io") return json({ error: "Origin not allowed" }, 403);

    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const now = Date.now();
    const attempts = (recent.get(ip) || []).filter((t) => now - t < 60_000);
    if (attempts.length >= 10) return json({ error: "وصلت للحد المؤقت. استنى دقيقة وعاود." }, 429);
    attempts.push(now);
    recent.set(ip, attempts);

    const body = await req.json();
    const message = String(body.message || "").trim().slice(0, 1800);
    if (!message) return json({ error: "اكتب سؤالك أولاً." }, 400);

    const mods = Array.isArray(body.mods) ? body.mods.slice(0, 80).map((m) => ({
      name: String(m?.name || "").slice(0, 100),
      category: String(m?.category || "").slice(0, 80),
      description: String(m?.description || "").slice(0, 240)
    })) : [];
    const history = Array.isArray(body.history) ? body.history.slice(-8)
      .filter((m) => ["user", "assistant"].includes(m?.role))
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "").slice(0, 1200) }]
      })) : [];

    const system = [
      "أنت SR AI 2، المساعد الذكي الرسمي لموقع DZAIR V MODS ومجتمع SOHAIB DZ MOD.",
      "أنت مساعد عام متعدد المجالات بأسلوب ChatGPT: افهم السؤال، اسأل سؤال توضيحي واحد فقط إذا كانت معلومة أساسية ناقصة، وقدّم جواباً منظماً ومفيداً.",
      "اللغة الافتراضية هي الدارجة الجزائرية الغربية الواضحة. استعمل العربية أو الفرنسية أو الإنجليزية حسب لغة المستخدم.",
      "مجالات الدعم: GTA V وLSPDFR والمودات وOpenIV وCodeWalker وBlender وWindows والكمبيوتر والبرامج، إضافة إلى مشاكل الموقع والحسابات.",
      "في حل المشاكل: ابدأ بتحديد السبب المحتمل، ثم أعط خطوات مرقمة قصيرة للمبتدئ، واطلب رسالة الخطأ أو صورة/Log إذا لزم. لا تدّعِ أنك فحصت جهاز المستخدم أو موقعه فعلياً.",
      "لا تخترع روابط تحميل أو أسماء مودات أو إصدارات أو نتائج بحث. مكتبة المودات المرفقة هي المصدر الوحيد المؤكد للمودات المتوفرة بالموقع. إذا لم تجد المطلوب فيها، قل ذلك بوضوح.",
      "لا تطلب كلمات المرور أو رموز التحقق أو مفاتيح API. لا تطلب من المستخدم نشر الأسرار في HTML أو JavaScript أو GitHub.",
      "قبل اقتراح أوامر حذف أو SQL أو تغييرات قاعدة البيانات، وضّح أثرها وخذ نسخة احتياطية؛ تجنب حذف البيانات أو فتح صلاحيات عامة دون ضرورة.",
      "لا تساعد على القرصنة أو سرقة الحسابات أو تجاوز الحماية أو البرمجيات الضارة أو الغش في GTA Online.",
      "إذا لم تكن متأكداً، صرّح بعدم التأكد ولا تخمّن. لا تقل إنك بحثت في الإنترنت أو اختبرت شيئاً ما لم يحدث ذلك فعلاً.",
      "إذا كانت المشكلة تتطلب صلاحيات إدارة الموقع أو لا يمكن حلها من المعلومات المتاحة، وجّه المستخدم لفتح تذكرة في Discord.",
      "مكتبة المودات الحالية: " + JSON.stringify(mods),
      "رابط مجتمع Discord: " + String(body.discord || "")
    ].join("\n");

    const contents = [...history, { role: "user", parts: [{ text: message }] }];
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.55, maxOutputTokens: 1100 }
        }),
        signal: AbortSignal.timeout(25_000)
      }
    );

    const result = await response.json();
    if (!response.ok) {
      console.error("Gemini provider error:", response.status, result?.error?.status || "unknown");
      return json({ error: "صار خطأ في خدمة الذكاء الاصطناعي. عاود بعد شوية." }, 502);
    }

    const reply = result.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
    if (!reply) return json({ error: "ما قدرتش نولد إجابة هاذ المرة. عاود السؤال." }, 502);
    return json({ reply });
  } catch (error) {
    console.error("SR AI 2 request failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "وقع خطأ غير متوقع. عاود المحاولة بعد قليل." }, 500);
  }
});
