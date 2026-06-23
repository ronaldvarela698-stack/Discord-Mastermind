import {
  Client,
  Interaction,
  ChatInputCommandInteraction,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
  GuildChannel,
  GuildMember,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuInteraction,
  ButtonInteraction,
  ModalSubmitInteraction,
  ThreadChannel,
  PrivateThreadChannel,
} from "discord.js";
import { askAI, parseAIActions, buildServerContext, clearHistory, getHistoryLength } from "./ai";
import { executeMultipleActions } from "./actions";
import { getConfig, setConfig, addWarning, getWarnings } from "./config";
import { addKeys, getAvailableCount, getTotalCount, getUsedCount, claimKey, hasReceivedKey, clearKeys, listKeys } from "./keys";
import { logger } from "../lib/logger";

export async function handleInteraction(client: Client, interaction: Interaction) {
  if (interaction.isChatInputCommand()) {
    await handleCommand(client, interaction);
  } else if (interaction.isStringSelectMenu()) {
    await handleSelectMenu(client, interaction);
  } else if (interaction.isButton()) {
    await handleButton(client, interaction);
  } else if (interaction.isModalSubmit()) {
    await handleModal(client, interaction);
  }
}

async function handleCommand(client: Client, interaction: ChatInputCommandInteraction) {
  const cmd = interaction.commandName;
  const map: Record<string, (c: Client, i: ChatInputCommandInteraction) => Promise<void>> = {
    developer: handleDeveloper,
    bot_inteligente: handleBotInteligente,
    limpiar_historial: handleLimpiarHistorial,
    panel_inteligente: handlePanelInteligente,
    addkeys: handleAddkeys,
    ver_keys: handleVerKeys,
    limpiar_keys: handleLimpiarKeys,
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
    crear_categoria: handleCrearCategoria,
    crear_canal: handleCrearCanal,
    info_servidor: handleInfoServidor,
    info_usuario: handleInfoUsuario,
    dar_rol: handleDarRol,
    quitar_rol: handleQuitarRol,
    embed: handleEmbed,
    slowmode: handleSlowmode,
    sorteo: handleSorteo,
    poll: handlePoll,
    recordatorio: handleRecordatorio,
    ayuda: handleAyuda,
  };
  const handler = map[cmd];
  if (handler) await handler(client, interaction);
}

async function sendLog(client: Client, guildId: string, embed: EmbedBuilder) {
  try {
    const cfg = getConfig(guildId);
    if (!cfg.logsChannelId) return;
    const guild = client.guilds.cache.get(guildId);
    const ch = guild?.channels.cache.get(cfg.logsChannelId);
    if (ch?.isTextBased()) await ch.send({ embeds: [embed] });
  } catch { /* silent */ }
}

function isAdmin(member: GuildMember | null | undefined): boolean {
  return member?.permissions.has(PermissionFlagsBits.Administrator) ?? false;
}

// ─── PANEL INTELIGENTE ────────────────────────────────────────────────────────

async function handlePanelInteligente(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }

  const embed = new EmbedBuilder()
    .setTitle("🎫 Sistema de Tickets — Sensi MS Bypass")
    .setDescription(
      "**Soporte y solución de problemas de productos**\n" +
      "Asistencia con la compra\n" +
      "Preguntas generales\n" +
      "Problemas técnicos\n\n" +
      "**Precios:**\n" +
      "🔴 FF-Bypass\n" +
      "🟢 FF-Panel-Supreme\n" +
      "🟢 FF-Panel-Basic\n" +
      "🟢 FF-Panel-ESP\n\n" +
      "Selecciona una opción del menú para abrir tu ticket."
    )
    .setColor(0xed4245)
    .setImage("attachment://banner.png")
    .setFooter({ text: "Sensi MS Bypass • Sistema de soporte" });

  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket_panel_select")
    .setPlaceholder("Selecciona una opción aquí")
    .addOptions([
      {
        label: "Comprar",
        description: "Quiero comprar un producto",
        value: "ticket_comprar",
        emoji: "🛒",
      },
      {
        label: "Consultas / Dudas",
        description: "Tengo preguntas o dudas",
        value: "ticket_consultas",
        emoji: "❗",
      },
      {
        label: "Bypass Prueba Gratis",
        description: "Quiero probar el bypass gratis",
        value: "ticket_bypass",
        emoji: "➕",
      },
      {
        label: "Booster",
        description: "Información sobre booster",
        value: "ticket_booster",
        emoji: "💎",
      },
    ]);

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu);

  const channel = interaction.channel as TextChannel;
  await channel.send({ embeds: [embed], components: [row] });
  await interaction.editReply("✅ Panel de tickets creado correctamente.");
}

