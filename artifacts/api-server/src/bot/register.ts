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
    .addStringOption((opt) =>
      opt
        .setName("orden")
        .setDescription("¿Qué quieres que haga el bot? Puedes pedirle cualquier cosa")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("bot_inteligente")
    .setDescription("🤖 Habla con el bot IA — recuerda el historial de la conversación")
    .addStringOption((opt) =>
      opt
        .setName("mensaje")
        .setDescription("Escribe lo que quieras")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("limpiar_historial")
    .setDescription("🗑️ Borra tu historial de conversación con la IA"),

  new SlashCommandBuilder()
    .setName("crear_categoria")
    .setDescription("📁 Crea una nueva categoría en el servidor")
    .addStringOption((opt) =>
      opt.setName("nombre").setDescription("Nombre de la categoría").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("crear_canal")
    .setDescription("💬 Crea un canal de texto, voz o anuncio")
    .addStringOption((opt) =>
      opt.setName("nombre").setDescription("Nombre del canal").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("tipo")
        .setDescription("Tipo de canal")
        .setRequired(false)
        .addChoices(
          { name: "Texto", value: "texto" },
          { name: "Voz", value: "voz" },
          { name: "Anuncio", value: "anuncio" }
        )
    )
    .addStringOption((opt) =>
      opt
        .setName("categoria")
        .setDescription("ID o nombre de la categoría")
        .setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("tema").setDescription("Tema/descripción del canal").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("enviar_keys")
    .setDescription("🔑 Guarda keys para distribuir en tickets (1 por ticket)")
    .addStringOption((opt) =>
      opt
        .setName("keys")
        .setDescription("Keys separadas por coma o salto de línea")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ver_keys")
    .setDescription("📊 Ver cuántas keys quedan disponibles")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("limpiar_keys")
    .setDescription("🗑️ Elimina todas las keys guardadas")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("🎫 Abre un ticket de soporte / prueba de bypass"),

  new SlashCommandBuilder()
    .setName("cerrar_ticket")
    .setDescription("🔒 Cierra el ticket actual")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("🔨 Banea a un usuario del servidor")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a banear").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón del ban").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("👢 Expulsa a un usuario del servidor")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a expulsar").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("🔇 Silencia a un usuario temporalmente")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a mutear").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt.setName("minutos").setDescription("Duración en minutos").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("🔊 Quita el silencio a un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a desmutear").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("⚠️ Advierte a un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a advertir").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón de la advertencia").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("🗑️ Elimina mensajes en masa del canal")
    .addIntegerOption((opt) =>
      opt
        .setName("cantidad")
        .setDescription("Número de mensajes a borrar (1-100)")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("anuncio")
    .setDescription("📢 Envía un anuncio embed a un canal")
    .addStringOption((opt) =>
      opt.setName("mensaje").setDescription("Contenido del anuncio").setRequired(true)
    )
    .addChannelOption((opt) =>
      opt.setName("canal").setDescription("Canal de destino").setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("titulo").setDescription("Título del anuncio").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("config_bienvenida")
    .setDescription("👋 Configura el canal y mensaje de bienvenida")
    .addChannelOption((opt) =>
      opt.setName("canal").setDescription("Canal de bienvenida").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("mensaje")
        .setDescription("Mensaje de bienvenida (usa {user} para mencionar al nuevo)")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("config_logs")
    .setDescription("📋 Configura el canal de logs de moderación")
    .addChannelOption((opt) =>
      opt.setName("canal").setDescription("Canal donde enviar los logs").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("info_servidor")
    .setDescription("📊 Muestra información detallada del servidor"),

  new SlashCommandBuilder()
    .setName("info_usuario")
    .setDescription("👤 Muestra información de un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a consultar").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("dar_rol")
    .setDescription("🎭 Asigna un rol a un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario").setRequired(true)
    )
    .addRoleOption((opt) =>
      opt.setName("rol").setDescription("Rol a asignar").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("quitar_rol")
    .setDescription("🎭 Quita un rol a un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario").setRequired(true)
    )
    .addRoleOption((opt) =>
      opt.setName("rol").setDescription("Rol a quitar").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("embed")
    .setDescription("✨ Crea un mensaje embed personalizado en el canal actual")
    .addStringOption((opt) =>
      opt.setName("titulo").setDescription("Título del embed").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("descripcion").setDescription("Descripción del embed").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("color").setDescription("Color hex (ej: #ff0000)").setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("footer").setDescription("Texto del footer").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("⏱️ Establece el modo lento en el canal actual")
    .addIntegerOption((opt) =>
      opt
        .setName("segundos")
        .setDescription("Segundos entre mensajes (0 para desactivar)")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("sorteo")
    .setDescription("🎉 Realiza un sorteo en el canal actual")
    .addStringOption((opt) =>
      opt.setName("premio").setDescription("¿Qué se sorteará?").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt.setName("minutos").setDescription("Duración en minutos").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("ganadores")
        .setDescription("Número de ganadores (default: 1)")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("recordatorio")
    .setDescription("⏰ Programa un recordatorio")
    .addStringOption((opt) =>
      opt.setName("mensaje").setDescription("Mensaje del recordatorio").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt.setName("minutos").setDescription("En cuántos minutos").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("poll")
    .setDescription("📊 Crea una encuesta con reacciones")
    .addStringOption((opt) =>
      opt.setName("pregunta").setDescription("Pregunta de la encuesta").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("opciones")
        .setDescription("Opciones separadas por | (ej: Sí | No | Tal vez)")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("ayuda")
    .setDescription("📚 Muestra todos los comandos disponibles"),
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
      logger.info({ guildId, count: commandData.length }, "Commands registered");
    } catch (err) {
      logger.error({ err, guildId }, "Failed to register commands");
    }
  }
}
