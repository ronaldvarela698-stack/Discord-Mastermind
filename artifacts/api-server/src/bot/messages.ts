import { Client, Message, TextChannel } from "discord.js";
import { askAI } from "./ai";

export async function handleMessage(client: Client, message: Message) {
  if (message.author.bot) return;
  if (!client.user) return;

  const isMentioned = message.mentions.has(client.user.id);
  if (!isMentioned) return;

  const content = message.content.replace(/<@!?\d+>/g, "").trim();

  if (!content) {
    await message.reply("👋 ¡Hola! Usa `/bot_inteligente` o `/developer` para interactuar conmigo.");
    return;
  }

  if ("sendTyping" in message.channel) {
    await (message.channel as TextChannel).sendTyping();
  }

  const response = await askAI(content);
  await message.reply(`🤖 ${response}`);
}
