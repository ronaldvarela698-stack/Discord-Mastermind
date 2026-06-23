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
    .setDescription("Modo developer: ejecuta cualquier orden con IA")
    .addStringOption((opt) =>
      opt
        .setName("orden")
        .setDescription("¿Qué quieres que haga el bot?")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("bot_inteligente")
    .setDescription("Interactúa con el bot usando IA")
    .addStringOption((opt) =>
      opt
        .setName("mensaje")
        .setDescription("Escribe lo que quieres decirle al bot")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("crear_categoria")
    .setDescription("Crea una nueva categoría en el servidor")
    .addStringOption((opt) =>
      opt
        .setName("nombre")
        .setDescription("Nombre de la categoría")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("crear_canal")
    .setDescription("Crea un canal de texto o voz")
    .addStringOption((opt) =>
      opt
        .setName("nombre")
        .setDescription("Nombre del canal")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("tipo")
        .setDescription("Tipo de canal")
        .setRequired(false)
        .addChoices(
          { name: "Texto", value: "texto" },
          { name: "Voz", value: "voz" }
        )
    )
    .addStringOption((opt) =>
      opt
        .setName("categoria")
        .setDescription("ID o nombre de la categoría donde crear el canal")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("enviar_keys")
    .setDescription("Guarda keys para distribuir en tickets")
    .addStringOption((opt) =>
      opt
        .setName("keys")
        .setDescription("Pega las keys separadas por coma o salto de línea")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ver_keys")
    .setDescription("Ver cuántas keys quedan disponibles")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Abre un ticket de soporte / prueba de bypass"),

  new SlashCommandBuilder()
    .setName("cerrar_ticket")
    .setDescription("Cierra el ticket actual")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Banea a un usuario")
    .addUserOption((opt) =>
      opt.setName("usuario").setDescription("Usuario a banear").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón del ban").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Expulsa a un usuario")
    .addUserOption((opt) =>
      opt
        .setName("usuario")
        .setDescription("Usuario a expulsar")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Silencia a un usuario temporalmente")
    .addUserOption((opt) =>
      opt
        .setName("usuario")
        .setDescription("Usuario a mutear")
        .setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("minutos")
        .setDescription("Duración en minutos (máx 40320)")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("razon").setDescription("Razón").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("Elimina mensajes en masa")
    .addIntegerOption((opt) =>
      opt
        .setName("cantidad")
        .setDescription("Número de mensajes a borrar (1-100)")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("anuncio")
    .setDescription("Envía un anuncio a un canal")
    .addStringOption((opt) =>
      opt
        .setName("mensaje")
        .setDescription("Contenido del anuncio")
        .setRequired(true)
    )
    .addChannelOption((opt) =>
      opt
        .setName("canal")
        .setDescription("Canal donde enviar el anuncio")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("info_servidor")
    .setDescription("Muestra información del servidor"),

  new SlashCommandBuilder()
    .setName("info_usuario")
    .setDescription("Muestra información de un usuario")
    .addUserOption((opt) =>
      opt
        .setName("usuario")
        .setDescription("Usuario a consultar")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("dar_rol")
    .setDescription("Asigna un rol a un usuario")
    .addUserOption((opt) =>
      opt
        .setName("usuario")
        .setDescription("Usuario")
        .setRequired(true)
    )
    .addRoleOption((opt) =>
      opt.setName("rol").setDescription("Rol a asignar").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("quitar_rol")
    .setDescription("Quita un rol a un usuario")
    .addUserOption((opt) =>
      opt
        .setName("usuario")
        .setDescription("Usuario")
        .setRequired(true)
    )
    .addRoleOption((opt) =>
      opt.setName("rol").setDescription("Rol a quitar").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Crea un mensaje embed personalizado")
    .addStringOption((opt) =>
      opt.setName("titulo").setDescription("Título del embed").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("descripcion")
        .setDescription("Descripción del embed")
        .setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("color")
        .setDescription("Color hex (ej: #ff0000)")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Establece el modo lento en el canal actual")
    .addIntegerOption((opt) =>
      opt
        .setName("segundos")
        .setDescription("Segundos entre mensajes (0 para desactivar)")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName("recordatorio")
    .setDescription("Programa un recordatorio")
    .addStringOption((opt) =>
      opt
        .setName("mensaje")
        .setDescription("Mensaje del recordatorio")
        .setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("minutos")
        .setDescription("En cuántos minutos")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("ayuda")
    .setDescription("Muestra todos los comandos disponibles"),
];

export async function registerCommands(client: Client) {
  const token = process.env["DISCORD_BOT_TOKEN"];
  if (!token || !client.user) return;

  const rest = new REST().setToken(token);
  const guilds = client.guilds.cache;

  const commandData = commands.map((c) => c.toJSON());

  for (const [guildId] of guilds) {
    try {
      await rest.put(
        Routes.applicationGuildCommands(client.user.id, guildId),
        { body: commandData }
      );
      logger.info({ guildId }, "Commands registered");
    } catch (err) {
      logger.error({ err, guildId }, "Failed to register commands");
    }
  }
}
