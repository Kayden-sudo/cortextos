# Isolation boundaries

| Surface | CTO Lab | Authoritative system |
|---|---|---|
| Git write | Dedicated fork only | CTO has no write token |
| Branch | `cto/<id>/work` | `main` and live branches protected |
| Filesystem | Dedicated lab root | No writable production mounts |
| cortextOS | Separate instance/org/state | Existing agents unchanged |
| Telegram | Separate bots and CTO chat | Liam's bots/chats never reused |
| Memory/KB | Lab-only collections | One-way sanitized export only |
| Data | Synthetic/redacted | Production data blocked |
| Network | Registries, fork, sandbox | Production DB/queue/provider blocked |
| Deploy | Unique preview project | No production deploy credential |
| Audit | Read-only, Liam-owned | CTO cannot modify reports |

The lab must fail closed if a lab credential, endpoint, or identity is missing. Host environment inheritance is prohibited.

Promotion is an external process. The lab never merges itself. Exact selected commits move through a temporary integration branch, independent review, regression testing, and Liam's explicit approval.
