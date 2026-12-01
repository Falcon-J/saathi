# Connect an agent to Saathi

Make a key in **Agents → Connect an agent**. It looks like `sk_live_…`, is shown once, and works for one agent. Saathi's MCP address is `https://<your-site>/mcp`, over HTTP, with the header `Authorization: Bearer <key>`.

## Claude Code

```
claude mcp add --transport http saathi https://<your-site>/mcp --header "Authorization: Bearer <key>"
```

Run it in your project folder, then start `claude` and ask it to use Saathi's `next_task`.

## Cursor

Add this to `~/.cursor/mcp.json`, then restart Cursor:

```json
{ "mcpServers": { "saathi": { "url": "https://<your-site>/mcp", "headers": { "Authorization": "Bearer <key>" } } } }
```

## Codex

Add this to `~/.codex/config.toml`, and keep the key in an environment variable:

```toml
[mcp_servers.saathi]
url = "https://<your-site>/mcp"
bearer_token_env_var = "SAATHI_KEY"
```

Then `export SAATHI_KEY=<key>` before starting Codex.

## Any other MCP client

Point it at the address over streamable HTTP with the header above. Nothing in Saathi depends on which agent you use.

## Limits and problems

- 120 calls a minute per agent. Past that, a tool call returns an error result with code `rate_limited` and `retry_after`, and connecting gets HTTP 429.
- A revoked or wrong key gets HTTP 401 when connecting, and an `unauthorized` error result on a tool call.
- Keys never expire on their own. Revoke one from the agent's page.
