# Hosanna Suite docs

Architecture, product, and design documentation for the suite.

| Doc                                                                         | What it covers                                              |
| --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [app/](./app/)                                                              | Product pages for Hosanna apps and exploratory proposals    |
| [business/](./business/)                                                    | Business model and product principles                       |
| [infrastructure/](./infrastructure/)                                        | Infrastructure architecture, services, and operating costs  |
| [architecture/](./architecture/README.md)                                   | System shape, clients, sync, auth, integrations, deploy     |
| [architecture/core/](./architecture/core/diagram.md)                        | Runtime, clients, backend internals, replication, and trash |
| [architecture/platform/](./architecture/platform/auth-and-billing.md)       | Auth, suite hub, notifications, storage, integrations       |
| [architecture/workspace/](./architecture/workspace/availability.md)         | Planning, calendar, responsibilities, and reporting         |
| [architecture/guides/](./architecture/guides/dashboard-widgets.md)          | Dashboard widgets, MCP domain packs, and metrics            |
| [architecture/features/](./architecture/features/ai-credits-and-billing.md) | AI credits and billing                                      |
| [architecture/scketch/](./architecture/scketch/)                            | Excalidraw architecture and product sketches                |
| [hosanna-visual-language.md](./hosanna-visual-language.md)                  | Shared visual language for Studio, Planning, Auth, and UI   |
| [openapi.md](./openapi.md)                                                  | OpenAPI contract ownership and regeneration                 |
| [FUTURE_DIRECTION.md](./FUTURE_DIRECTION.md)                                | Shipped suite surface and longer-term product direction     |
| [legal/](./legal/)                                                          | Subprocessors working draft                                 |

MCP and AI:

- [`architecture/guides/mcp-domain-packs.md`](architecture/guides/mcp-domain-packs.md) explains how domain packs work and how to add a domain.
- [`apps/api/docs/mcp/`](../apps/api/docs/mcp/README.md) holds the ChordPro skills and `hosanna://` resources that ship with the MCP server.