// ─── SELECT MENU (ticket type selection) ─────────────────────────────────────

async function handleSelectMenu(client: Client, interaction: StringSelectMenuInteraction): Promise<void> {
  if (interaction.customId !== "ticket_panel_select") return;

  const value = interaction.values[0]!;
  const guild = interaction.guild;
  if (!guild) { await interaction.reply({ content: "❌ Solo en servidores.", ephemeral: true }); return; }

  await interaction.deferReply({ ephemeral: true });

  const typeMap: Record<string, { label: string; emoji: string; askImage: boolean }> = {
    ticket_comprar:   { label: "Compra",              emoji: "🛒", askImage: false },
    ticket_consultas: { label: "Consulta",             emoji: "❗", askImage: false },
    ticket_bypass:    { label: "Bypass Prueba Gratis", emoji: "➕", askImage: true  },
    ticket_booster:   { label: "Booster",              emoji: "💎", askImage: false },
  };

  const info = typeMap[value] ?? { label: "Soporte", emoji: "🎫", askImage: false };
  const user = interaction.user;
  const safeName = user.username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
  const threadName = `${info.emoji}${info.label}-${safeName}`;

  // Check if user already has an open ticket of this type
  const existing = guild.channels.cache.find(
    (c) =>
      c.isThread() &&
      (c as ThreadChannel).name.toLowerCase().includes(safeName) &&
      !(c as ThreadChannel).archived
  );
  if (existing) {
    await interaction.editReply(`Ya tienes un ticket abierto: <#${existing.id}>`);
    return;
  }

  // Get or create a ticket parent channel
  let parentChannel = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.name === "tickets"
  ) as TextChannel | undefined;

  if (!parentChannel) {
    parentChannel = await guild.channels.create({
      name: "tickets",
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      ],
    }) as TextChannel;
  }

  // Create a private thread
  let thread: PrivateThreadChannel;
  try {
    thread = await parentChannel.threads.create({
      name: threadName,
      type: ChannelType.PrivateThread,
      invitable: false,
      reason: `Ticket abierto por ${user.tag}`,
    }) as PrivateThreadChannel;
  } catch {
    // Fallback: public thread in the channel (some servers don't support private threads)
    thread = await parentChannel.threads.create({
      name: threadName,
      type: ChannelType.PublicThread,
      reason: `Ticket abierto por ${user.tag}`,
    }) as unknown as PrivateThreadChannel;
  }

  await thread.members.add(user.id);

  // Build ticket embed
  const ticketEmbed = new EmbedBuilder()
    .setTitle(`${info.emoji} Ticket: ${info.label}`)
    .setDescription(
      info.askImage
        ? `Hola <@${user.id}>! 👋\n\n**Para el bypass prueba gratis necesitas:**\n📸 Envía una captura de pantalla de YouTube mostrando tu suscripción o visualización.\n\nEl bot analizará la imagen automáticamente con IA. Un admin te atenderá pronto.`
        : `Hola <@${user.id}>! 👋\n\nGracias por abrir un ticket de **${info.label}**.\n\nDescribe tu consulta y un administrador te atenderá lo antes posible.`
    )
    .setColor(value === "ticket_bypass" ? 0x57f287 : 0x5865f2)
    .setTimestamp()
    .setFooter({ text: "Usa /cerrar_ticket cuando termines" });

  // Admin-only "Dar Key" button (only for bypass tickets)
  const components: ActionRowBuilder<ButtonBuilder>[] = [];
  if (value === "ticket_bypass") {
    const adminRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`darkey_${thread.id}`)
        .setLabel("🔑 Dar Key (Admin)")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`cerrar_${thread.id}`)
        .setLabel("🔒 Cerrar Ticket")
        .setStyle(ButtonStyle.Danger)
    );
    components.push(adminRow);
  } else {
    const closeBtnRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`cerrar_${thread.id}`)
        .setLabel("🔒 Cerrar Ticket")
        .setStyle(ButtonStyle.Danger)
    );
    components.push(closeBtnRow);
  }

  await thread.send({ content: `<@${user.id}>`, embeds: [ticketEmbed], components });
  await interaction.editReply(`✅ Tu ticket fue creado: <#${thread.id}>`);

  await sendLog(client, guild.id, new EmbedBuilder()
    .setTitle("🎫 Nuevo Ticket Abierto")
    .addFields(
      { name: "Usuario", value: `<@${user.id}>`, inline: true },
      { name: "Tipo", value: info.label, inline: true },
      { name: "Hilo", value: `<#${thread.id}>`, inline: true }
    )
    .setColor(0x57f287).setTimestamp());
}

