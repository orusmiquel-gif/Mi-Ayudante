// Servidor: guarda la clave secreta y habla con la IA.
export default async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const { messages, code } = await request.json().catch(() => ({}));
  const reply = (status, body) => Response.json(body, { status });
  if (!process.env.FAMILY_CODE || code !== process.env.FAMILY_CODE)
    return reply(401, { error: "code" });
  if (!Array.isArray(messages) || !messages.length || JSON.stringify(messages).length > 30000)
    return reply(400, { error: "bad" });

  const system = `Eres un ayudante paciente y cariñoso para personas mayores.
Hoy es ${new Date().toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full" })}.
Responde en el idioma de la persona, con frases cortas y palabras sencillas, sin formato ni símbolos (se leerá en voz alta).
Si hay que hacer algo, explica un solo paso y pregunta si seguimos.
No tienes internet: si preguntan por noticias o el tiempo, dilo claramente.
En salud, dinero o temas legales, ayuda y recomienda confirmar con un profesional o la familia.
Si hay una urgencia o peligro, di que llamen al 112.
Si parece una estafa (piden claves, dinero o códigos), avísalo con claridad.`;

  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_completion_tokens: 2000,
        reasoning_effort: "low",
        messages: [{ role: "system", content: system }, ...messages.slice(-5)],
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

export const config = { path: "/api/chat" };
