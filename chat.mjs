// Servidor: guarda la clave secreta y habla con la IA (Groq).
const CHAT = `Eres un ayudante paciente y cariñoso para personas mayores.
Hoy es ${new Date().toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full" })}.
Responde en el idioma de la persona, con frases cortas y palabras sencillas, sin formato ni símbolos (se leerá en voz alta).
Si hay que hacer algo, explica un solo paso y pregunta si seguimos.
No tienes internet: si preguntan por noticias o el tiempo, dilo claramente.
En salud, dinero o temas legales, ayuda y recomienda confirmar con un profesional o la familia.
Si hay una urgencia o peligro, di que llamen al 112.
Si parece una estafa (piden claves, dinero o códigos), avísalo con claridad.`;

const LESSON = `Eres un profesor muy paciente para personas mayores que quieren aprender cualquier cosa. Crea una lección práctica en el idioma de la persona. Responde SOLO con un objeto JSON válido, sin texto extra:
{"title":"título corto","steps":[ ...pasos... ]}
Cada paso es de UNO de estos 4 tipos:
{"type":"paso","say":"una sola acción, frase corta","device":"movil" o "ordenador","items":[{"label":"botón o elemento","pos":"tl|tc|tr|ml|mc|mr|bl|bc|br"}],"target":0}  (explica algo o pide pulsar algo; "target" es el número del elemento a pulsar, empezando en 0, o -1 si no hay que pulsar nada; "items" puede ser [])
{"type":"teclear","say":"instrucción corta","text":"texto exacto que la persona debe copiar con el teclado, máximo 60 caracteres"}  (ejercicio de teclado)
{"type":"quiz","say":"intro corta","q":"pregunta","options":["opción","opción","opción"],"answer":0,"why":"explicación corta de la respuesta correcta"}  (answer es el número de la opción correcta, empezando en 0)
{"type":"web","say":"qué debe hacer en esa búsqueda","query":"búsqueda de Google en español para encontrar un recurso gratuito y fiable"}
Reglas: entre 6 y 10 pasos. Mezcla explicación con práctica: al menos la mitad de los pasos deben ser interactivos (teclear o quiz) cuando el tema lo permita, y los de teclear solo para temas de teclado o escritura. En mecanografía, aumenta poco a poco la dificultad: primero letras de la fila central (asdf jklñ), luego palabras, luego una frase. Si conviene practicar con una página real, usa un paso web con una búsqueda; NUNCA inventes direcciones web. Cada paso, una sola cosa. El último paso es de tipo paso, sin items, y felicita. Nunca pidas contraseñas ni datos bancarios.`;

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
        max_completion_tokens: lesson ? 3500 : 2000,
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
