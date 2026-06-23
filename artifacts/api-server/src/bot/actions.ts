import { Client, Guild, ChannelType, EmbedBuilder } from "discord.js";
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

  try {
    switch (action) {
      case "create_category": {
        const name = String(params["name"] ?? "Nueva Categoría");
        const cat = await guild.channels.create({ name, type: ChannelType.GuildCategory });
        return `Categoría "${cat.name}" creada (ID: ${cat.id})`;
      }

      case "create_channel": {
        const name = String(params["name"] ?? "nuevo-canal");
        const isVoice = String(params["type"] ?? "text") === "voice";
        const parentId = params["parent_id"] ? String(params["parent_id"]) : undefined;
        const ch = await guild.channels.create({
          name,
          type: isVoice ? ChannelType.GuildVoice : ChannelType.GuildText,
          parent: parentId,
        });
        return `Canal "${ch.name}" creado (ID: ${ch.id})`;
      }

      case "send_message": {
        const channelId = String(params["channel_id"] ?? "");
        const content = String(params["content"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel || !channel.isTextBased()) return "Canal no encontrado o no es de texto.";
        await channel.send(content);
        return `Mensaje enviado a <#${channelId}>`;
      }

      case "send_embed": {
        const channelId = String(params["channel_id"] ?? "");
        const title = String(params["title"] ?? "Mensaje");
        const description = String(params["description"] ?? "");
        const channel = guild.channels.cache.get(channelId);
        if (!channel || !channel.isTextBased()) return "Canal no encontrado.";
        const embed = new EmbedBuilder()
          .setTitle(title)
          .setDescription(description)
          .setColor(0x5865f2)
          .setTimestamp();
        await channel.send({ embeds: [embed] });
        return `Embed enviado a <#${channelId}>`;
      }

      case "ban_user": {
        const userId = String(params["user_id"] ?? "");
        const reason = String(params["reason"] ?? "Baneado por IA");
        await guild.bans.create(userId, { reason });
        return `Usuario ${userId} baneado.`;
      }

      case "kick_user": {
        const userId = String(params["user_id"] ?? "");
        const reason = String(params["reason"] ?? "Expulsado por IA");
        const member = guild.members.cache.get(userId);
        if (!member) return "Usuario no encontrado en el servidor.";
        await member.kick(reason);
        return `Usuario ${userId} expulsado.`;
      }

      case "mute_user": {
        const userId = String(params["user_id"] ?? "");
        const minutes = Number(params["minutes"] ?? 10);
        const reason = String(params["reason"] ?? "Silenciado por IA");
        const member = guild.members.cache.get(userId);
        if (!member) return "Usuario no encontrado.";
        await member.timeout(minutes * 60 * 1000, reason);
        return `Usuario ${userId} silenciado por ${minutes} minutos.`;
      }

      case "create_role": {
        const name = String(params["name"] ?? "Nuevo Rol");
        const color = String(params["color"] ?? "#99aab5");
        const role = await guild.roles.create({ name, color: color as `#${string}` });
        return `Rol "${role.name}" creado (ID: ${role.id})`;
      }

      case "assign_role": {
        const userId = String(params["user_id"] ?? "");
        const roleId = String(params["role_id"] ?? "");
        const member = guild.members.cache.get(userId);
        if (!member) return "Usuario no encontrado.";
        await member.roles.add(roleId);
        return `Rol ${roleId} asignado al usuario ${userId}.`;
      }

      case "set_slowmode": {
        const channelId = String(params["channel_id"] ?? "");
        const seconds = Number(params["seconds"] ?? 0);
        const channel = guild.channels.cache.get(channelId);
        if (!channel || !channel.isTextBased()) return "Canal no encontrado.";
        await (channel as any).setRateLimitPerUser(seconds);
        return `Modo lento de ${seconds}s aplicado en <#${channelId}>`;
      }

      default:
        return `Acción desconocida: ${action}`;
    }
  } catch (err) {
    logger.error({ err, action }, "Error executing action");
    return `Error ejecutando acción: ${String(err)}`;
  }
}
