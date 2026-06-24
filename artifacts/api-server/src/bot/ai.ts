import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import { Guild } from "discord.js";
import { logger } from "../lib/logger";

const genAI = new GoogleGenerativeAI(process.env["GEMINI_API_KEY"] ?? "");

// Per-user cooldown: minimum 4 seconds between AI requests
const lastRequestTime = new Map<string, number>();
const COOLDOWN_MS = 4000;

function checkCooldown(userId: string): number {
  const last = lastRequestTime.get(userId) ?? 0;
  const elapsed = Date.now() - last;
  return elapsed < COOLDOWN_MS ? COOLDOWN_MS - elapsed : 0;
}

function markRequest(userId: string) {
  lastRequestTime.set(userId, Date.now());
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const isRateLimit = err?.status === 429 || err?.message?.includes("429") || err?.message?.toLowerCase().includes("quota") || err?.message?.toLowerCase().includes("rate");
      if (isRateLimit && attempt < maxRetries) {
        const wait = (attempt + 1) * 3000; // 3s, 6s, 9s
        logger.warn({ attempt, wait }, "Gemini rate limit, retrying...");
        await sleep(wait);
        continue;
      }
      throw err;
    }
  }
  throw new Error("Max retries exceeded");
}

const safetySettings = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

export interface ConversationMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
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

Cuando el admin te pide hacer algo en el servidor, responde con un JSON action block además de tu texto normal.

FORMATO DE ACCIÓN:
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
- set_server_name: {name}`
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
  // Check cooldown
  const wait = checkCooldown(userId);
  if (wait > 0) {
    const secs = Math.ceil(wait / 1000);
    return `⏳ Espera **${secs} segundo${secs !== 1 ? "s" : ""}** antes de volver a preguntar.`;
  }

  try {
    const history = conversationHistory.get(userId) ?? [];
    const systemPrompt = buildSystemPrompt(isAdmin, serverContext);

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      systemInstruction: systemPrompt,
      safetySettings,
    });

    const chat = model.startChat({ history: history.slice(-MAX_HISTORY) });

    const result = await withRetry(() => chat.sendMessage(userMessage));
    const reply = result.response.text();

    markRequest(userId);

    const updated: ConversationMessage[] = [
      ...history,
      { role: "user", parts: [{ text: userMessage }] },
      { role: "model", parts: [{ text: reply }] },
    ];
    if (updated.length > MAX_HISTORY * 2) updated.splice(0, 2);
    conversationHistory.set(userId, updated);

    return reply;
  } catch (err: any) {
    logger.error({ err }, "Gemini AI error");
    if (err?.message?.includes("API_KEY")) return "❌ GEMINI_API_KEY inválida o no configurada.";
    if (err?.status === 429 || err?.message?.includes("429"))
      return "⏳ La IA está muy ocupada ahora mismo. Espera 30 segundos e intenta de nuevo.";
    return "❌ Error al conectar con la IA. Intenta de nuevo en un momento.";
  }
}

export async function analyzeTicketImage(imageUrl: string): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      safetySettings,
    });

    const imageResponse = await fetch(imageUrl);
    const imageBuffer = await imageResponse.arrayBuffer();
    const base64 = Buffer.from(imageBuffer).toString("base64");
    const mimeType = imageResponse.headers.get("content-type") ?? "image/jpeg";

    const result = await model.generateContent([
      {
        inlineData: {
          data: base64,
          mimeType: mimeType as any,
        },
      },
      {
        text: `Eres un verificador de pruebas para un servidor de Discord que ofrece bypass de Free Fire.
Analiza esta imagen y determina:
1. ¿Es una captura de pantalla de YouTube? (canal, video, comentario, etc.)
2. ¿Qué muestra la imagen? Descríbela brevemente.
3. Veredicto: VÁLIDA o INVÁLIDA como prueba.

Responde en español en máximo 3 líneas cortas. Sé directo.`,
      },
    ]);

    return result.response.text();
  } catch (err: any) {
    logger.error({ err }, "Image analysis error");
    return "❌ No se pudo analizar la imagen. Intenta de nuevo.";
  }
}

export interface ParsedActions {
  actions: Array<{ action: string; params: Record<string, unknown> }>;
}

export function parseAIActions(response: string): ParsedActions | null {
  try {
    const multiMatch = response.match(/```actions\s*([\s\S]*?)```/);
    if (multiMatch?.[1]) {
      const parsed = JSON.parse(multiMatch[1].trim());
      if (Array.isArray(parsed)) return { actions: parsed };
    }
    const singleMatch = response.match(/```action\s*([\s\S]*?)```/);
    if (singleMatch?.[1]) {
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
