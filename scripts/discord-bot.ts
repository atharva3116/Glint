import { startGlintDiscordBot } from '@/lib/gateway/discord-bot';

startGlintDiscordBot().catch((err) => {
  console.error('[GLINT Discord Bot] Startup error:', err);
  process.exit(1);
});
