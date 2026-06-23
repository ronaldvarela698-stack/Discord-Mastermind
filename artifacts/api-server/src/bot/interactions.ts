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
  GuildMember,
} from "discord.js";
import { askAI, parseAIActions, buildServerContext, clearHistory, getHistoryLength } from "./ai";
import { executeMultipleActions } from "./actions";
import { getConfig, setConfig, addWarning, getWarnings } from "./config";
import { logger } from "../lib/logger";

export async function handleInteraction(client: Client, interaction: Interaction) {
  if (!interaction.isChatInputCommand()) return;
  const cmd = interaction.commandName;
  const handlers: Record<string, (c: Client, i: ChatInputCommandInteraction) => Promise<void>> = {
    developer: handleDeveloper,
    bot_inteligente: handleBotInteligente,
    limpiar_historial: handleLimpiarHistorial,
    crear_categoria: handleCrearCategoria,
    crear_canal: handleCrearCanal,
    enviar_keys: handleEnviarKeys,
    ver_keys: handleVerKeys,
    limpiar_keys: handleLimpiarKeys,
    ticket: handleTicket,
    cerrar_ticket: handleCerrarTicket,
    ban: handleBan,
    kick: handleKick,
    mute: handleMute,
    unmute: handleUnmute,
    warn: handleWarn,
    purge: handlePurge,
    anuncio: handleAnuncio,
    config_bienvenida: handleConfigBienvenida,
    config_logs: handleConfigLogs,
    info_servidor: handleInfoServidor,
    info_usuario: handleInfoUsuario,
    dar_rol: handleDarRol,
    quitar_rol: handleQuitarRol,
    embed: handleEmbed,
    slowmode: handleSlowmode,
    sorteo: handleSorteo,
    recordatorio: handleRecordatorio,
    poll: handlePoll,
    ayuda: handleAyuda,
  };
  const handler = handlers[cmd];
  if (handler) await handler(client, interaction as ChatInputCommandInteraction);
}

async function sendLog(client: Client, guildId: string, embed: EmbedBuilder) {
  try {
    const cfg = getConfig(guildId);
    if (!cfg.logsChannelId) return;
    const guild = client.guilds.cache.get(guildId);
    const channel = guild?.channels.cache.get(cfg.logsChannelId);
    if (channel?.isTextBased()) await channel.send({ embeds: [embed] });
  } catch { /* silent */ }
}

async function handleDeveloper(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const orden = interaction.options.getString("orden", true);
  const guild = interaction.guild;

  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const aiResponse = await askAI(interaction.user.id, `[DEVELOPER MODE] ${orden}`, true, serverCtx);

  const parsedActions = parseAIActions(aiResponse);
  const cleanText = aiResponse
    .replace(/```actions[\s\S]*?```/g, "")
    .replace(/```action[\s\S]*?```/g, "")
    .trim();

  if (parsedActions && guild) {
    const results = await executeMultipleActions(client, guild, parsedActions.actions);
    const actionSummary = results.join("\n");
    const reply = `${cleanText ? `🤖 **IA:** ${cleanText}\n\n` : ""}**📋 Acciones ejecutadas (${results.length}):**\n${actionSummary}`;
    await interaction.editReply(reply.slice(0, 2000));

    await sendLog(client, guild.id, new EmbedBuilder()
      .setTitle("🔧 Acción Developer")
      .addFields(
        { name: "Admin", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Orden", value: orden.slice(0, 200), inline: false },
        { name: "Resultado", value: actionSummary.slice(0, 500), inline: false }
      )
      .setColor(0x5865f2).setTimestamp());
  } else {
    await interaction.editReply(`🤖 **IA Responde:**\n${cleanText.slice(0, 1990)}`);
  }
}

async function handleBotInteligente(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply();
  const mensaje = interaction.options.getString("mensaje", true);
  const guild = interaction.guild;
  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const isAdmin = (interaction.member as GuildMember)?.permissions.has("Administrator") ?? false;

  const response = await askAI(interaction.user.id, mensaje, isAdmin, serverCtx);
  const clean = response.replace(/```actions[\s\S]*?```/g, "").replace(/```action[\s\S]*?```/g, "").trim();

  const histLen = getHistoryLength(interaction.user.id);
  const footer = `💬 Mensajes en historial: ${Math.floor(histLen / 2)} | /limpiar_historial para resetear`;

  if (clean.length > 1900) {
    const chunks = clean.match(/.{1,1900}/gs) ?? [clean];
    await interaction.editReply(`🤖 ${chunks[0]}`);
    for (const chunk of chunks.slice(1)) await interaction.followUp(chunk);
    await interaction.followUp({ content: `*${footer}*`, ephemeral: true });
  } else {
    await interaction.editReply(`🤖 ${clean}\n\n*${footer}*`);
  }
}

async function handleLimpiarHistorial(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  clearHistory(interaction.user.id);
  await interaction.reply({ content: "🗑️ Tu historial de conversación con la IA ha sido borrado.", ephemeral: true });
}

async function handleCrearCategoria(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo funciona en servidores."); return; }
  const cat = await guild.channels.create({ name: nombre, type: ChannelType.GuildCategory });
  await interaction.editReply(`✅ Categoría **${cat.name}** creada (ID: \`${cat.id}\`)`);
}

async function handleCrearCanal(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const tipo = interaction.options.getString("tipo") ?? "texto";
  const categoriaInput = interaction.options.getString("categoria");
  const tema = interaction.options.getString("tema") ?? undefined;
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo funciona en servidores."); return; }

  let parentId: string | undefined;
  if (categoriaInput) {
    const cat = guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildCategory && (c.id === categoriaInput || c.name.toLowerCase() === categoriaInput.toLowerCase())
    );
    parentId = cat?.id;
  }

  let channelType: ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildAnnouncement = ChannelType.GuildText;
  if (tipo === "voz") channelType = ChannelType.GuildVoice;
  if (tipo === "anuncio") channelType = ChannelType.GuildAnnouncement;

  const canal = await guild.channels.create({ name: nombre, type: channelType, parent: parentId, topic: tema });
  const icon = tipo === "voz" ? "🔊" : tipo === "anuncio" ? "📢" : "#";
  await interaction.editReply(`✅ Canal ${icon}**${canal.name}** creado (ID: \`${canal.id}\`)`);
}

