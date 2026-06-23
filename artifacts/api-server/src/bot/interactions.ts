import {
  Client,
  Interaction,
  ChatInputCommandInteraction,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
  Collection,
  GuildChannel,
} from "discord.js";
import { askAI, parseAIAction } from "./ai";
import { executeAction } from "./actions";
import { logger } from "../lib/logger";

export async function handleInteraction(client: Client, interaction: Interaction) {
  if (!interaction.isChatInputCommand()) return;
  const cmd = interaction.commandName;

  if (cmd === "developer") await handleDeveloper(client, interaction);
  else if (cmd === "bot_inteligente") await handleBotInteligente(client, interaction);
  else if (cmd === "crear_categoria") await handleCrearCategoria(client, interaction);
  else if (cmd === "crear_canal") await handleCrearCanal(client, interaction);
  else if (cmd === "enviar_keys") await handleEnviarKeys(client, interaction);
  else if (cmd === "ver_keys") await handleVerKeys(client, interaction);
  else if (cmd === "ticket") await handleTicket(client, interaction);
  else if (cmd === "cerrar_ticket") await handleCerrarTicket(client, interaction);
  else if (cmd === "ban") await handleBan(client, interaction);
  else if (cmd === "kick") await handleKick(client, interaction);
  else if (cmd === "mute") await handleMute(client, interaction);
  else if (cmd === "purge") await handlePurge(client, interaction);
  else if (cmd === "anuncio") await handleAnuncio(client, interaction);
  else if (cmd === "info_servidor") await handleInfoServidor(client, interaction);
  else if (cmd === "info_usuario") await handleInfoUsuario(client, interaction);
  else if (cmd === "dar_rol") await handleDarRol(client, interaction);
  else if (cmd === "quitar_rol") await handleQuitarRol(client, interaction);
  else if (cmd === "embed") await handleEmbed(client, interaction);
  else if (cmd === "slowmode") await handleSlowmode(client, interaction);
  else if (cmd === "recordatorio") await handleRecordatorio(client, interaction);
  else if (cmd === "ayuda") await handleAyuda(client, interaction);
}

async function handleDeveloper(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const orden = interaction.options.getString("orden", true);
  const guild = interaction.guild;

  const context = guild
    ? `Servidor: ${guild.name}, Miembros: ${guild.memberCount}, Canales: ${guild.channels.cache.size}`
    : "";

  const aiResponse = await askAI(
    `[MODO DEVELOPER - Admin del servidor] ${orden}`,
    context
  );

  const actionParsed = await parseAIAction(aiResponse);
  if (actionParsed && guild) {
    const actionResult = await executeAction(client, guild, actionParsed);
    await interaction.editReply(
      `🤖 **IA ejecutó:** ${actionParsed.action}\n✅ ${actionResult}\n\n*Respuesta IA:* ${aiResponse.replace(/\{[\s\S]*\}/, "").trim()}`
    );
  } else {
    await interaction.editReply(`🤖 **IA Responde:**\n${aiResponse}`);
  }
}

async function handleBotInteligente(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply();
  const mensaje = interaction.options.getString("mensaje", true);
  const guild = interaction.guild;
  const context = guild ? `Servidor: ${guild.name}` : "";

  const aiResponse = await askAI(mensaje, context);
  await interaction.editReply(`🤖 ${aiResponse}`);
}

async function handleCrearCategoria(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo funciona en servidores."); return; }

  const categoria = await guild.channels.create({
    name: nombre,
    type: ChannelType.GuildCategory,
  });
  await interaction.editReply(`✅ Categoría **${categoria.name}** creada (ID: \`${categoria.id}\`)`);
}

async function handleCrearCanal(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const tipo = interaction.options.getString("tipo") ?? "texto";
  const categoriaInput = interaction.options.getString("categoria");
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo funciona en servidores."); return; }

  let parentId: string | undefined;
  if (categoriaInput) {
    const cat = guild.channels.cache.find(
      (c) =>
        c.type === ChannelType.GuildCategory &&
        (c.id === categoriaInput || c.name.toLowerCase() === categoriaInput.toLowerCase())
    );
    parentId = cat?.id;
  }

  const canal = await guild.channels.create({
    name: nombre,
    type: tipo === "voz" ? ChannelType.GuildVoice : ChannelType.GuildText,
    parent: parentId,
  });

  await interaction.editReply(
    `✅ Canal ${tipo === "voz" ? "🔊" : "#"}**${canal.name}** creado (ID: \`${canal.id}\`)`
  );
}

async function handleEnviarKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const keysRaw = interaction.options.getString("keys", true);
  const keys = keysRaw
    .split(/[\n,]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const existing = storage.get(guildId) ?? [];
  storage.set(guildId, [...existing, ...keys]);

  await interaction.editReply(
    `✅ **${keys.length} keys** guardadas. Total disponible: **${existing.length + keys.length}**`
  );
}

