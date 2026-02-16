require("dotenv").config();

const config = {
	port: parseInt(process.env.PORT, 10) || 3000,
	discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL,
	discordPrWebhookUrl: process.env.DISCORD_PR_WEBHOOK_URL,
	webhookSecret: process.env.WEBHOOK_SECRET || "",
	prRepoNames: (process.env.PR_REPO_NAMES || "").split(",").filter(Boolean),
};

// ── Validate required config ────────────────────────────
if (!config.discordWebhookUrl) {
	console.error("❌  DISCORD_WEBHOOK_URL is required. See .env.example");
	process.exit(1);
}

module.exports = config;