async function handleEnviarKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const keysRaw = interaction.options.getString("keys", true);
  const keys = keysRaw.split(/[\n,]+/).map((k) => k.trim()).filter(Boolean);
  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const existing = storage.get(guildId) ?? [];
  storage.set(guildId, [...existing, ...keys]);
  await interaction.editReply(`✅ **${keys.length} keys** guardadas.\n📊 Total disponible: **${existing.length + keys.length}**`);
}

async function handleVerKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const keys = storage.get(guildId) ?? [];
  const preview = keys.slice(0, 5).map((k, i) => `${i + 1}. \`${k}\``).join("\n");
  await interaction.editReply(
    `🔑 **Keys disponibles: ${keys.length}**\n${preview || "No hay keys guardadas."}${keys.length > 5 ? `\n...y ${keys.length - 5} más.` : ""}`
  );
}

async function handleLimpiarKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const count = (storage.get(guildId) ?? []).length;
  storage.set(guildId, []);
  await interaction.editReply(`🗑️ **${count} keys** eliminadas.`);
}

async function handleTicket(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const ticketName = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
  const existing = guild.channels.cache.find((c) => (c as GuildChannel).name === ticketName);
  if (existing) { await interaction.editReply(`Ya tienes un ticket abierto: <#${existing.id}>`); return; }

  const ticketChannel = await guild.channels.create({
    name: ticketName,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: interaction.user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
      },
    ],
  });

  const storage = (client as any).keyStorage as Collection<string, string[]>;
  const guildId = interaction.guildId ?? "global";
  const keys = storage.get(guildId) ?? [];
  let keyMsg = "⏳ No hay keys disponibles en este momento. Un administrador te asistirá pronto.";
  if (keys.length > 0) {
    const key = keys.shift();
    storage.set(guildId, keys);
    keyMsg = `🔑 **Tu key de bypass:** \`${key}\`\n\n*Guárdala en un lugar seguro.*`;
  }

  const embed = new EmbedBuilder()
    .setTitle("🎫 Ticket de Prueba de Bypass")
    .setDescription(`Hola <@${interaction.user.id}>!\n\n${keyMsg}\n\n¿Necesitas ayuda adicional? Los administradores te atenderán en breve.`)
    .setColor(0x5865f2)
    .setTimestamp()
    .setFooter({ text: "Usa /cerrar_ticket cuando termines" });

  await ticketChannel.send({ content: `<@${interaction.user.id}>`, embeds: [embed] });
  await interaction.editReply(`✅ Ticket creado: <#${ticketChannel.id}>`);

  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("🎫 Nuevo Ticket Abierto")
    .addFields(
      { name: "Usuario", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Canal", value: `<#${ticketChannel.id}>`, inline: true },
      { name: "Key entregada", value: keys.length > 0 ? "Sí" : "No (sin stock)", inline: true }
    )
    .setColor(0x57f287).setTimestamp());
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

  await sendLog(client, interaction.guildId!, new EmbedBuilder()
    .setTitle("🔒 Ticket Cerrado")
    .addFields(
      { name: "Canal", value: channelName, inline: true },
      { name: "Cerrado por", value: `<@${interaction.user.id}>`, inline: true }
    )
    .setColor(0xed4245).setTimestamp());

  setTimeout(() => channel.delete().catch(() => {}), 5000);
}

