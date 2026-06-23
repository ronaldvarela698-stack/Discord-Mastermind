import {
  Client,
  Guild,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
  NewsChannel,
} from "discord.js";
import { logger } from "../lib/logger";

interface ActionPayload {
  action: string;
  params: Record<string, unknown>;
}

export async function executeAction(
  client: Client,
  guild: Guild,
  payload: ActionPayload
): Promise<string> {
  const { action, params } = payload;
  logger.info({ action, params }, "Executing bot action");

  try {
    switch (action) {
      case "create_category": {
        const name = String(params["name"] ?? "Nueva Categoría");
        const position = params["position"] !== undefined ? Number(params["position"]) : undefined;
        const cat = await guild.channels.create({
          name,
          type: ChannelType.GuildCategory,
          position,
        });
        return `✅ Categoría **${cat.name}** creada (ID: \`${cat.id}\`)`;
      }

      case "create_channel": {
        const name = String(params["name"] ?? "nuevo-canal");
        const type = String(params["type"] ?? "text");
        const parentId = params["parent_id"] ? String(params["parent_id"]) : undefined;
        const topic = params["topic"] ? String(params["topic"]) : undefined;
        const nsfw = Boolean(params["nsfw"] ?? false);

        let channelType = ChannelType.GuildText;
        if (type === "voice") channelType = ChannelType.GuildVoice;
        if (type === "announcement") channelType = ChannelType.GuildAnnouncement;

        const ch = await guild.channels.create({
          name,
          type: channelType,
          parent: parentId,
          topic,
          nsfw: channelType === ChannelType.GuildText ? nsfw : undefined,
        });
        return `✅ Canal **${ch.name}** creado (ID: \`${ch.id}\`)`;
      }

      case "delete_channel": {
        const channelId = String(params["channel_id"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel) return `❌ Canal \`${channelId}\` no encontrado.`;
        const name = channel.name;
        await channel.delete();
        return `✅ Canal **${name}** eliminado.`;
      }

      case "send_message": {
        const channelId = String(params["channel_id"] ?? "");
        const content = String(params["content"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) return `❌ Canal \`${channelId}\` no encontrado o no es de texto.`;
        await channel.send(content);
        return `✅ Mensaje enviado a <#${channelId}>`;
      }

      case "send_embed": {
        const channelId = String(params["channel_id"] ?? "");
        const title = String(params["title"] ?? "Mensaje");
        const description = String(params["description"] ?? "");
        const colorHex = params["color"] ? String(params["color"]) : "#5865F2";
        const footer = params["footer"] ? String(params["footer"]) : undefined;
        const fields = Array.isArray(params["fields"])
          ? (params["fields"] as { name: string; value: string }[])
          : [];

        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) return `❌ Canal \`${channelId}\` no encontrado.`;

        const color = parseInt(colorHex.replace("#", ""), 16);
        const embed = new EmbedBuilder()
          .setTitle(title)
          .setDescription(description)
          .setColor(isNaN(color) ? 0x5865f2 : color)
          .setTimestamp();

        if (footer) embed.setFooter({ text: footer });
        if (fields.length > 0) embed.addFields(fields);

        await channel.send({ embeds: [embed] });
        return `✅ Embed enviado a <#${channelId}>`;
      }

      case "ban_user": {
        const userId = String(params["user_id"] ?? "");
        const reason = String(params["reason"] ?? "Baneado por el administrador");
        const deleteDays = Number(params["delete_days"] ?? 0);
        await guild.bans.create(userId, { reason, deleteMessageDays: deleteDays as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 });
        return `✅ Usuario <@${userId}> baneado. Razón: ${reason}`;
      }

      case "kick_user": {
        const userId = String(params["user_id"] ?? "");
        const reason = String(params["reason"] ?? "Expulsado por el administrador");
        const member = guild.members.cache.get(userId);
        if (!member) return `❌ Usuario \`${userId}\` no encontrado en el servidor.`;
        await member.kick(reason);
        return `✅ Usuario <@${userId}> expulsado. Razón: ${reason}`;
      }

      case "mute_user": {
        const userId = String(params["user_id"] ?? "");
        const minutes = Number(params["minutes"] ?? 10);
        const reason = String(params["reason"] ?? "Silenciado por el administrador");
        const member = guild.members.cache.get(userId);
        if (!member) return `❌ Usuario \`${userId}\` no encontrado.`;
        await member.timeout(minutes * 60 * 1000, reason);
        return `✅ Usuario <@${userId}> silenciado por **${minutes} min**. Razón: ${reason}`;
      }

      case "unmute_user": {
        const userId = String(params["user_id"] ?? "");
        const member = guild.members.cache.get(userId);
        if (!member) return `❌ Usuario \`${userId}\` no encontrado.`;
        await member.timeout(null);
        return `✅ Usuario <@${userId}> desmutado.`;
      }

      case "create_role": {
        const name = String(params["name"] ?? "Nuevo Rol");
        const colorHex = params["color"] ? String(params["color"]) : undefined;
        const hoist = Boolean(params["hoist"] ?? false);
        const mentionable = Boolean(params["mentionable"] ?? false);
        const role = await guild.roles.create({
          name,
          color: colorHex as `#${string}` | undefined,
          hoist,
          mentionable,
        });
        return `✅ Rol **${role.name}** creado (ID: \`${role.id}\`)`;
      }

      case "delete_role": {
        const roleId = String(params["role_id"] ?? "");
        const role = guild.roles.cache.get(roleId);
        if (!role) return `❌ Rol \`${roleId}\` no encontrado.`;
        const name = role.name;
        await role.delete();
        return `✅ Rol **${name}** eliminado.`;
      }

      case "assign_role": {
        const userId = String(params["user_id"] ?? "");
        const roleId = String(params["role_id"] ?? "");
        const member = guild.members.cache.get(userId);
        if (!member) return `❌ Usuario \`${userId}\` no encontrado.`;
        await member.roles.add(roleId);
        return `✅ Rol <@&${roleId}> asignado a <@${userId}>`;
      }

      case "remove_role": {
        const userId = String(params["user_id"] ?? "");
        const roleId = String(params["role_id"] ?? "");
        const member = guild.members.cache.get(userId);
        if (!member) return `❌ Usuario \`${userId}\` no encontrado.`;
        await member.roles.remove(roleId);
        return `✅ Rol <@&${roleId}> quitado a <@${userId}>`;
      }

      case "set_slowmode": {
        const channelId = String(params["channel_id"] ?? "");
        const seconds = Number(params["seconds"] ?? 0);
        const channel = guild.channels.cache.get(channelId);
        if (!channel || !(channel instanceof TextChannel)) return `❌ Canal \`${channelId}\` no encontrado.`;
        await channel.setRateLimitPerUser(seconds);
        return `✅ Modo lento de **${seconds}s** en <#${channelId}>`;
      }

      case "rename_channel": {
        const channelId = String(params["channel_id"] ?? "");
        const name = String(params["name"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel) return `❌ Canal \`${channelId}\` no encontrado.`;
        await channel.setName(name);
        return `✅ Canal renombrado a **${name}**`;
      }

      case "set_channel_topic": {
        const channelId = String(params["channel_id"] ?? "");
        const topic = String(params["topic"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel || !(channel instanceof TextChannel || channel instanceof NewsChannel)) {
          return `❌ Canal \`${channelId}\` no válido.`;
        }
        await channel.setTopic(topic);
        return `✅ Tema del canal actualizado.`;
      }

      case "pin_message": {
        const channelId = String(params["channel_id"] ?? "");
        const messageId = String(params["message_id"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isTextBased()) return `❌ Canal no válido.`;
        const message = await channel.messages.fetch(messageId);
        await message.pin();
        return `✅ Mensaje fijado en <#${channelId}>`;
      }

      case "set_server_name": {
        const name = String(params["name"] ?? "");
        await guild.setName(name);
        return `✅ Nombre del servidor cambiado a **${name}**`;
      }

      default:
        return `⚠️ Acción desconocida: \`${action}\``;
    }
  } catch (err) {
    logger.error({ err, action }, "Error executing action");
    const msg = err instanceof Error ? err.message : String(err);
    return `❌ Error en \`${action}\`: ${msg}`;
  }
}

export async function executeMultipleActions(
  client: Client,
  guild: Guild,
  actions: Array<{ action: string; params: Record<string, unknown> }>
): Promise<string[]> {
  const results: string[] = [];
  for (const action of actions) {
    const result = await executeAction(client, guild, action);
    results.push(result);
  }
  return results;
}