async function handleVerKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const keys = storage.get(guildId) ?? [];
  await interaction.editReply(
    `🔑 Keys disponibles: **${keys.length}**\n${keys.length > 0 ? `Próxima: \`${keys[0]}\`` : "No hay keys."}`
  );
}

async function handleTicket(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const guild = interaction.guild;
  const member = interaction.member;
  if (!guild || !member) { await interaction.editReply("❌ Solo en servidores."); return; }

  const ticketName = `ticket-${interaction.user.username.toLowerCase()}`;
  const existing = guild.channels.cache.find(
    (c) => (c as GuildChannel).name === ticketName
  );
  if (existing) {
    await interaction.editReply(`Ya tienes un ticket abierto: <#${existing.id}>`);
    return;
  }

  const ticketChannel = await guild.channels.create({
    name: ticketName,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
    ],
  });

  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const keys = storage.get(guildId) ?? [];
  let keyMsg = "⏳ No hay keys disponibles por el momento.";
  if (keys.length > 0) {
    const key = keys.shift();
    storage.set(guildId, keys);
    keyMsg = `🔑 Tu key de bypass: \`${key}\``;
  }

  const embed = new EmbedBuilder()
    .setTitle("🎫 Ticket de Prueba de Bypass")
    .setDescription(
      `Hola <@${interaction.user.id}>!\n\n${keyMsg}\n\n¿Necesitas más ayuda? Un administrador te atenderá pronto.`
    )
    .setColor(0x5865f2)
    .setTimestamp()
    .setFooter({ text: "Usa /cerrar_ticket cuando termines" });

  await ticketChannel.send({ embeds: [embed] });
  await interaction.editReply(`✅ Ticket creado: <#${ticketChannel.id}>`);
}

async function handleCerrarTicket(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const channel = interaction.channel;
  const channelName = channel && "name" in channel ? (channel as GuildChannel).name : "";
  if (!channel || !channelName.startsWith("ticket-")) {
    await interaction.editReply("❌ Este canal no es un ticket.");
    return;
  }
  await interaction.editReply("🔒 Cerrando ticket en 5 segundos...");
  setTimeout(() => channel.delete().catch(() => {}), 5000);
}

async function handleBan(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón especificada";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  await guild.bans.create(user.id, { reason: razon });
  await interaction.editReply(`✅ **${user.tag}** ha sido baneado. Razón: ${razon}`);
}

async function handleKick(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón especificada";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado en el servidor."); return; }

  await member.kick(razon);
  await interaction.editReply(`✅ **${user.tag}** expulsado. Razón: ${razon}`);
}

