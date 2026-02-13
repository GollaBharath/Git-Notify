const config = require("./config");

/**
 * Posts a message payload to the configured Discord webhook.
 *
 * @param {Object} payload - Discord webhook JSON body (content, embeds, etc.)
 * @returns {Promise<boolean>} true on success
 */
async function sendDiscordNotification(payload) {
    const MAX_RETRIES = 1;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
            const res = await fetch(config.discordWebhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            // Discord returns 204 No Content on success (when wait=false, default)
            // or 200 with message object when wait=true
            if (res.ok || res.status === 204) {
                console.log("✅  Discord notification sent successfully");
                return true;
            }

            // Rate-limited — wait and retry
            if (res.status === 429) {
                const body = await res.json().catch(() => ({}));
                const retryAfter = (body.retry_after || 1) * 1000;
                console.warn(`⏳  Rate-limited by Discord. Retrying in ${retryAfter}ms…`);
                await sleep(retryAfter);
                continue;
            }

            const errorText = await res.text().catch(() => "");
            console.error(`❌  Discord responded ${res.status}: ${errorText}`);
        } catch (err) {
            console.error(`❌  Failed to reach Discord (attempt ${attempt + 1}):`, err.message);
        }
    }

    return false;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { sendDiscordNotification };
