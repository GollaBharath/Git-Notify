/**
 * Formats a normalized push event into a Discord webhook payload.
 *
 * @param {Object} data
 * @param {string} data.repoName    - e.g. "org/repo"
 * @param {string} data.branch      - e.g. "main"
 * @param {string} data.pusher      - display name of who pushed
 * @param {string} data.compareUrl  - link to the diff
 * @param {string} data.repoUrl     - link to the repo
 * @param {string} data.source      - "github" | "gitea"
 * @param {Array}  data.commits     - [{ message, id, url }]
 * @returns {Object} Discord webhook JSON body
 */
function formatPushEvent(data) {
	const { repoName, branch, pusher, commits, compareUrl, repoUrl, source } =
		data;

	const MAX_COMMITS = 10;
	const shown = commits.slice(0, MAX_COMMITS);
	const extra = commits.length - shown.length;

	const commitLines = shown
		.map((c) => {
			const short = c.id.substring(0, 7);
			const msg = c.message.split("\n")[0]; // first line only
			return c.url ? `[\`${short}\`](${c.url}) ${msg}` : `\`${short}\` ${msg}`;
		})
		.join("\n");

	const commitValue =
		commitLines + (extra > 0 ? `\n_…and ${extra} more commit(s)_` : "");

	const sourceEmoji = source === "github" ? "🐙" : "🍵";
	const color = source === "github" ? 0x238636 : 0x609926; // green shades

	const embed = {
		title: `${sourceEmoji} New push to ${repoName}`,
		url: compareUrl || repoUrl,
		color,
		description: `**${pusher}** pushed to \`${branch}\``,
		fields: [
			{
				name: `Commits (${commits.length})`,
				value: commitValue || "_no commits_",
			},
		],
		footer: {
			text: `Source: ${source} • Branch: ${branch}`,
		},
		timestamp: new Date().toISOString(),
	};

	return {
		content: `@everyone 🚨 **Pull your code!** New push to **${repoName}** on \`${branch}\` by **${pusher}**`,
		embeds: [embed],
		allowed_mentions: { parse: ["everyone"] },
	};
}

/**
 * Formats a PR event into a Discord webhook payload.
 *
 * @param {Object} data
 * @param {string} data.author      - GitHub username of PR author
 * @param {string} data.repoName    - e.g. "org/repo"
 * @param {string} data.prTitle     - PR title
 * @param {string} data.prUrl       - Link to the PR
 * @param {string} data.prNumber    - PR number
 * @returns {Object} Discord webhook JSON body
 */
function formatPREvent(data) {
	const { author, repoName, prTitle, prUrl, prNumber } = data;

	const embed = {
		title: `🐙 PR #${prNumber} in ${repoName}`,
		url: prUrl,
		color: 0x238636, // GitHub green
		description: prTitle,
		fields: [
			{
				name: "Author",
				value: author,
				inline: true,
			},
		],
		footer: {
			text: `GitHub PR • Repo: ${repoName}`,
		},
		timestamp: new Date().toISOString(),
	};

	return {
		content: `@everyone PR ALERT!!!\n*${author}* has raised a PR in *${repoName}*, please review it and approve it ASAP.`,
		embeds: [embed],
		allowed_mentions: { parse: ["everyone"] },
	};
}

module.exports = { formatPushEvent, formatPREvent };