async function handleBan(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón especificada";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  await guild.bans.create(user.id, { reason: razon });
  await interaction.editReply(`✅ **${user.tag}** baneado. Razón: ${razon}`);
  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("🔨 Usuario Baneado")
    .addFields(
      { name: "Usuario", value: `${user.tag} (<@${user.id}>)`, inline: true },
      { name: "Moderador", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Razón", value: razon }
    ).setColor(0xed4245).setTimestamp());
}

async function handleKick(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado."); return; }
  await member.kick(razon);
  await interaction.editReply(`✅ **${user.tag}** expulsado. Razón: ${razon}`);
  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("👢 Usuario Expulsado")
    .addFields(
      { name: "Usuario", value: `${user.tag} (<@${user.id}>)`, inline: true },
      { name: "Moderador", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Razón", value: razon }
    ).setColor(0xfee75c).setTimestamp());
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
  await interaction.editReply(`✅ **${user.tag}** silenciado por **${minutos} min**.`);
  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("🔇 Usuario Silenciado")
    .addFields(
      { name: "Usuario", value: `<@${user.id}>`, inline: true },
      { name: "Duración", value: `${minutos} min`, inline: true },
      { name: "Moderador", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Razón", value: razon }
    ).setColor(0xffa500).setTimestamp());
}

async function handleUnmute(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  const member = guild.members.cache.get(user.id);
  if (!member) { await interaction.editReply("❌ Usuario no encontrado."); return; }
  await member.timeout(null);
  await interaction.editReply(`✅ **${user.tag}** desmutado.`);
}

async function handleWarn(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const totalWarns = addWarning(guild.id, user.id);

  try {
    await user.send(
      `⚠️ Has recibido una advertencia en **${guild.name}**.\n**Razón:** ${razon}\n**Total advertencias:** ${totalWarns}`
    );
  } catch { /* DMs desactivados */ }

  await interaction.editReply(`⚠️ **${user.tag}** advertido. Total advertencias: **${totalWarns}**`);
  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("⚠️ Advertencia")
    .addFields(
      { name: "Usuario", value: `<@${user.id}>`, inline: true },
      { name: "Moderador", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Total warns", value: `${totalWarns}`, inline: true },
      { name: "Razón", value: razon }
    ).setColor(0xfee75c).setTimestamp());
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
  const titulo = interaction.options.getString("titulo") ?? "📢 Anuncio";
  const canalOpc = interaction.options.getChannel("canal");
  const target = (canalOpc ?? interaction.channel) as TextChannel;

  const embed = new EmbedBuilder()
    .setTitle(titulo)
    .setDescription(mensaje)
    .setColor(0xfee75c)
    .setTimestamp()
    .setFooter({ text: `Anuncio de ${interaction.guild?.name ?? ""}` });

  await target.send({ content: "@everyone", embeds: [embed] });
  await interaction.editReply(`✅ Anuncio enviado en <#${target.id}>`);
}

async function handleConfigBienvenida(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const canal = interaction.options.getChannel("canal", true);
  const mensaje = interaction.options.getString("mensaje") ?? "👋 ¡Bienvenido/a {user} al servidor!";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  setConfig(guild.id, { welcomeChannelId: canal.id, welcomeMessage: mensaje });
  await interaction.editReply(
    `✅ Canal de bienvenida configurado: <#${canal.id}>\n📝 Mensaje: *${mensaje}*\n\n*Usa {user} para mencionar al nuevo miembro.*`
  );
}

