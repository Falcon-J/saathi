# A real agent on production

On 2026-12-09 an MCP client (the official TypeScript SDK client, connecting as `live-run-agent`) ran the whole task loop against `https://saathi-ten.vercel.app/mcp` with a throwaway workspace and key. A person (SQL, as the workspace owner) answered the question and approved the result. Latency is the round trip from a cloud sandbox.

```
tools: next_task, heartbeat, ask, submit, release, get_task, list_tasks, add_comment | 3469 bytes
next_task (463 ms)  {"task":{"ref":"SAA-1","status":"working","done_when":"A one-line release note exists."},"fence":"1",...}
heartbeat (514 ms)  {"stop":false,"lease_until":"..."}
ask       (358 ms)  {"status":"question"}
heartbeat (368 ms)  {"stop":false,...}
   person answers "Yes" from the workspace
heartbeat (505 ms)  {"stop":false,"answer":{"text":"Yes","question":"Should the note mention the Origin fix?"},...}
submit    (399 ms)  {"status":"review"}
   person approves
heartbeat, fence 0 (stale)  isError  {"code":"fenced","hint":"Stop work on it. Do not submit. Call next_task for new work."}
```

The event trail for the task was: `task.created > agent.connected > task.claimed > task.progress > task.question > task.answered > task.submitted > task.approved`, and the task ended `done`. This is one run on one day, not a load test.
