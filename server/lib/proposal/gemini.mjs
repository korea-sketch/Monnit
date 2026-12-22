/** Gemini 로 JSON 한 덩어리 받기 — 제안서 문안·재생성 검토·영업 인사이트 공용 (2026-11-23)
 *
 *  사이트의 AI 는 모두 Google Gemini(GEMINI_API_KEY) 로만 동작한다. Claude(Anthropic) 호출은 없다.
 *    · 모델이 접혔으면(404) 다음 후보로 넘어간다 — CFG.aiModel → CFG.geminiModel → CFG.geminiFallbacks
 *    · meter: true 면 성공한 호출의 토큰을 월 사용량(ai/usage-YYYY-MM.json)에 기록한다
 *  돌려주는 값: { raw, model, usage } | { error: { status, message } } */
import { CFG } from './config.mjs';
import { addUsage } from './aiusage.mjs';

export async function geminiJSON({ system, user, maxTokens = 2000, temperature = 0.3, signal, meter = false }) {
  if (!CFG.geminiKey) return { error: { status: 0, message: 'no-key' } };
  const order = [CFG.aiModel, CFG.geminiModel, ...CFG.geminiFallbacks].filter((m, i, a) => m && a.indexOf(m) === i);
  let last = null;
  for (const model of order) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST', signal,
      headers: { 'x-goog-api-key': CFG.geminiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: 'application/json' } })
    });
    if (!r.ok) {
      const msg = (await r.text().catch(() => '')).slice(0, 300);
      last = { error: { status: r.status, message: msg } };
      if (r.status === 404 || (r.status === 400 && /not found|no longer available|unsupported model/i.test(msg))) continue;
      return last;
    }
    const j = await r.json();
    const raw = ((((j.candidates || [])[0] || {}).content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    const u = j.usageMetadata || {};
    const usage = { input_tokens: Number(u.promptTokenCount || 0), output_tokens: Number(u.candidatesTokenCount || 0) };
    if (meter) addUsage(model, usage).catch(() => {});
    return { raw, model, usage };
  }
  return last || { error: { status: 0, message: 'no-gemini-model' } };
}
