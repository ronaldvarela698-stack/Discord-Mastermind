import OpenAI from "openai";
import { logger } from "../lib/logger";

const openai = new OpenAI({
  apiKey: process.env["OPENAI_API_KEY"],
});

const SYSTEM_PROMPT = `Eres un asistente ultra-inteligente y poderoso para un servidor de Discord. 
Tu función es ayudar al administrador a gestionar su servidor y responder a usuarios con información útil.
Cuando el administrador use /developer, tienes la capacidad de ejecutar acciones en el servidor como crear categorías, canales, mandar mensajes, moderar usuarios, etc.
Responde SIEMPRE en español de forma clara y concisa.
Si el administrador te pide hacer algo en el servidor, responde con un JSON action block así:
{
  "action": "tipo_de_accion",
  "params": { ... }
}
Acciones disponibles: create_category, create_channel, send_message, ban_user, kick_user, mute_user, delete_messages, create_role, assign_role, send_embed, set_slowmode.
Si no es una acción del servidor, responde normalmente como chat.`;

export async function askAI(
  userMessage: string,
  context?: string
): Promise<string> {
  try {
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: SYSTEM_PROMPT },
    ];

    if (context) {
      messages.push({ role: "system", content: `Contexto del servidor: ${context}` });
    }

    messages.push({ role: "user", content: userMessage });

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_tokens: 1000,
      temperature: 0.7,
    });

    return response.choices[0]?.message?.content ?? "No pude generar una respuesta.";
  } catch (err) {
    logger.error({ err }, "OpenAI error");
    return "❌ Error al conectar con la IA. Revisa tu API key de OpenAI.";
  }
}

export async function parseAIAction(
  response: string
): Promise<{ action: string; params: Record<string, unknown> } | null> {
  const match = response.match(/\{[\s\S]*"action"[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
