import { Client, GatewayIntentBits, Partials, Collection, EmbedBuilder } from "discord.js";
import { logger } from "../lib/logger";
import { registerCommands } from "./register";
import { handleInteraction } from "./interactions";
import { handleMessage } from "./messages";
import { getConfig } from "./config";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildMessageTyping,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User, Partials.Reaction],
});

(client as any).keyStorage = new Collection<string, string[]>();

client.once("clientReady", async (readyClient) => {
  logger.info({ tag: readyClient.user.tag, guilds: readyClient.guilds.cache.size }, "Bot connected to Discord");

  // Print invite link so admin can add the bot easily
  const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${readyClient.user.id}&permissions=8&scope=bot%20applications.commands`;
  logger.info({ inviteUrl }, "=== BOT INVITE LINK ===");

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

client.on("guildMemberAdd", async (member) => {
  try {
    const cfg = getConfig(member.guild.id);
    if (!cfg.welcomeChannelId) return;
    const channel = member.guild.channels.cache.get(cfg.welcomeChannelId);
    if (!channel?.isTextBased()) return;
    const msg = (cfg.welcomeMessage ?? "👋 ¡Bienvenido/a {user} al servidor!").replace("{user}", `<@${member.user.id}>`);
    const embed = new EmbedBuilder()
      .setTitle(`👋 ¡Bienvenido/a, ${member.user.username}!`)
      .setDescription(msg)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "📅 Cuenta creada", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: "👥 Miembro #", value: `${member.guild.memberCount}`, inline: true }
      )
      .setColor(0x57f287).setTimestamp();
    await channel.send({ embeds: [embed] });
  } catch (err) {
    logger.error({ err }, "Error sending welcome message");
  }
});

client.on("guildCreate", async (guild) => {
  logger.info({ guildId: guild.id, name: guild.name }, "Bot added to new guild");
  await registerCommands(client);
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
