const crypto = require("crypto");
const config = require("../config");
const { formatPushEvent } = require("../formatter");
const { sendDiscordNotification } = require("../discord");

/**
 * Verifies the Gitea HMAC-SHA256 signature.
 * Gitea sends it as: X-Gitea-Signature: <hex>
 */
function verifySignature(payload, signatureHeader) {
    if (!config.webhookSecret) return true; // skip if no secret configured

    if (!signatureHeader) {
        console.warn("⚠️  No X-Gitea-Signature header present");
        return false;
    }

    const expected = crypto
        .createHmac("sha256", config.webhookSecret)
        .update(payload, "utf-8")
        .digest("hex");

    return crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(signatureHeader)
    );
}

/**
 * Express handler for POST /webhook/gitea
 */
async function giteaHandler(req, res) {
    const event = req.headers["x-gitea-event"];

    // ── We only care about push events ──
    if (event !== "push") {
        console.log(`ℹ️  Ignoring Gitea event: ${event}`);
        return res.status(200).json({ message: `ignored event: ${event}` });
    }

    // ── Signature verification ──
    if (!verifySignature(req.rawBody, req.headers["x-gitea-signature"])) {
        console.error("❌  Gitea signature verification failed");
        return res.status(401).json({ error: "invalid signature" });
    }

    const body = req.body;

    // Ignore branch/tag deletion events
    if (body.after === "0000000000000000000000000000000000000000") {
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
        pusher:
            body.pusher?.full_name ||
            body.pusher?.login ||
            body.pusher?.username ||
            body.sender?.login ||
            "unknown",
        commits,
        compareUrl: body.compare_url || "",
        repoUrl: body.repository?.html_url || "",
        source: "gitea",
    };

    console.log(
        `📦  Gitea push: ${data.pusher} → ${data.repoName}#${data.branch} (${commits.length} commits)`
    );

    const payload = formatPushEvent(data);
    const ok = await sendDiscordNotification(payload);

    return res
        .status(ok ? 200 : 502)
        .json({ message: ok ? "notification sent" : "failed to notify discord" });
}

module.exports = giteaHandler;
