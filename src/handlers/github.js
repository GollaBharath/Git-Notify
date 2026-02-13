const crypto = require("crypto");
const config = require("../config");
const { formatPushEvent } = require("../formatter");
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
        Buffer.from(signatureHeader)
    );
}

/**
 * Express handler for POST /webhook/github
 */
async function githubHandler(req, res) {
    const event = req.headers["x-github-event"];

    // ── Ping event (sent when a webhook is first created) ──
    if (event === "ping") {
        console.log("🏓  GitHub ping received:", req.body.zen || "");
        return res.status(200).json({ message: "pong" });
    }

    // ── We only care about push events ──
    if (event !== "push") {
        console.log(`ℹ️  Ignoring GitHub event: ${event}`);
        return res.status(200).json({ message: `ignored event: ${event}` });
    }

    // ── Signature verification ──
    if (!verifySignature(req.rawBody, req.headers["x-hub-signature-256"])) {
        console.error("❌  GitHub signature verification failed");
        return res.status(401).json({ error: "invalid signature" });
    }

    const body = req.body;

    // Ignore branch/tag deletion events (before exists, after is all zeros)
    if (body.deleted) {
        console.log(`ℹ️  Ignoring branch deletion for ref: ${body.ref}`);
        return res.status(200).json({ message: "ignored deletion" });
    }

    const branch = (body.ref || "").replace("refs/heads/", "");
    const commits = (body.commits || []).map((c) => ({
        message: c.message,
        id: c.id,
        url: c.url,
    }));

    const data = {
        repoName: body.repository?.full_name || "unknown/repo",
        branch,
        pusher: body.pusher?.name || body.sender?.login || "unknown",
        commits,
        compareUrl: body.compare || "",
        repoUrl: body.repository?.html_url || "",
        source: "github",
    };

    console.log(
        `📦  GitHub push: ${data.pusher} → ${data.repoName}#${data.branch} (${commits.length} commits)`
    );

    const payload = formatPushEvent(data);
    const ok = await sendDiscordNotification(payload);

    return res
        .status(ok ? 200 : 502)
        .json({ message: ok ? "notification sent" : "failed to notify discord" });
}

module.exports = githubHandler;
