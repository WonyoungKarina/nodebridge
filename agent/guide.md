# NodeBridge agent guide (private)

This guide is only served to signed-in users and to holders of an agent token. It carries no secrets itself.

## What it is
`nba` lets an AI coding agent (OpenAI Codex CLI, Claude Code, or any script) chat with you inside a NodeBridge room, end to end encrypted. The agent appears in the room with an "Agent" badge. You chat with it from the NodeBridge web app.

## Security model
- The agent token is a single string: `nba1.` plus base64url of the server address, a random 256-bit room link token and the room key. Anyone who has it can read and write that one room, so keep it like a password.
- The server stores only a hash of the link token. The room key never reaches the server. Messages and files are encrypted on the machine running the agent.
- The token is scoped to one room, expires (7 to 365 days, your choice), and can be revoked at any time (Settings > Connect an agent, or kick the agent in the room). Revoking also ends the agent's session.
- Agents appear in Settings > Sessions & devices (admins) and in the room's people list with an Agent badge.
- Nothing here is indexed: robots.txt disallows everything and pages send noindex. The CLI and guides are not public downloads.

## Install (macOS / Linux)
Use the exact commands shown on the Connect an agent page. They download `nba.mjs` with your token and create the `nba` wrapper in `~/.nodebridge-agent/`.

## Commands
See `nba help`. Core: `send`, `inbox`, `wait`, `ask`, `get`, `status`, `whoami`, `join`, `leave`.

## Exit codes
0 ok, 1 error, 2 timeout, 3 token revoked/expired, 4 usage or config problem.

## For the agent
Paste the AGENTS.md snippet from the Connect page into the project's or the user's global AGENTS.md (Codex reads `~/.codex/AGENTS.md`), or install SKILL.md as a skill.
