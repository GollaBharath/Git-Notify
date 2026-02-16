const crypto = require("crypto");
const config = require("../config");
const { formatPREvent } = require("../formatter");
const { sendDiscordNotification } = require("../discord");

/**
 * Verifies the GitHub HMAC-SHA256 signature.
 * GitHub sends it as: X-Hub-Signature-256: sha256=<hex>
 */
function verifySignature(payload, signatureHeader) {
	if (!config.webhookSecret) return true; // skip if no secret configured

	if (!signatureHeader) {
		console.warn("⚠️  No X-Hub-Signature-256 header present");
		return false;
	}

	const expected =
		"sha256=" +
		crypto
			.createHmac("sha256", config.webhookSecret)
			.update(payload, "utf-8")
			.digest("hex");

	return crypto.timingSafeEqual(
		Buffer.from(expected),
		Buffer.from(signatureHeader),
	);
}

/**
 * Express handler for POST /webhook/pr
 */
async function prHandler(req, res) {
	const event = req.headers["x-github-event"];

	// ── Ping event (sent when a webhook is first created) ──
	if (event === "ping") {
		console.log("🏓  GitHub ping received:", req.body.zen || "");
		return res.status(200).json({ message: "pong" });
	}

	// ── We only care about pull_request events ──
	if (event !== "pull_request") {
		console.log(`ℹ️  Ignoring GitHub event: ${event}`);
		return res.status(200).json({ message: `ignored event: ${event}` });
	}

	// ── Signature verification ──
	if (config.webhookSecret) {
		if (!verifySignature(req.rawBody, req.headers["x-hub-signature-256"])) {
			console.error("❌  GitHub signature verification failed");
			return res.status(401).json({ error: "invalid signature" });
		}
	}

	const body = req.body;

	// Only notify on PR opened event
	if (body.action !== "opened") {
		console.log(`ℹ️  Ignoring PR action: ${body.action}`);
		return res.status(200).json({ message: `ignored action: ${body.action}` });
	}

	const repoName = body.repository?.full_name || "unknown/repo";

	// Check if this repo is in the list of repos to notify about
	if (!config.prRepoNames.includes(repoName)) {
		console.log(`ℹ️  Repo ${repoName} not in PR_REPO_NAMES list`);
		return res.status(200).json({ message: `repo not in watch list` });
	}

	const author = body.pull_request?.user?.login || "unknown";
	const prTitle = body.pull_request?.title || "Untitled PR";
	const prUrl = body.pull_request?.html_url || "";
	const prNumber = body.pull_request?.number || 0;

	const data = {
		author,
		repoName,
		prTitle,
		prUrl,
		prNumber,
	};

	console.log(
		`🔔  GitHub PR: ${author} → ${repoName} #${prNumber} (${prTitle})`,
	);

	const payload = formatPREvent(data);
	const ok = await sendDiscordNotification(payload, config.discordPrWebhookUrl);

	return res
		.status(ok ? 200 : 502)
		.json({ message: ok ? "notification sent" : "failed to notify discord" });
}

module.exports = prHandler;