async function handleConfigLogs(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const canal = interaction.options.getChannel("canal", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  setConfig(guild.id, { logsChannelId: canal.id });
  await interaction.editReply(`✅ Canal de logs configurado: <#${canal.id}>\nAhora recibirás logs de moderación, tickets y acciones del bot ahí.`);
}

async function handleInfoServidor(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const guild = interaction.guild;
  if (!guild) { await interaction.reply({ content: "❌ Solo en servidores.", ephemeral: true }); return; }
  await guild.fetch();
  const bots = guild.members.cache.filter((m) => m.user.bot).size;
  const humans = guild.memberCount - bots;

  const embed = new EmbedBuilder()
    .setTitle(`📊 ${guild.name}`)
    .setThumbnail(guild.iconURL())
    .addFields(
      { name: "👑 Dueño", value: `<@${guild.ownerId}>`, inline: true },
      { name: "👥 Humanos", value: `${humans}`, inline: true },
      { name: "🤖 Bots", value: `${bots}`, inline: true },
      { name: "📁 Canales", value: `${guild.channels.cache.filter((c) => c.type === ChannelType.GuildText).size} texto · ${guild.channels.cache.filter((c) => c.type === ChannelType.GuildVoice).size} voz`, inline: true },
      { name: "🎭 Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "😄 Emojis", value: `${guild.emojis.cache.size}`, inline: true },
      { name: "📅 Creado", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "🔒 Verificación", value: `${guild.verificationLevel}`, inline: true },
      { name: "🚀 Boosts", value: `${guild.premiumSubscriptionCount ?? 0} (Tier ${guild.premiumTier})`, inline: true }
    )
    .setColor(0x5865f2).setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

async function handleInfoUsuario(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const user = interaction.options.getUser("usuario") ?? interaction.user;
  const guild = interaction.guild;
  const member = guild?.members.cache.get(user.id);
  const warns = guild ? getWarnings(guild.id, user.id) : 0;

  const embed = new EmbedBuilder()
    .setTitle(`👤 ${user.tag}`)
    .setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: "🆔 ID", value: user.id, inline: true },
      { name: "🤖 Bot", value: user.bot ? "Sí" : "No", inline: true },
      { name: "📅 Cuenta creada", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "⚠️ Advertencias", value: `${warns}`, inline: true }
    )
    .setColor(0x57f287).setTimestamp();

  if (member) {
    embed.addFields(
      { name: "📥 Se unió", value: member.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>` : "?", inline: true },
      { name: "🎭 Roles", value: member.roles.cache.filter((r) => r.id !== guild?.roles.everyone.id).map((r) => `<@&${r.id}>`).join(", ") || "Ninguno", inline: false }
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
  const footer = interaction.options.getString("footer") ?? undefined;
  const color = parseInt(colorHex.replace("#", ""), 16);

  const embed = new EmbedBuilder()
    .setTitle(titulo)
    .setDescription(descripcion)
    .setColor(isNaN(color) ? 0x5865f2 : color)
    .setTimestamp();
  if (footer) embed.setFooter({ text: footer });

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
  await interaction.editReply(segundos === 0 ? "✅ Modo lento desactivado." : `✅ Modo lento: **${segundos}s**.`);
}

async function handleSorteo(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const premio = interaction.options.getString("premio", true);
  const minutos = interaction.options.getInteger("minutos", true);
  const numGanadores = interaction.options.getInteger("ganadores") ?? 1;
  const channel = interaction.channel as TextChannel;

  const endTime = Math.floor((Date.now() + minutos * 60 * 1000) / 1000);

  const embed = new EmbedBuilder()
    .setTitle("🎉 ¡SORTEO!")
    .setDescription(`**Premio:** ${premio}\n\nReacciona con 🎉 para participar!\n\n**Termina:** <t:${endTime}:R>\n**Ganadores:** ${numGanadores}`)
    .setColor(0xfee75c)
    .setFooter({ text: `Organizado por ${interaction.user.tag}` })
    .setTimestamp(new Date(endTime * 1000));

  const msg = await channel.send({ embeds: [embed] });
  await msg.react("🎉");
  await interaction.reply({ content: "✅ Sorteo iniciado!", ephemeral: true });

  setTimeout(async () => {
    try {
      const fresh = await channel.messages.fetch(msg.id);
      const reactions = fresh.reactions.cache.get("🎉");
      if (!reactions) { await channel.send("❌ No hubo reacciones en el sorteo."); return; }
      const users = await reactions.users.fetch();
      const eligible = users.filter((u) => !u.bot);
      if (eligible.size === 0) { await channel.send("😢 No hubo participantes en el sorteo."); return; }

      const arr = [...eligible.values()];
      const winners: typeof arr = [];
      const pool = [...arr];
      for (let i = 0; i < Math.min(numGanadores, pool.length); i++) {
        const idx = Math.floor(Math.random() * pool.length);
        winners.push(pool.splice(idx, 1)[0]!);
      }

      const winnerMentions = winners.map((w) => `<@${w.id}>`).join(", ");
      await channel.send(`🎉 **¡Felicidades ${winnerMentions}!** Ganaron: **${premio}**`);
    } catch (err) {
      logger.error({ err }, "Error ending giveaway");
    }
  }, minutos * 60 * 1000);
}

async function handleRecordatorio(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const mensaje = interaction.options.getString("mensaje", true);
  const minutos = interaction.options.getInteger("minutos", true);
  await interaction.reply(`⏰ Te recordaré en **${minutos} min**: *${mensaje}*`);
  setTimeout(async () => {
    try {
      await interaction.user.send(`⏰ **Recordatorio:** ${mensaje}`);
    } catch {
      const channel = interaction.channel as TextChannel | null;
      if (channel) await channel.send(`⏰ <@${interaction.user.id}> **Recordatorio:** ${mensaje}`);
    }
  }, minutos * 60 * 1000);
}

async function handlePoll(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const pregunta = interaction.options.getString("pregunta", true);
  const opcionesRaw = interaction.options.getString("opciones");
  const channel = interaction.channel as TextChannel;

  const numberEmojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];

  let description: string;
  let emojis: string[];

  if (opcionesRaw) {
    const opts = opcionesRaw.split("|").map((o) => o.trim()).filter(Boolean).slice(0, 10);
    emojis = numberEmojis.slice(0, opts.length);
    description = opts.map((o, i) => `${emojis[i]} ${o}`).join("\n");
  } else {
    emojis = ["✅", "❌"];
    description = "✅ Sí\n❌ No";
  }

  const embed = new EmbedBuilder()
    .setTitle(`📊 ${pregunta}`)
    .setDescription(description)
    .setColor(0x5865f2)
    .setFooter({ text: `Encuesta de ${interaction.user.tag}` })
    .setTimestamp();

  const msg = await channel.send({ embeds: [embed] });
  for (const emoji of emojis) await msg.react(emoji);
  await interaction.reply({ content: "✅ Encuesta creada!", ephemeral: true });
}

async function handleAyuda(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const embed = new EmbedBuilder()
    .setTitle("🤖 Comandos del Bot")
    .setDescription("Bot con IA integrada • Todos los comandos disponibles")
    .addFields(
      {
        name: "🧠 Inteligencia Artificial",
        value: "`/developer` — Ejecuta CUALQUIER orden con IA (admin)\n`/bot_inteligente` — Chatea con la IA (recuerda historial)\n`/limpiar_historial` — Borra tu historial con la IA",
      },
      {
        name: "🎫 Tickets & Keys de Bypass",
        value: "`/ticket` — Abre tu ticket y recibe una key automática\n`/cerrar_ticket` — Cierra el ticket\n`/enviar_keys` — Guardar keys (admin)\n`/ver_keys` — Ver stock de keys (admin)\n`/limpiar_keys` — Borrar todas las keys (admin)",
      },
      {
        name: "⚙️ Gestión del Servidor",
        value: "`/crear_categoria` `/crear_canal`\n`/config_bienvenida` — Configura mensajes de bienvenida\n`/config_logs` — Canal de logs de moderación\n`/anuncio` `/embed` `/slowmode`",
      },
      {
        name: "🔨 Moderación",
        value: "`/ban` `/kick` `/mute` `/unmute` `/warn`\n`/purge` — Eliminar mensajes en masa",
      },
      {
        name: "🎉 Entretenimiento & Utilidades",
        value: "`/sorteo` — Sorteos con reacciones\n`/poll` — Encuestas interactivas\n`/recordatorio` — Recordatorios con DM\n`/info_servidor` `/info_usuario`\n`/dar_rol` `/quitar_rol`",
      }
    )
    .setColor(0x5865f2)
    .setTimestamp()
    .setFooter({ text: "Bot Ultra-Potente con IA • Tu servidor, tus reglas" });

  await interaction.reply({ embeds: [embed] });
}
