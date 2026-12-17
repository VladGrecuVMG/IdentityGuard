# IdentityGuard

**What happens to Finance access on the day someone moves to HR?**

Ana can create payments. She has a pending request to approve them too, and two of her permissions are up for review. Then she changes teams. Which decisions are still valid?

IdentityGuard is a small, single-reviewer lab for working through that case. The directory contains 1,000 fictional people. You can inspect each change, challenge an access request and trace the result back to a decision.

![Overview with a conflicting payment request and open reviews](docs/overview.png)

## Run it

Use Node.js 24. There are no packages to install. Run these commands from the repository root with port 8787 free.

```sh
node --test
node server.mjs
```

Open [the local dashboard](http://127.0.0.1:8787/). The server creates `lab.sqlite` on first use. Stop it with Ctrl+C.

For a demo without a server, run `node bundle.mjs` and open the generated `IdentityGuard.html`. This version uses browser storage when available. It keeps its data separate from SQLite.

## Follow Ana's transfer

1. Open **Review** on Ana Pop's request. The two payment permissions conflict. Record a reason and reject it.
2. Go to **Identities → Ana Pop → Manage → Transfer**. The preview lists every affected assignment and open review. Change the destination and watch the proposed role change.
3. Choose **HR** and confirm. Ana now has **zero roles**. Approve the new **People directory** request and leave a decision note.
4. Search **IG-1001** in **Audit log**. Read from the bottom up. Check that the old permissions disappeared before the new one was granted.

<img src="docs/transfer.png" alt="Transfer preview for Ana showing revoked rights, closed reviews and the proposed HR role" width="430">

Try a second run with **Reset lab**. Transfer Ana while her original payment request is still pending. The transfer cancels it. A reviewer can no longer approve a request from the old department.

## Two choices worth questioning

**Revoke first.** A transfer clears every assignment, even one the person may still need. This makes access accumulation easy to spot, but it can leave someone unable to work while an approval is pending. A useful comparison would be to schedule the cutover once the destination manager has signed off.

**Check conflicts twice.** A person with neither payment permission can request both. Each looks fine in isolation. Approving either one changes the answer for the other. The policy checks the current assignments again when a reviewer makes a decision. See the competing requests case in [the policy tests](policy.test.mjs).

## Where the decisions happen

```mermaid
flowchart TD
  A[Request or transfer] --> B[Browser preview]
  B --> C{Run mode}
  C -->|Local API| D[Check snapshot version]
  D --> E[Apply policy on server]
  E --> F[(SQLite)]
  C -->|Standalone| G[Apply policy in browser]
  G --> H[Browser storage]
```

| File | Responsibility |
| --- | --- |
| [policy.mjs](dist/policy.mjs) | Department roles, transfer plans, incompatible duties, review decisions and synthetic fixtures |
| [app.mjs](dist/app.mjs) | Forms, review queue, activity chart, individual history and full JSON export |
| [server.mjs](server.mjs) | Loopback HTTP API and a versioned SQLite snapshot |
| [api.test.mjs](api.test.mjs) | Checks rejected actions, stale writes and persistence across restarts |

The text suggestion in **New request** uses a tiny English naive Bayes model with one example document per role. Try “payroll salary details” and then “please help”. The second input should produce no suggestion. The classifier has no authority to grant access.

## Scope

This independent portfolio project uses simulated records and a resettable audit log. A single operator plays all participants. The server has no login or external directory connection. Keep it on loopback and use fictional data only. The sample activity is generated, and the dashboard counts individual audit events, including automatic revocations.

Vlad Grecu · Identity governance portfolio.
