import { Client, Message, TextChannel, EmbedBuilder } from "discord.js";
import { askAI, analyzeTicketImage, buildServerContext } from "./ai";

export async function handleMessage(client: Client, message: Message) {
  if (message.author.bot) return;
  if (!client.user) return;

  const channel = message.channel;
  const isTicketThread = channel.isThread() && channel.name.toLowerCase().match(/^[🛒❗➕💎].+/);

  // ── Image analysis in bypass tickets ──────────────────────────────────────
  if (isTicketThread && message.attachments.size > 0) {
    const attachment = message.attachments.first();
    const isImage = attachment?.contentType?.startsWith("image/");
    if (isImage && attachment?.url) {
      const processingMsg = await message.reply("🔄 **Procesando imagen con IA...** espera un momento.");
      try {
        const analysis = await analyzeTicketImage(attachment.url);
        const isValid = analysis.toLowerCase().includes("válida") || analysis.toLowerCase().includes("valida");
        const embed = new EmbedBuilder()
          .setTitle(isValid ? "✅ Imagen Verificada" : "⚠️ Imagen Analizada")
          .setDescription(analysis)
          .setColor(isValid ? 0x57f287 : 0xfee75c)
          .setImage(attachment.url)
          .setTimestamp()
          .setFooter({ text: "Análisis automático con IA • Un admin revisará tu ticket" });
        await processingMsg.edit({ content: "", embeds: [embed] });
      } catch {
        await processingMsg.edit("❌ No se pudo analizar la imagen. Intenta enviarla de nuevo.");
      }
      return;
    }
  }

  // ── Bot mention handler ────────────────────────────────────────────────────
  const isMentioned = message.mentions.has(client.user.id);
  if (!isMentioned) return;

  const content = message.content.replace(/<@!?\d+>/g, "").trim();

  if (!content) {
    await message.reply(
      "👋 ¡Hola! Usa `/bot_inteligente` para chatear conmigo o `/panel_inteligente` para crear el panel de tickets."
    );
    return;
  }

  if ("sendTyping" in channel) {
    await (channel as TextChannel).sendTyping();
  }

  const guild = message.guild;
  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const isAdmin = message.member?.permissions.has("Administrator") ?? false;
  const response = await askAI(message.author.id, content, isAdmin, serverCtx);
  const clean = response
    .replace(/```actions[\s\S]*?```/g, "")
    .replace(/```action[\s\S]*?```/g, "")
    .trim();

  if (clean.length > 2000) {
    const chunks = clean.match(/.{1,1900}/gs) ?? [clean];
    await message.reply(`🤖 ${chunks[0]}`);
    for (const chunk of chunks.slice(1)) {
      if ("send" in channel) await (channel as TextChannel).send(chunk);
    }
  } else {
    await message.reply(`🤖 ${clean}`);
  }
}
