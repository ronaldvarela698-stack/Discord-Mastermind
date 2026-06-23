import { Client, GatewayIntentBits, Partials, Collection, EmbedBuilder, ChannelType } from "discord.js";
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

  // Auto-setup: send guide to owner and first available channel
  try {
    const setupEmbed = new EmbedBuilder()
      .setTitle("🤖 ¡Gracias por invitar al Bot!")
      .setDescription(
        "Hola! Soy tu bot de Discord con **IA integrada (Google Gemini)**.\n" +
        "Aquí está la guía rápida para configurarme:"
      )
      .addFields(
        {
          name: "🎫 Paso 1 — Crear el Panel de Tickets",
          value: "Ve al canal donde quieras el panel y escribe:\n`/panel_inteligente`\nAparecerá un menú con: Comprar, Consultas, Bypass y Booster.",
        },
        {
          name: "🔑 Paso 2 — Añadir Keys",
          value: "Escribe `/addkeys` → se abre un formulario.\nPega tus keys, una por línea:\n```7AHUY-3J32C\nIUI4H-R08QU\nCNAM2-OQVDT```",
        },
        {
          name: "📋 Paso 3 — Configurar Logs",
          value: "En tu canal privado de admins:\n`/config_logs #canal-logs`\nRecibirás notificación cada vez que se entregue una key.",
        },
        {
          name: "👋 Paso 4 — Bienvenidas (opcional)",
          value: "`/config_bienvenida #canal-bienvenida`\nEl bot saludará a cada nuevo miembro.",
        },
        {
          name: "🤖 IA Disponible",
          value: "`/developer` — Control total con IA (solo admins)\n`/bot_inteligente` — Chatear con el bot\n`/ayuda` — Ver todos los 29 comandos",
        }
      )
      .setColor(0x5865f2)
      .setTimestamp()
      .setFooter({ text: "Inteligente Bot • Powered by Google Gemini" });

    // Try to DM the owner first
    try {
      const owner = await guild.fetchOwner();
      await owner.send({ embeds: [setupEmbed] });
      logger.info({ guildId: guild.id }, "Setup guide sent to owner via DM");
    } catch {
      // Owner has DMs disabled — send to first available text channel
      const channel = guild.channels.cache
        .filter((c) => c.type === ChannelType.GuildText && c.permissionsFor(guild.members.me!)?.has("SendMessages"))
        .first();
      if (channel?.isTextBased()) {
        await channel.send({ embeds: [setupEmbed] });
        logger.info({ guildId: guild.id, channelId: channel.id }, "Setup guide sent to channel");
      }
    }
  } catch (err) {
    logger.error({ err }, "Error sending setup guide");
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
