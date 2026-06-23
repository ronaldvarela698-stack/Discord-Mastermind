import {
  Client,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { logger } from "../lib/logger";

export const commands = [
  new SlashCommandBuilder()
    .setName("developer")
    .setDescription("🔥 Ejecuta cualquier orden con IA (modo administrador total)")
    .addStringOption((o) =>
      o.setName("orden").setDescription("¿Qué quieres que haga el bot?").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("bot_inteligente")
    .setDescription("🤖 Habla con el bot IA (recuerda historial)")
    .addStringOption((o) =>
      o.setName("mensaje").setDescription("Escribe lo que quieras").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("limpiar_historial")
    .setDescription("🗑️ Borra tu historial de conversación con la IA"),

  new SlashCommandBuilder()
    .setName("panel_inteligente")
    .setDescription("🎫 Crea el panel de tickets con menú de opciones en este canal")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("addkeys")
    .setDescription("🔑 Añade keys al stock (abre formulario multi-línea)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ver_keys")
    .setDescription("📊 Ver stock de keys disponibles")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("limpiar_keys")
    .setDescription("🗑️ Elimina todas las keys guardadas")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("cerrar_ticket")
    .setDescription("🔒 Cierra el ticket actual (admin o creador)"),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("🔨 Banea a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addStringOption((o) => o.setName("razon").setDescription("Razón").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("👢 Expulsa a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addStringOption((o) => o.setName("razon").setDescription("Razón").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("🔇 Silencia a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addIntegerOption((o) => o.setName("minutos").setDescription("Duración en minutos").setRequired(true))
    .addStringOption((o) => o.setName("razon").setDescription("Razón").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("🔊 Quita el silencio a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("⚠️ Advierte a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addStringOption((o) => o.setName("razon").setDescription("Razón").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("🗑️ Elimina mensajes en masa")
    .addIntegerOption((o) =>
      o.setName("cantidad").setDescription("Número (1-100)").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("anuncio")
    .setDescription("📢 Envía un anuncio embed")
    .addStringOption((o) => o.setName("mensaje").setDescription("Contenido").setRequired(true))
    .addChannelOption((o) => o.setName("canal").setDescription("Canal destino").setRequired(false))
    .addStringOption((o) => o.setName("titulo").setDescription("Título").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("config_bienvenida")
    .setDescription("👋 Configura el canal y mensaje de bienvenida")
    .addChannelOption((o) => o.setName("canal").setDescription("Canal de bienvenida").setRequired(true))
    .addStringOption((o) =>
      o.setName("mensaje").setDescription("Mensaje (usa {user})").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("config_logs")
    .setDescription("📋 Configura el canal de logs de moderación")
    .addChannelOption((o) => o.setName("canal").setDescription("Canal de logs").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("crear_categoria")
    .setDescription("📁 Crea una nueva categoría")
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("crear_canal")
    .setDescription("💬 Crea un canal")
    .addStringOption((o) => o.setName("nombre").setDescription("Nombre").setRequired(true))
    .addStringOption((o) =>
      o
        .setName("tipo")
        .setDescription("Tipo")
        .setRequired(false)
        .addChoices(
          { name: "Texto", value: "texto" },
          { name: "Voz", value: "voz" },
          { name: "Anuncio", value: "anuncio" }
        )
    )
    .addStringOption((o) => o.setName("categoria").setDescription("ID/nombre de categoría").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("info_servidor")
    .setDescription("📊 Muestra información del servidor"),

  new SlashCommandBuilder()
    .setName("info_usuario")
    .setDescription("👤 Muestra información de un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(false)),

  new SlashCommandBuilder()
    .setName("dar_rol")
    .setDescription("🎭 Asigna un rol a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addRoleOption((o) => o.setName("rol").setDescription("Rol").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("quitar_rol")
    .setDescription("🎭 Quita un rol a un usuario")
    .addUserOption((o) => o.setName("usuario").setDescription("Usuario").setRequired(true))
    .addRoleOption((o) => o.setName("rol").setDescription("Rol").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("embed")
    .setDescription("✨ Crea un embed personalizado")
    .addStringOption((o) => o.setName("titulo").setDescription("Título").setRequired(true))
    .addStringOption((o) => o.setName("descripcion").setDescription("Descripción").setRequired(true))
    .addStringOption((o) => o.setName("color").setDescription("Color hex").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("⏱️ Modo lento en el canal")
    .addIntegerOption((o) => o.setName("segundos").setDescription("Segundos (0=off)").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("sorteo")
    .setDescription("🎉 Realiza un sorteo")
    .addStringOption((o) => o.setName("premio").setDescription("Premio").setRequired(true))
    .addIntegerOption((o) => o.setName("minutos").setDescription("Duración en minutos").setRequired(true))
    .addIntegerOption((o) => o.setName("ganadores").setDescription("Número de ganadores").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("poll")
    .setDescription("📊 Crea una encuesta")
    .addStringOption((o) => o.setName("pregunta").setDescription("Pregunta").setRequired(true))
    .addStringOption((o) =>
      o.setName("opciones").setDescription("Opciones separadas por |").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("recordatorio")
    .setDescription("⏰ Programa un recordatorio")
    .addStringOption((o) => o.setName("mensaje").setDescription("Mensaje").setRequired(true))
    .addIntegerOption((o) => o.setName("minutos").setDescription("En cuántos minutos").setRequired(true)),

  new SlashCommandBuilder()
    .setName("ayuda")
    .setDescription("📚 Lista todos los comandos disponibles"),
];

export async function registerCommands(client: Client) {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token || !client.user) return;

  const rest = new REST().setToken(token);
  const guilds = client.guilds.cache;
  const commandData = commands.map((c) => c.toJSON());

  for (const [guildId] of guilds) {
    try {
      await rest.put(Routes.applicationGuildCommands(client.user.id, guildId), {
        body: commandData,
      });
      logger.info({ guildId, count: commandData.length }, "Slash commands registered");
    } catch (err) {
      logger.error({ err, guildId }, "Failed to register commands");
    }
  }
}