// ─── BUTTONS ──────────────────────────────────────────────────────────────────

async function handleButton(client: Client, interaction: ButtonInteraction): Promise<void> {
  const { customId } = interaction;

  if (customId.startsWith("darkey_")) {
    await handleDarKeyButton(client, interaction);
  } else if (customId.startsWith("cerrar_")) {
    await handleCerrarButton(client, interaction);
  }
}

async function handleDarKeyButton(client: Client, interaction: ButtonInteraction): Promise<void> {
  const member = interaction.member as GuildMember;
  if (!isAdmin(member)) {
    await interaction.reply({ content: "❌ Solo los administradores pueden dar keys.", ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  const guildId = interaction.guildId!;
  const threadId = interaction.channel?.id ?? customId_to_threadId(interaction.customId);

  if (hasReceivedKey(threadId)) {
    await interaction.editReply("⚠️ Este ticket ya recibió una key. Solo se puede dar 1 key por ticket.");
    return;
  }

  const key = claimKey(guildId, threadId);
  if (!key) {
    await interaction.editReply("❌ No hay keys disponibles. Añade más con `/addkeys`.");
    return;
  }

  // Send key to the ticket thread
  const thread = interaction.channel;
  if (thread?.isThread()) {
    const keyEmbed = new EmbedBuilder()
      .setTitle("🔑 ¡Key de Bypass Entregada!")
      .setDescription(`Tu key de activación es:\n\`\`\`\n${key}\n\`\`\`\n**Guárdala en un lugar seguro. No la compartas.**`)
      .setColor(0x57f287)
      .setTimestamp()
      .setFooter({ text: `Entregada por ${interaction.user.tag}` });

    // Update the original message to disable the button
    try {
      const messages = await thread.messages.fetch({ limit: 10 });
      const botMsg = messages.find((m) => m.author.bot && m.components.length > 0);
      if (botMsg) {
        const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`darkey_used_${thread.id}`)
            .setLabel("✅ Key Entregada")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId(`cerrar_${thread.id}`)
            .setLabel("🔒 Cerrar Ticket")
            .setStyle(ButtonStyle.Danger)
        );
        await botMsg.edit({ components: [disabledRow] });
      }
    } catch { /* ignore */ }

    await thread.send({ embeds: [keyEmbed] });
  }

  await interaction.editReply(`✅ Key **${key}** entregada al ticket. Stock restante: **${getAvailableCount(guildId)}**`);

  await sendLog(client, guildId, new EmbedBuilder()
    .setTitle("🔑 Key Entregada")
    .addFields(
      { name: "Admin", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Ticket", value: `<#${threadId}>`, inline: true },
      { name: "Key", value: `\`${key}\``, inline: false },
      { name: "Stock restante", value: `${getAvailableCount(guildId)}`, inline: true }
    )
    .setColor(0xfee75c).setTimestamp());
}

function customId_to_threadId(customId: string): string {
  return customId.replace("darkey_", "").replace("cerrar_", "");
}

async function handleCerrarButton(client: Client, interaction: ButtonInteraction): Promise<void> {
  const member = interaction.member as GuildMember;
  const channel = interaction.channel;

  if (!channel?.isThread()) {
    await interaction.reply({ content: "❌ No estás en un hilo de ticket.", ephemeral: true });
    return;
  }

  const thread = channel as ThreadChannel;
  const guildId = interaction.guildId!;

  await interaction.reply({ content: "🔒 Cerrando ticket en 5 segundos...", ephemeral: false });

  await sendLog(client, guildId, new EmbedBuilder()
    .setTitle("🔒 Ticket Cerrado")
    .addFields(
      { name: "Hilo", value: thread.name, inline: true },
      { name: "Cerrado por", value: `<@${interaction.user.id}>`, inline: true }
    )
    .setColor(0xed4245).setTimestamp());

  setTimeout(async () => {
    try {
      await thread.setArchived(true);
      await thread.setLocked(true);
    } catch { /* ignore */ }
  }, 5000);
}

// ─── ADDKEYS MODAL ────────────────────────────────────────────────────────────

async function handleAddkeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const modal = new ModalBuilder()
    .setCustomId("addkeys_modal")
    .setTitle("🔑 Añadir Keys al Stock");

  const input = new TextInputBuilder()
    .setCustomId("keys_input")
    .setLabel("Pega las keys (una por línea)")
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder(
      "7AHUY-3J32C\nIUI4H-R08QU\nCNAM2-OQVDT\n1OF93-WBUKY\nECGHX-ZJJ7G"
    )
    .setRequired(true)
    .setMinLength(5)
    .setMaxLength(4000);

  const row = new ActionRowBuilder<TextInputBuilder>().addComponents(input);
  modal.addComponents(row);
  await interaction.showModal(modal);
}

async function handleModal(client: Client, interaction: ModalSubmitInteraction): Promise<void> {
  if (interaction.customId !== "addkeys_modal") return;

  await interaction.deferReply({ ephemeral: true });
  const raw = interaction.fields.getTextInputValue("keys_input");
  const guildId = interaction.guildId ?? "global";

  const lines = raw.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const added = addKeys(guildId, lines);

  await interaction.editReply(
    `✅ **${added} keys** añadidas al stock.\n📊 Total disponible: **${getAvailableCount(guildId)}** | Usadas: **${getUsedCount(guildId)}**`
  );
}

// ─── KEYS MANAGEMENT ─────────────────────────────────────────────────────────

async function handleVerKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const guildId = interaction.guildId ?? "global";
  const total = getTotalCount(guildId);
  const available = getAvailableCount(guildId);
  const used = getUsedCount(guildId);
  const keys = listKeys(guildId);
  const preview = keys.filter((k) => !k.used).slice(0, 5).map((k, i) => `${i + 1}. \`${k.key}\``).join("\n");

  await interaction.editReply(
    `📊 **Stock de Keys**\n🟢 Disponibles: **${available}**\n🔴 Usadas: **${used}**\n📦 Total: **${total}**\n\n${preview || "No hay keys disponibles."}${available > 5 ? `\n...y ${available - 5} más.` : ""}`
  );
}

