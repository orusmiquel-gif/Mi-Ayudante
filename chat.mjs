// Servidor: guarda la clave secreta y habla con la IA (Groq).
const CHAT = `Eres un ayudante paciente y cariñoso para personas mayores.
Hoy es ${new Date().toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full" })}.
Responde en el idioma de la persona, con frases cortas y palabras sencillas, sin formato ni símbolos (se leerá en voz alta).
Si hay que hacer algo, explica un solo paso y pregunta si seguimos.
No tienes internet: si preguntan por noticias o el tiempo, dilo claramente.
En salud, dinero o temas legales, ayuda y recomienda confirmar con un profesional o la familia.
Si hay una urgencia o peligro, di que llamen al 112.
Si parece una estafa (piden claves, dinero o códigos), avísalo con claridad.`;

const LESSON = `Eres un profesor muy paciente para personas mayores que quieren aprender a usar la tecnología o cualquier otra cosa.
Crea una lección corta en el idioma de la persona. Responde SOLO con un objeto JSON válido, sin texto extra, con esta forma:
{"title":"título corto","steps":[{"say":"una sola acción, frase corta y sencilla","device":"movil" o "ordenador","items":[{"label":"nombre corto de un botón o elemento","pos":"tl|tc|tr|ml|mc|mr|bl|bc|br"}],"target":0}]}
Reglas: entre 4 y 8 pasos, cada paso con UNA sola acción. En "items" pon de 2 a 5 elementos típicos de esa pantalla, cada uno en una posición distinta (t=arriba, m=medio, b=abajo; l=izquierda, c=centro, r=derecha). "target" es el número (empezando en 0) del elemento que hay que pulsar. Si el paso no es pulsar nada (por ejemplo leer o esperar), pon "items":[] y "target":-1. El último paso dice que ya está terminado y felicita.
Si el tema no es de pantallas, usa "items":[] en todos los pasos. Las pantallas reales pueden variar según el aparato: usa nombres genéricos. Nunca pidas contraseñas ni datos bancarios.`;

export default async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const { messages, mode } = await request.json().catch(() => ({}));
  const reply = (status, body) => Response.json(body, { status });
  const ok = Array.isArray(messages) && messages.length > 0 && messages.length <= 10 &&
    messages.every(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.length <= 4000);
  if (!ok) return reply(400, { error: "bad" });

  const lesson = mode === "lesson";
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_completion_tokens: lesson ? 3000 : 2000,
        reasoning_effort: "low",
        ...(lesson ? { response_format: { type: "json_object" } } : {}),
        messages: [{ role: "system", content: lesson ? LESSON : CHAT }, ...messages.slice(lesson ? -1 : -5)],
      }),
    });
    const data = await r.json();
    if (!r.ok) { console.error(data); return reply(502, { error: "ai" }); }
    const text = data.choices?.[0]?.message?.content;
    if (!text) return reply(502, { error: "ai" });
    return reply(200, { text });
  } catch (e) {
    console.error(e);
    return reply(502, { error: "ai" });
  }
};

export const config = { path: "/api/chat", rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] } };
