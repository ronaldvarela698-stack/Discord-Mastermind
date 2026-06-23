import { Client, Message, TextChannel } from "discord.js";
import { askAI, buildServerContext } from "./ai";

export async function handleMessage(client: Client, message: Message) {
  if (message.author.bot) return;
  if (!client.user) return;

  const isMentioned = message.mentions.has(client.user.id);
  if (!isMentioned) return;

  const content = message.content.replace(/<@!?\d+>/g, "").trim();

  if (!content) {
    await message.reply(
      "👋 ¡Hola! Puedes usar `/bot_inteligente` para chatear conmigo, o `/developer` si eres admin y quieres que haga algo en el servidor. También puedes mencionarme con tu pregunta."
    );
    return;
  }

  if ("sendTyping" in message.channel) {
    await (message.channel as TextChannel).sendTyping();
  }

  const guild = message.guild;
  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const isAdmin = message.member?.permissions.has("Administrator") ?? false;

  const response = await askAI(message.author.id, content, isAdmin, serverCtx);
  const clean = response.replace(/```actions[\s\S]*?```/g, "").replace(/```action[\s\S]*?```/g, "").trim();

  if (clean.length > 2000) {
    const chunks = clean.match(/.{1,1900}/gs) ?? [clean];
    await message.reply(`🤖 ${chunks[0]}`);
    for (const chunk of chunks.slice(1)) {
      if ("send" in message.channel) await (message.channel as TextChannel).send(chunk);
    }
  } else {
    await message.reply(`🤖 ${clean}`);
  }
}
