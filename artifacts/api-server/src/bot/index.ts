import { Client, GatewayIntentBits, Partials, Collection } from "discord.js";
import { logger } from "../lib/logger";
import { registerCommands } from "./register";
import { handleInteraction } from "./interactions";
import { handleMessage } from "./messages";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User],
});

(client as any).keyStorage = new Collection<string, string[]>();

client.once("ready", async () => {
  logger.info({ tag: client.user?.tag }, "Bot connected to Discord");
  await registerCommands(client);
});

client.on("interactionCreate", async (interaction) => {
  try {
    await handleInteraction(client, interaction);
  } catch (err) {
    logger.error({ err }, "Error handling interaction");
  }
});

client.on("messageCreate", async (message) => {
  try {
    await handleMessage(client, message);
  } catch (err) {
    logger.error({ err }, "Error handling message");
  }
});

client.on("error", (err) => {
  logger.error({ err }, "Discord client error");
});

export function startBot() {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token) {
    logger.error("DISCORD_BOT_TOKEN is not set — bot will not start");
    return;
  }
  client.login(token).catch((err) => {
    logger.error({ err }, "Failed to login to Discord");
  });
}

export { client };