async function handleMute(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const minutos = interaction.options.getInteger("minutos", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado."); return; }

  await member.timeout(minutos * 60 * 1000, razon);
  await interaction.editReply(`✅ **${user.tag}** silenciado por **${minutos} min**. Razón: ${razon}`);
}

async function handlePurge(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const cantidad = Math.min(100, Math.max(1, interaction.options.getInteger("cantidad", true)));
  const channel = interaction.channel as TextChannel | null;
  if (!channel || !("bulkDelete" in channel)) { await interaction.editReply("❌ Canal no válido."); return; }

  const deleted = await channel.bulkDelete(cantidad, true);
  await interaction.editReply(`🗑️ **${deleted.size}** mensajes eliminados.`);
}

async function handleAnuncio(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const mensaje = interaction.options.getString("mensaje", true);
  const canalOpc = interaction.options.getChannel("canal");
  const target = (canalOpc ?? interaction.channel) as TextChannel;

  const embed = new EmbedBuilder()
    .setTitle("📢 Anuncio")
    .setDescription(mensaje)
    .setColor(0xfee75c)
    .setTimestamp()
    .setFooter({ text: `Enviado por ${interaction.user.tag}` });

  await target.send({ embeds: [embed] });
  await interaction.editReply(`✅ Anuncio enviado en <#${target.id}>`);
}

async function handleInfoServidor(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const guild = interaction.guild;
  if (!guild) { await interaction.reply({ content: "❌ Solo en servidores.", ephemeral: true }); return; }
  await guild.fetch();

  const embed = new EmbedBuilder()
    .setTitle(`📊 ${guild.name}`)
    .setThumbnail(guild.iconURL())
    .addFields(
      { name: "👑 Dueño", value: `<@${guild.ownerId}>`, inline: true },
      { name: "👥 Miembros", value: `${guild.memberCount}`, inline: true },
      { name: "📁 Canales", value: `${guild.channels.cache.size}`, inline: true },
      { name: "🎭 Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "📅 Creado", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "🔒 Verificación", value: `${guild.verificationLevel}`, inline: true }
    )
    .setColor(0x5865f2)
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

async function handleInfoUsuario(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const user = interaction.options.getUser("usuario") ?? interaction.user;
  const guild = interaction.guild;
  const member = guild?.members.cache.get(user.id);

  const embed = new EmbedBuilder()
    .setTitle(`👤 ${user.tag}`)
    .setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: "🆔 ID", value: user.id, inline: true },
      { name: "📅 Cuenta creada", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true }
    )
    .setColor(0x57f287)
    .setTimestamp();

  if (member) {
    embed.addFields(
      {
        name: "📥 Se unió",
        value: member.joinedAt
          ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>`
          : "Desconocido",
        inline: true,
      },
      {
        name: "🎭 Roles",
        value:
          member.roles.cache
            .filter((r) => r.id !== guild?.roles.everyone.id)
            .map((r) => `<@&${r.id}>`)
            .join(", ") || "Ninguno",
        inline: false,
      }
    );
  }

  await interaction.reply({ embeds: [embed] });
}

async function handleDarRol(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const rol = interaction.options.getRole("rol", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado."); return; }

  await member.roles.add(rol.id);
  await interaction.editReply(`✅ Rol <@&${rol.id}> asignado a **${user.tag}**`);
}

async function handleQuitarRol(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const rol = interaction.options.getRole("rol", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado."); return; }

  await member.roles.remove(rol.id);
  await interaction.editReply(`✅ Rol <@&${rol.id}> quitado a **${user.tag}**`);
}

async function handleEmbed(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const titulo = interaction.options.getString("titulo", true);
  const descripcion = interaction.options.getString("descripcion", true);
  const colorHex = interaction.options.getString("color") ?? "#5865F2";

  const color = parseInt(colorHex.replace("#", ""), 16);
  const embed = new EmbedBuilder()
    .setTitle(titulo)
    .setDescription(descripcion)
    .setColor(isNaN(color) ? 0x5865f2 : color)
    .setTimestamp();

  const channel = interaction.channel as TextChannel | null;
  if (!channel) { await interaction.editReply("❌ Canal no válido."); return; }
  await channel.send({ embeds: [embed] });
  await interaction.editReply("✅ Embed enviado.");
}

async function handleSlowmode(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const segundos = interaction.options.getInteger("segundos", true);
  const channel = interaction.channel as TextChannel | null;
  if (!channel || !("setRateLimitPerUser" in channel)) { await interaction.editReply("❌ Canal no válido."); return; }

  await channel.setRateLimitPerUser(segundos);
  await interaction.editReply(
    segundos === 0
      ? "✅ Modo lento desactivado."
      : `✅ Modo lento establecido a **${segundos}s**.`
  );
}

async function handleRecordatorio(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const mensaje = interaction.options.getString("mensaje", true);
  const minutos = interaction.options.getInteger("minutos", true);
  await interaction.reply(
    `⏰ Te recordaré en **${minutos} minuto(s)**: *${mensaje}*`
  );
  setTimeout(async () => {
    try {
      await interaction.user.send(`⏰ **Recordatorio:** ${mensaje}`);
    } catch {
      const channel = interaction.channel as TextChannel | null;
      if (channel) await channel.send(`⏰ <@${interaction.user.id}> **Recordatorio:** ${mensaje}`);
    }
  }, minutos * 60 * 1000);
}

async function handleAyuda(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const embed = new EmbedBuilder()
    .setTitle("🤖 Comandos del Bot")
    .setDescription("Lista completa de todos los comandos disponibles")
    .addFields(
      {
        name: "🧠 Inteligencia Artificial",
        value:
          "`/developer` — Ejecuta cualquier orden con IA (solo admin)\n`/bot_inteligente` — Chatea con el bot IA",
      },
      {
        name: "🎫 Tickets & Keys",
        value:
          "`/ticket` — Abre un ticket de soporte/bypass\n`/cerrar_ticket` — Cierra el ticket actual\n`/enviar_keys` — Guarda keys para distribuir (admin)\n`/ver_keys` — Ver keys disponibles (admin)",
      },
      {
        name: "⚙️ Gestión de Servidor",
        value:
          "`/crear_categoria` — Crea una categoría\n`/crear_canal` — Crea un canal de texto o voz\n`/anuncio` — Envía un anuncio\n`/embed` — Crea un mensaje embed\n`/slowmode` — Modo lento en el canal",
      },
      {
        name: "🔨 Moderación",
        value:
          "`/ban` — Banear usuario\n`/kick` — Expulsar usuario\n`/mute` — Silenciar usuario\n`/purge` — Eliminar mensajes en masa",
      },
      {
        name: "👤 Información & Utilidades",
        value:
          "`/info_servidor` — Info del servidor\n`/info_usuario` — Info de un usuario\n`/dar_rol` — Asignar rol\n`/quitar_rol` — Quitar rol\n`/recordatorio` — Programar recordatorio",
      }
    )
    .setColor(0x5865f2)
    .setTimestamp()
    .setFooter({ text: "Bot con IA • Tu servidor, tus reglas" });

  await interaction.reply({ embeds: [embed] });
}
