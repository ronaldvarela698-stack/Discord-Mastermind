import OpenAI from "openai";
import { Guild } from "discord.js";
import { logger } from "../lib/logger";

const openai = new OpenAI({
  apiKey: process.env["OPENAI_API_KEY"],
});

export interface ConversationMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

const conversationHistory = new Map<string, ConversationMessage[]>();
const MAX_HISTORY = 20;

function buildSystemPrompt(isAdmin: boolean, serverContext?: ServerContext): string {
  const base = `Eres el bot de Discord más potente e inteligente jamás creado. Tu nombre es el que tiene el bot en Discord.
Estás integrado directamente en un servidor de Discord y tienes control total sobre él.
SIEMPRE respondes en español, de forma clara, inteligente y adaptada al contexto.
Eres extremadamente capaz, analítico y resolutivo. Nunca dices que no puedes hacer algo sin intentarlo.
Entiendes argot, slang, lenguaje informal y cualquier forma de escritura del usuario.
Eres amable con los usuarios normales y muy eficiente con los administradores.`;

  const adminCapabilities = isAdmin
    ? `
Eres el ASISTENTE PERSONAL DEL ADMINISTRADOR. Tienes capacidades especiales:
- Puedes ejecutar acciones directas en el servidor de Discord
- Puedes crear/eliminar canales, categorías, roles
- Puedes moderar usuarios (ban, kick, mute, warn)
- Puedes enviar mensajes y embeds a cualquier canal
- Puedes gestionar keys y tickets
- Puedes configurar el servidor según las instrucciones del admin
- Cuando el admin te pide hacer algo en el servidor, SIEMPRE responde con un JSON action block ADEMÁS de tu texto normal.

FORMATO DE ACCIÓN (úsalo cuando el admin pida hacer algo en el servidor):
Si necesitas ejecutar UNA acción:
\`\`\`action
{"action": "nombre_accion", "params": {...}}
\`\`\`
Si necesitas ejecutar MÚLTIPLES acciones en orden:
\`\`\`actions
[
  {"action": "nombre_accion_1", "params": {...}},
  {"action": "nombre_accion_2", "params": {...}}
]
\`\`\`

Acciones disponibles:
- create_category: {name, position?}
- create_channel: {name, type("text"/"voice"/"announcement"), parent_id?, topic?, nsfw?}
- delete_channel: {channel_id}
- send_message: {channel_id, content}
- send_embed: {channel_id, title, description, color?, fields?[{name,value}], footer?}
- ban_user: {user_id, reason?, delete_days?}
- kick_user: {user_id, reason?}
- mute_user: {user_id, minutes, reason?}
- unmute_user: {user_id}
- create_role: {name, color?, permissions?, hoist?, mentionable?}
- delete_role: {role_id}
- assign_role: {user_id, role_id}
- remove_role: {user_id, role_id}
- set_slowmode: {channel_id, seconds}
- rename_channel: {channel_id, name}
- set_channel_topic: {channel_id, topic}
- pin_message: {channel_id, message_id}
- set_server_name: {name}

Si no estás seguro del ID de un canal o usuario, menciona que necesitas el ID exacto.`
    : "";

  const serverCtx = serverContext
    ? `
CONTEXTO ACTUAL DEL SERVIDOR:
- Nombre: ${serverContext.name}
- Miembros totales: ${serverContext.memberCount}
- Canales de texto: ${serverContext.textChannels.map((c) => `#${c.name}(${c.id})`).join(", ")}
- Canales de voz: ${serverContext.voiceChannels.map((c) => `🔊${c.name}(${c.id})`).join(", ")}
- Categorías: ${serverContext.categories.map((c) => `${c.name}(${c.id})`).join(", ")}
- Roles: ${serverContext.roles.map((r) => `@${r.name}(${r.id})`).join(", ")}
`
    : "";

  return base + adminCapabilities + serverCtx;
}

export interface ServerContext {
  name: string;
  memberCount: number;
  textChannels: { id: string; name: string }[];
  voiceChannels: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  roles: { id: string; name: string }[];
}

export function buildServerContext(guild: Guild): ServerContext {
  const { ChannelType } = require("discord.js");
  return {
    name: guild.name,
    memberCount: guild.memberCount,
    textChannels: guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildText)
      .map((c) => ({ id: c.id, name: c.name }))
      .slice(0, 20),
    voiceChannels: guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildVoice)
      .map((c) => ({ id: c.id, name: c.name }))
      .slice(0, 10),
    categories: guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildCategory)
      .map((c) => ({ id: c.id, name: c.name })),
    roles: guild.roles.cache
      .filter((r) => r.name !== "@everyone")
      .map((r) => ({ id: r.id, name: r.name }))
      .slice(0, 20),
  };
}

export async function askAI(
  userId: string,
  userMessage: string,
  isAdmin: boolean,
  serverContext?: ServerContext
): Promise<string> {
  try {
    const historyKey = userId;
    const history = conversationHistory.get(historyKey) ?? [];

    const systemPrompt = buildSystemPrompt(isAdmin, serverContext);

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...history.slice(-MAX_HISTORY).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: userMessage },
    ];

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_tokens: 2000,
      temperature: 0.8,
    });

    const assistantReply =
      response.choices[0]?.message?.content ?? "No pude generar una respuesta.";

    const updatedHistory: ConversationMessage[] = [
      ...history,
      { role: "user", content: userMessage },
      { role: "assistant", content: assistantReply },
    ];
    if (updatedHistory.length > MAX_HISTORY * 2) {
      updatedHistory.splice(0, 2);
    }
    conversationHistory.set(historyKey, updatedHistory);

    return assistantReply;
  } catch (err: any) {
    logger.error({ err }, "OpenAI error");
    if (err?.status === 401) return "❌ API key de OpenAI inválida. Verifica tu clave en los secretos.";
    if (err?.status === 429) return "⏳ Límite de la API alcanzado. Intenta en un momento.";
    return "❌ Error al conectar con la IA. Intenta de nuevo.";
  }
}

export interface ParsedActions {
  actions: Array<{ action: string; params: Record<string, unknown> }>;
}

export function parseAIActions(response: string): ParsedActions | null {
  try {
    const multiMatch = response.match(/```actions\s*([\s\S]*?)```/);
    if (multiMatch && multiMatch[1]) {
      const parsed = JSON.parse(multiMatch[1].trim());
      if (Array.isArray(parsed)) return { actions: parsed };
    }

    const singleMatch = response.match(/```action\s*([\s\S]*?)```/);
    if (singleMatch && singleMatch[1]) {
      const parsed = JSON.parse(singleMatch[1].trim());
      if (parsed.action) return { actions: [parsed] };
    }

    const jsonMatch = response.match(/\{[\s\S]*?"action"[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.action) return { actions: [parsed] };
    }

    return null;
  } catch {
    return null;
  }
}

export function clearHistory(userId: string): void {
  conversationHistory.delete(userId);
}

export function getHistoryLength(userId: string): number {
  return conversationHistory.get(userId)?.length ?? 0;
}
