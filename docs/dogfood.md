# Dogfooding: Claude Code logs its own work in Saathi

Each project gets its own Saathi workspace. The Claude Code session that works on the project connects to that workspace's `/mcp` with one agent key, and every piece of dev work becomes a task: planned, claimed, narrated, and handed back as proof for a person to approve. Saathi's own development is the first project.

## Set up a project (once, about two minutes)

1. Create a workspace named after the repo (`saathi-dev` for this one). Do not reuse a production workspace.
2. **Agents → Connect an agent**, name it `claude-code`, and turn on **Plans tasks**. Copy the key; it is shown once.
3. Export it where Claude Code starts, never in the repo:
   ```
   export SAATHI_KEY=sk_live_…
   export SAATHI_URL=https://saathi-ten.vercel.app   # or your dev deployment
   ```
4. Copy `.mcp.json` from this repo into the project. It reads both variables, so the file is safe to commit. Start `claude` and approve the `saathi` server when asked.

One key is one workspace, so a project's key can only touch that project's tasks.

## Conventions Claude follows

The same rules sit in `CLAUDE.md` so every session picks them up.

- **Start.** Call `list_tasks` for the workspace. If the request is not a task yet, `create_task` it with a one-line `done_when`, a `scope` (the files or area), and `waits_on` for any prerequisite. Then `next_task` for that task.
- **Plan.** First `heartbeat` carries `steps` (up to 20 short lines). Later heartbeats set `done` and `now`, at least every couple of minutes while working, so the task never goes silent.
- **Decisions.** Use `ask` for a choice a person must make (a migration on a hosted database, a new dependency). Use `add_comment` for notes that need no answer: what was tried, a link, a surprise.
- **Proof.** `submit` with a `summary`, the checks actually run (`type-check`, `lint`, `test`, `build`, each pass, fail or skip with detail), `changes` with the PR `url` and the real file and line counts, and `scope_ok`. Never mark a check pass that did not run.
- **Stuck or stopping early.** `release` with where it stopped and what is next. Never leave a lease to expire.
- **Fenced or stopped.** If a call returns `fenced` or a heartbeat returns `stop`, stop work on that task and call `next_task`.
- **One PR, one task.** The task ref (for example `SAA-14`) goes in the PR title or body so the two link both ways.

## What a person sees

The Home page shows the task move from Ready to Working with the live "now" line, then to Needs you with the PR link and checks. Approving it there is the only thing that marks the work done.

## Never in the workspace

No secrets, no key values, no private data in titles, comments or proof. Everything in the workspace is visible to its members.

## First run: Saathi's own dev work

On 2026-12-10 Claude Code ran the loop against `https://saathi-ten.vercel.app/mcp` in a workspace named `saathi-dev dogfood`, as the planner agent `claude-code`. It used the real tools in this order, each returning ok in 0.3 to 0.5 seconds (the first connect took 1.8 seconds):

```
create_task  SAA-1  "Connect Claude Code to Saathi so dev work is logged there"
create_task  SAA-2  "Write up the first dogfood run for the README"   (waits on SAA-1)
next_task    SAA-1  claimed, fence 1
heartbeat           plan of 5 steps, 4 done, "Running the live loop against production"
add_comment         PR link
submit              summary, checks, PR url (#82), 3 files, scope_ok
add_comment         correction: the PR adds 58 lines, not the 63 in the proof
```

Event trail for SAA-1: `task.created > task.claimed > task.progress > task.commented > task.submitted > task.commented`. SAA-1 then waited in Needs you; approving it is what unlocks SAA-2.

What it showed: the proof had a wrong line count, and the agent could not edit a submitted proof, so it left a comment. Both are visible to the person on the task page. `ask` was not used in this run.
