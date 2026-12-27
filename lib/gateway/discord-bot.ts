import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  type Attachment,
  type ChatInputCommandInteraction,
  type Message,
} from 'discord.js';
import {
  createNeedMoreContextFallback,
  isAllowedDiscordCdnUrl,
  normalizeInput,
  type GlintStandardPayload,
} from '@/lib/gateway/normalize';
import { analyzeGatewayInput } from '@/lib/gateway/analyze-text';

export const GLINT_EMBED_TITLE = 'GLINT Analysis';
export const GLINT_NEON_MINT = 0x00ff85;

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_ATTACHMENT_BYTES = 6 * 1024 * 1024;

function truncateField(text: string, max = 1020): string {
  const cleaned = text.trim();
  if (!cleaned) return '—';
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function getAnalyzeApiUrl(): string {
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const base =
    process.env.GLINT_API_BASE_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000');
  return `${base.replace(/\/+$/, '')}/api/analyze`;
}

function pickImageAttachment(attachments: Iterable<Attachment>): Attachment | null {
  for (const att of attachments) {
    const contentType = (att.contentType || '').split(';')[0].trim().toLowerCase();
    const isImageMime = ALLOWED_IMAGE_MIMES.has(contentType);
    const isImageExt = /\.(png|jpe?g|webp|gif)(?:\?|$)/i.test(att.name || att.url || '');
    if (isImageMime || isImageExt) {
      return att;
    }
  }
  return null;
}

/**
 * Builds the Neon Mint (#00FF85) "GLINT Analysis" Discord Embed.
 */
export function buildGlintEmbed(
  data: GlintStandardPayload,
  options?: { shadowLink?: string; fallbackUsed?: boolean }
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(GLINT_EMBED_TITLE)
    .setColor(GLINT_NEON_MINT)
    .addFields(
      { name: 'Contact', value: truncateField(data.person, 256), inline: true },
      { name: 'Role / Company', value: truncateField(`${data.role} · ${data.company}`, 256), inline: true },
      { name: 'Priority', value: `P${data.priority} / 5`, inline: true },
      { name: 'Intent', value: truncateField(data.intent, 512), inline: false },
      { name: 'Suggested Reply', value: truncateField(data.suggested_reply, 1020), inline: false }
    )
    .setFooter({
      text: options?.fallbackUsed
        ? 'GLINT Social Radar · Need more context'
        : 'GLINT Social Radar · Discord Gateway',
    })
    .setTimestamp();

  if (options?.shadowLink) {
    embed.addFields({
      name: 'Shadow Link',
      value: truncateField(options.shadowLink, 256),
      inline: false,
    });
  }

  return embed;
}

async function analyzeDiscordAttachment(attachment: Attachment): Promise<{
  normalized: GlintStandardPayload;
  shadowLink?: string;
  fallbackUsed: boolean;
}> {
  if (!isAllowedDiscordCdnUrl(attachment.url)) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  if (attachment.size > MAX_ATTACHMENT_BYTES) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  const res = await fetch(attachment.url);
  if (!res.ok) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  const mime = (attachment.contentType || res.headers.get('content-type') || 'image/png')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength === 0 || buf.byteLength > MAX_ATTACHMENT_BYTES) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
  const analyzeRes = await fetch(getAnalyzeApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: dataUrl, mimeType: mime }),
  });

  if (!analyzeRes.ok) {
    return {
      normalized: createNeedMoreContextFallback('discord'),
      fallbackUsed: true,
    };
  }

  const rawAnalysis = (await analyzeRes.json()) as Record<string, unknown>;
  const normalized = normalizeInput(
    {
      kind: 'discord',
      content: '',
      attachmentUrl: attachment.url,
      attachmentMimeType: mime,
    },
    rawAnalysis
  );
  const shadowLink =
    typeof rawAnalysis.shadow_link === 'string' && rawAnalysis.shadow_link.trim()
      ? rawAnalysis.shadow_link.trim()
      : undefined;

  return {
    normalized,
    shadowLink,
    fallbackUsed:
      Boolean(rawAnalysis.fallback_used) ||
      normalized.intent.toLowerCase().includes('need more context'),
  };
}

/**
 * Handles the `/glint` slash command interaction.
 */