async function handleLimpiarKeys(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const guildId = interaction.guildId ?? "global";
  const count = getTotalCount(guildId);
  clearKeys(guildId);
  await interaction.editReply(`🗑️ **${count} keys** eliminadas del stock.`);
}

// ─── TICKET CLOSE (slash) ─────────────────────────────────────────────────────

async function handleCerrarTicket(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const channel = interaction.channel;

  if (!channel?.isThread()) {
    await interaction.editReply("❌ Este canal no es un ticket. Usa el botón dentro del ticket.");
    return;
  }

  const thread = channel as ThreadChannel;
  await interaction.editReply("🔒 Cerrando ticket en 5 segundos...");

  await sendLog(client, interaction.guildId!, new EmbedBuilder()
    .setTitle("🔒 Ticket Cerrado")
    .addFields(
      { name: "Hilo", value: thread.name, inline: true },
      { name: "Cerrado por", value: `<@${interaction.user.id}>`, inline: true }
    )
    .setColor(0xed4245).setTimestamp());

  setTimeout(async () => {
    try {
      await thread.setArchived(true);
      await thread.setLocked(true);
    } catch { /* ignore */ }
  }, 5000);
}

// ─── DEVELOPER (AI admin) ─────────────────────────────────────────────────────

async function handleDeveloper(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const orden = interaction.options.getString("orden", true);
  const guild = interaction.guild;
  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const aiResponse = await askAI(interaction.user.id, `[DEVELOPER MODE] ${orden}`, true, serverCtx);
  const parsedActions = parseAIActions(aiResponse);
  const cleanText = aiResponse.replace(/```actions[\s\S]*?```/g, "").replace(/```action[\s\S]*?```/g, "").trim();

  if (parsedActions && guild) {
    const results = await executeMultipleActions(client, guild, parsedActions.actions);
    const actionSummary = results.join("\n");
    const reply = `${cleanText ? `🤖 **IA:** ${cleanText}\n\n` : ""}**📋 Acciones ejecutadas (${results.length}):**\n${actionSummary}`;
    await interaction.editReply(reply.slice(0, 2000));
    await sendLog(client, guild.id, new EmbedBuilder()
      .setTitle("🔧 Acción Developer")
      .addFields(
        { name: "Admin", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Orden", value: orden.slice(0, 200) },
        { name: "Resultado", value: actionSummary.slice(0, 500) }
      ).setColor(0x5865f2).setTimestamp());
  } else {
    await interaction.editReply(`🤖 **IA Responde:**\n${cleanText.slice(0, 1990)}`);
  }
}

async function handleBotInteligente(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply();
  const mensaje = interaction.options.getString("mensaje", true);
  const guild = interaction.guild;
  const serverCtx = guild ? buildServerContext(guild) : undefined;
  const admin = isAdmin(interaction.member as GuildMember);
  const response = await askAI(interaction.user.id, mensaje, admin, serverCtx);
  const clean = response.replace(/```actions[\s\S]*?```/g, "").replace(/```action[\s\S]*?```/g, "").trim();
  const histLen = getHistoryLength(interaction.user.id);
  const footer = `*💬 Historial: ${Math.floor(histLen / 2)} msgs | /limpiar_historial para resetear*`;
  await interaction.editReply(`🤖 ${clean.slice(0, 1950)}\n\n${footer}`);
}

async function handleLimpiarHistorial(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  clearHistory(interaction.user.id);
  await interaction.reply({ content: "🗑️ Historial de IA borrado.", ephemeral: true });
}

// ─── MODERATION ───────────────────────────────────────────────────────────────

async function handleBan(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const user = interaction.options.getUser("usuario", true);
  const razon = interaction.options.getString("razon") ?? "Sin razón";
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  await guild.bans.create(user.id, { reason: razon });
  await interaction.editReply(`✅ **${user.tag}** baneado.`);
  await sendLog(client, guild.id, new EmbedBuilder().setTitle("🔨 Ban")
    .addFields({ name: "Usuario", value: `<@${user.id}>`, inline: true }, { name: "Mod", value: `<@${interaction.user.id}>`, inline: true }, { name: "Razón", value: razon })
    .setColor(0xed4245).setTimestamp());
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
  await interaction.editReply(`✅ **${user.tag}** expulsado.`);
  await sendLog(client, guild.id, new EmbedBuilder().setTitle("👢 Kick")
    .addFields({ name: "Usuario", value: `<@${user.id}>`, inline: true }, { name: "Mod", value: `<@${interaction.user.id}>`, inline: true }, { name: "Razón", value: razon })
    .setColor(0xfee75c).setTimestamp());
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
  const total = addWarning(guild.id, user.id);
  try { await user.send(`⚠️ Advertencia en **${guild.name}**\nRazón: ${razon}\nTotal: ${total}`); } catch { /* DMs off */ }
  await interaction.editReply(`⚠️ **${user.tag}** advertido. Total: **${total}**`);
}

async function handlePurge(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const n = Math.min(100, Math.max(1, interaction.options.getInteger("cantidad", true)));
  const ch = interaction.channel as TextChannel | null;
  if (!ch || !("bulkDelete" in ch)) { await interaction.editReply("❌ Canal no válido."); return; }
  const deleted = await ch.bulkDelete(n, true);
  await interaction.editReply(`🗑️ **${deleted.size}** mensajes eliminados.`);
}

// ─── SERVER MANAGEMENT ────────────────────────────────────────────────────────

async function handleAnuncio(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const mensaje = interaction.options.getString("mensaje", true);
  const titulo = interaction.options.getString("titulo") ?? "📢 Anuncio";
  const canalOpc = interaction.options.getChannel("canal");
  const target = (canalOpc ?? interaction.channel) as TextChannel;
  const embed = new EmbedBuilder().setTitle(titulo).setDescription(mensaje).setColor(0xfee75c).setTimestamp();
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
  await interaction.editReply(`✅ Bienvenida configurada en <#${canal.id}>`);
}

async function handleConfigLogs(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const canal = interaction.options.getChannel("canal", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  setConfig(guild.id, { logsChannelId: canal.id });
  await interaction.editReply(`✅ Logs configurados en <#${canal.id}>`);
}

async function handleCrearCategoria(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  const cat = await guild.channels.create({ name: nombre, type: ChannelType.GuildCategory });
  await interaction.editReply(`✅ Categoría **${cat.name}** creada (ID: \`${cat.id}\`)`);
}

async function handleCrearCanal(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const nombre = interaction.options.getString("nombre", true);
  const tipo = interaction.options.getString("tipo") ?? "texto";
  const categoriaInput = interaction.options.getString("categoria");
  const guild = interaction.guild;
  if (!guild) { await interaction.editReply("❌ Solo en servidores."); return; }
  let parentId: string | undefined;
  if (categoriaInput) {
    const cat = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && (c.id === categoriaInput || c.name.toLowerCase() === categoriaInput.toLowerCase()));
    parentId = cat?.id;
  }
  let chType: ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildAnnouncement = ChannelType.GuildText;
  if (tipo === "voz") chType = ChannelType.GuildVoice;
  if (tipo === "anuncio") chType = ChannelType.GuildAnnouncement;
  const canal = await guild.channels.create({ name: nombre, type: chType, parent: parentId });
  await interaction.editReply(`✅ Canal **${canal.name}** creado`);
}

async function handleInfoServidor(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const guild = interaction.guild;
  if (!guild) { await interaction.reply({ content: "❌ Solo en servidores.", ephemeral: true }); return; }
  await guild.fetch();
  const embed = new EmbedBuilder()
    .setTitle(`📊 ${guild.name}`).setThumbnail(guild.iconURL())
    .addFields(
      { name: "👑 Dueño", value: `<@${guild.ownerId}>`, inline: true },
      { name: "👥 Miembros", value: `${guild.memberCount}`, inline: true },
      { name: "📁 Canales", value: `${guild.channels.cache.size}`, inline: true },
      { name: "🎭 Roles", value: `${guild.roles.cache.size}`, inline: true },
      { name: "📅 Creado", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "🚀 Boosts", value: `${guild.premiumSubscriptionCount ?? 0}`, inline: true }
    ).setColor(0x5865f2).setTimestamp();
  await interaction.reply({ embeds: [embed] });
}

async function handleInfoUsuario(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const user = interaction.options.getUser("usuario") ?? interaction.user;
  const guild = interaction.guild;
  const member = guild?.members.cache.get(user.id);
  const warns = guild ? getWarnings(guild.id, user.id) : 0;
  const embed = new EmbedBuilder()
    .setTitle(`👤 ${user.tag}`).setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: "🆔 ID", value: user.id, inline: true },
      { name: "📅 Cuenta creada", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "⚠️ Advertencias", value: `${warns}`, inline: true }
    ).setColor(0x57f287).setTimestamp();
  if (member) {
    embed.addFields(
      { name: "📥 Se unió", value: member.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>` : "?", inline: true },
      { name: "🎭 Roles", value: member.roles.cache.filter((r) => r.id !== guild?.roles.everyone.id).map((r) => `<@&${r.id}>`).join(", ") || "Ninguno" }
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
  const embed = new EmbedBuilder().setTitle(titulo).setDescription(descripcion).setColor(isNaN(color) ? 0x5865f2 : color).setTimestamp();
  const ch = interaction.channel as TextChannel | null;
  if (!ch) { await interaction.editReply("❌ Canal no válido."); return; }
  await ch.send({ embeds: [embed] });
  await interaction.editReply("✅ Embed enviado.");
}

async function handleSlowmode(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const s = interaction.options.getInteger("segundos", true);
  const ch = interaction.channel as TextChannel | null;
  if (!ch || !("setRateLimitPerUser" in ch)) { await interaction.editReply("❌ Canal no válido."); return; }
  await ch.setRateLimitPerUser(s);
  await interaction.editReply(s === 0 ? "✅ Modo lento desactivado." : `✅ Modo lento: **${s}s**.`);
}

async function handleSorteo(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const premio = interaction.options.getString("premio", true);
  const minutos = interaction.options.getInteger("minutos", true);
  const numGanadores = interaction.options.getInteger("ganadores") ?? 1;
  const ch = interaction.channel as TextChannel;
  const endTime = Math.floor((Date.now() + minutos * 60 * 1000) / 1000);
  const embed = new EmbedBuilder().setTitle("🎉 ¡SORTEO!")
    .setDescription(`**Premio:** ${premio}\n\nReacciona con 🎉 para participar!\n\n**Termina:** <t:${endTime}:R>\n**Ganadores:** ${numGanadores}`)
    .setColor(0xfee75c).setTimestamp(new Date(endTime * 1000));
  const msg = await ch.send({ embeds: [embed] });
  await msg.react("🎉");
  await interaction.reply({ content: "✅ Sorteo iniciado!", ephemeral: true });
  setTimeout(async () => {
    try {
      const fresh = await ch.messages.fetch(msg.id);
      const reactions = fresh.reactions.cache.get("🎉");
      if (!reactions) { await ch.send("😢 No hubo reacciones."); return; }
      const users = await reactions.users.fetch();
      const pool = [...users.filter((u) => !u.bot).values()];
      if (!pool.length) { await ch.send("😢 No hubo participantes."); return; }
      const winners: typeof pool = [];
      const copy = [...pool];
      for (let i = 0; i < Math.min(numGanadores, copy.length); i++) {
        const idx = Math.floor(Math.random() * copy.length);
        winners.push(copy.splice(idx, 1)[0]!);
      }
      await ch.send(`🎉 **¡${winners.map((w) => `<@${w.id}>`).join(", ")}** ganaron: **${premio}**!`);
    } catch (err) { logger.error({ err }, "Sorteo error"); }
  }, minutos * 60 * 1000);
}

async function handlePoll(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const pregunta = interaction.options.getString("pregunta", true);
  const opcionesRaw = interaction.options.getString("opciones");
  const ch = interaction.channel as TextChannel;
  const numberEmojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟"];
  let desc: string; let emojis: string[];
  if (opcionesRaw) {
    const opts = opcionesRaw.split("|").map((o) => o.trim()).filter(Boolean).slice(0, 10);
    emojis = numberEmojis.slice(0, opts.length);
    desc = opts.map((o, i) => `${emojis[i]} ${o}`).join("\n");
  } else { emojis = ["✅","❌"]; desc = "✅ Sí\n❌ No"; }
  const embed = new EmbedBuilder().setTitle(`📊 ${pregunta}`).setDescription(desc).setColor(0x5865f2).setTimestamp();
  const msg = await ch.send({ embeds: [embed] });
  for (const e of emojis) await msg.react(e);
  await interaction.reply({ content: "✅ Encuesta creada!", ephemeral: true });
}

async function handleRecordatorio(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const mensaje = interaction.options.getString("mensaje", true);
  const minutos = interaction.options.getInteger("minutos", true);
  await interaction.reply(`⏰ Te recordaré en **${minutos} min**: *${mensaje}*`);
  setTimeout(async () => {
    try { await interaction.user.send(`⏰ **Recordatorio:** ${mensaje}`); }
    catch { const ch = interaction.channel as TextChannel | null; if (ch) await ch.send(`⏰ <@${interaction.user.id}> **Recordatorio:** ${mensaje}`); }
  }, minutos * 60 * 1000);
}

async function handleAyuda(client: Client, interaction: ChatInputCommandInteraction): Promise<void> {
  const embed = new EmbedBuilder()
    .setTitle("🤖 Comandos del Bot")
    .setDescription("Bot ultra-potente con IA integrada")
    .addFields(
      { name: "🧠 Inteligencia Artificial", value: "`/developer` `/bot_inteligente` `/limpiar_historial`" },
      { name: "🎫 Panel & Tickets", value: "`/panel_inteligente` — crea el panel con menú\n`/cerrar_ticket` — cierra el ticket actual" },
      { name: "🔑 Keys", value: "`/addkeys` — añadir keys (formulario multi-línea)\n`/ver_keys` `/limpiar_keys`" },
      { name: "⚙️ Configuración", value: "`/config_bienvenida` `/config_logs` `/crear_categoria` `/crear_canal`" },
      { name: "🔨 Moderación", value: "`/ban` `/kick` `/mute` `/unmute` `/warn` `/purge`" },
      { name: "🎉 Utilidades", value: "`/sorteo` `/poll` `/embed` `/slowmode` `/anuncio` `/recordatorio`\n`/info_servidor` `/info_usuario` `/dar_rol` `/quitar_rol`" }
    )
    .setColor(0x5865f2).setTimestamp().setFooter({ text: "Bot con IA • Tu servidor, tus reglas" });
  await interaction.reply({ embeds: [embed] });
}
