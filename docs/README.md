# Hosanna Suite docs

Architecture, product, and design documentation for the suite.

| Doc                                                                                      | What it covers                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [architecture/](./architecture/README.md)                                                | System shape, clients, sync, auth, integrations, deploy       |
| [architecture/diagram.md](./architecture/diagram.md)                                     | Runtime, auth, replication, notification, and deploy diagrams |
| [architecture/suite-hub-and-preferences.md](./architecture/suite-hub-and-preferences.md) | Auth home, App Switcher, personal settings and app scopes     |
| [architecture/clients.md](./architecture/clients.md)                                     | Studio, Planning, Flutter, marketing, and MCP clients         |
| [architecture/data-and-sync.md](./architecture/data-and-sync.md)                         | Local stores, replication, and trash                          |
| [hosanna-visual-language.md](./hosanna-visual-language.md)                               | Shared visual language for Studio, Planning, Auth, and UI     |
| [openapi.md](./openapi.md)                                                               | OpenAPI contract ownership and regeneration                   |
| [FUTURE_DIRECTION.md](./FUTURE_DIRECTION.md)                                             | Shipped suite surface and longer-term product direction       |
| [legal/](./legal/)                                                                       | Data processing agreement and subprocessors                   |
| [scketch/](./scketch/)                                                                   | Excalidraw architecture and product sketches                  |

MCP and AI:

- [`architecture/mcp-domain-packs.md`](./architecture/mcp-domain-packs.md) explains how domain packs work and how to add a domain.
- [`apps/api/docs/mcp/`](../apps/api/docs/mcp/README.md) holds the ChordPro skills and `hosanna://` resources that ship with the MCP server.
