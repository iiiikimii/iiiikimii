import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "iiiikimii";
const PRIVATE_REPO_COUNT = Number(process.env.PRIVATE_REPO_COUNT || 4);
const TOKEN = process.env.GITHUB_TOKEN || "";
const README_PATH = path.resolve(process.cwd(), "README.md");

const headers = {
  "User-Agent": "iiiikimii-profile-sync",
  Accept: "application/vnd.github+json",
};
if (TOKEN) {
  headers.Authorization = `Bearer ${TOKEN}`;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

function replaceBlock(content, startMarker, endMarker, replacement) {
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  const before = content.slice(0, startIdx + startMarker.length);
  const after = content.slice(endIdx);
  return `${before}\n${replacement}\n${after}`;
}

function formatDate(iso) {
  if (!iso) return "-";
  return iso.slice(0, 10);
}

async function main() {
  const user = await fetchJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await fetchJson(
    `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed&direction=desc`
  );

  const publicCount = Number(user.public_repos) || repos.length;
  const totalCount = publicCount + PRIVATE_REPO_COUNT;

  const recentRepos = repos
    .filter((r) => !r.fork && r.name.toLowerCase() !== USERNAME.toLowerCase())
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, 6);

  const badgeHtml = `  <img src="https://img.shields.io/badge/Repositories-${totalCount}_(${publicCount}_Public_%C2%B7_${PRIVATE_REPO_COUNT}_Private)-6366F1?style=for-the-badge&logo=git&logoColor=white" alt="Total Repositories" />`;

  const rows = recentRepos.map((repo) => {
    const lang = repo.language || "Multi";
    const pushed = formatDate(repo.pushed_at);
    const hasLive =
      repo.homepage &&
      repo.homepage.startsWith("https://") &&
      !repo.homepage.includes("game-hub-neon-five");
    const status = hasLive
      ? `🟢 [Live](${repo.homepage})`
      : "📦 Source";
    return `| [**${repo.name}**](${repo.html_url}) | \`${lang}\` | ${status} | \`${pushed}\` |`;
  });

  const tableMd = [
    "| Repository | Language | Access | Last Pushed |",
    "| :--- | :---: | :---: | :---: |",
    ...rows,
  ].join("\n");

  let readme = fs.readFileSync(README_PATH, "utf8");
  const original = readme;

  readme = replaceBlock(
    readme,
    "<!-- REPO_COUNT:START -->",
    "<!-- REPO_COUNT:END -->",
    badgeHtml
  );
  readme = replaceBlock(
    readme,
    "<!-- RECENT_ACTIVITY:START -->",
    "<!-- RECENT_ACTIVITY:END -->",
    tableMd
  );

  if (readme !== original) {
    fs.writeFileSync(README_PATH, readme, "utf8");
    console.log(
      `Updated README.md: ${totalCount} total repos (${publicCount} public, ${PRIVATE_REPO_COUNT} private), ${recentRepos.length} recent repos.`
    );
  } else {
    console.log("README.md already up to date.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