export async function handleGlintSlashCommand(
  interaction: ChatInputCommandInteraction
): Promise<void> {
  await interaction.deferReply();

  try {
    const messageText = interaction.options.getString('message')?.trim() || '';
    const screenshot = interaction.options.getAttachment('screenshot');

    if (screenshot) {
      const outcome = await analyzeDiscordAttachment(screenshot);
      await interaction.editReply({
        embeds: [
          buildGlintEmbed(outcome.normalized, {
            shadowLink: outcome.shadowLink,
            fallbackUsed: outcome.fallbackUsed,
          }),
        ],
      });
      return;
    }

    if (!messageText) {
      const fallback = createNeedMoreContextFallback('discord', {
        person: interaction.user.username,
      });
      await interaction.editReply({
        embeds: [buildGlintEmbed(fallback, { fallbackUsed: true })],
      });
      return;
    }

    const result = await analyzeGatewayInput(
      {
        kind: 'discord',
        content: messageText,
        authorName: interaction.user.username,
      },
      `Author: ${interaction.user.username}\n\n${messageText}`
    );

    await interaction.editReply({
      embeds: [buildGlintEmbed(result.payload, { fallbackUsed: result.fallback_used })],
    });
  } catch (err) {
    console.warn('[GLINT Discord Bot] Slash command fallback:', err);
    const fallback = createNeedMoreContextFallback('discord', {
      person: interaction.user.username,
    });
    await interaction.editReply({
      embeds: [buildGlintEmbed(fallback, { fallbackUsed: true })],
    });
  }
}

/**
 * Handles DMs, `/glint` / `!glint` text commands, and screenshot shares in channels.
 */
export async function handleDiscordMessage(message: Message): Promise<void> {
  if (message.author.bot) return;

  const isDm = !message.guild;
  const trimmed = message.content.trim();
  const isGlintCommand = /^[/!]glint\b/i.test(trimmed);
  const imageAttachment = pickImageAttachment(message.attachments.values());

  if (!isDm && !isGlintCommand && !imageAttachment) {
    return;
  }

  try {
    if (imageAttachment) {
      const outcome = await analyzeDiscordAttachment(imageAttachment);
      await message.reply({
        embeds: [
          buildGlintEmbed(outcome.normalized, {
            shadowLink: outcome.shadowLink,
            fallbackUsed: outcome.fallbackUsed,
          }),
        ],
      });
      return;
    }

    const cleanedText = trimmed.replace(/^[/!]glint\s*/i, '').trim();
    const channelName =
      'name' in message.channel && typeof message.channel.name === 'string'
        ? message.channel.name
        : 'DM';

    const result = await analyzeGatewayInput(
      {
        kind: 'discord',
        content: cleanedText,
        authorName: message.author.username,
        channelName,
      },
      `Author: ${message.author.username}\nChannel: #${channelName}\n\n${cleanedText}`
    );

    await message.reply({
      embeds: [buildGlintEmbed(result.payload, { fallbackUsed: result.fallback_used })],
    });
  } catch (err) {
    console.warn('[GLINT Discord Bot] Message handler fallback:', err);
    const fallback = createNeedMoreContextFallback('discord', {
      person: message.author.username,
    });
    await message.reply({
      embeds: [buildGlintEmbed(fallback, { fallbackUsed: true })],
    });
  }
}

/**
 * Registers the `/glint` application slash command with Discord.
 */
export async function registerGlintSlashCommand(
  token: string,
  clientId: string
): Promise<void> {
  const command = new SlashCommandBuilder()
    .setName('glint')
    .setDescription('Analyze a career message or screenshot with GLINT Social Radar.')
    .addStringOption((opt) =>
      opt
        .setName('message')
        .setDescription('Message text to summarize and draft a reply for')
        .setRequired(false)
    )
    .addAttachmentOption((opt) =>
      opt
        .setName('screenshot')
        .setDescription('Screenshot of a LinkedIn, Gmail, or Discord thread')
        .setRequired(false)
    );

  const rest = new REST({ version: '10' }).setToken(token);
  await rest.put(Routes.applicationCommands(clientId), {
    body: [command.toJSON()],
  });
}

/**
 * Creates a configured discord.js Client with command, DM, and screenshot listeners attached.
 */
export function createGlintDiscordClient(): Client {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message],
  });

  client.on(Events.InteractionCreate, (interaction) => {
    if (interaction.isChatInputCommand() && interaction.commandName === 'glint') {
      void handleGlintSlashCommand(interaction);
    }
  });

  client.on(Events.MessageCreate, (message) => {
    void handleDiscordMessage(message);
  });

  return client;
}

/**
 * Boots the GLINT Discord bot using DISCORD_BOT_TOKEN from the environment.
 */
export async function startGlintDiscordBot(): Promise<Client> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) {
    throw new Error('DISCORD_BOT_TOKEN is not set in the environment.');
  }

  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  if (clientId) {
    await registerGlintSlashCommand(token, clientId);
  }

  const client = createGlintDiscordClient();
  client.once(Events.ClientReady, (readyClient) => {
    console.log(`[GLINT Discord Bot] Online as ${readyClient.user.tag}`);
  });
  await client.login(token);
  return client;
}
