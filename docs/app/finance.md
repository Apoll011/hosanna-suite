# Hosanna Finance

**Product role:** Church giving, stewardship, bookkeeping and financial reporting.

**Status:** Confirmed in `docs/FUTURE_DIRECTION.md` as a product in the suite direction. The roadmap describes its mission and capabilities; it is not listed as a currently shipped app in the suite status table.

## Product vision

Finance gives treasurers, finance managers, church owners and authorized administrators a reliable place to manage gifts, designated funds, budgets, expenses and financial history. The product should prioritize trust, clarity, traceability and appropriate separation of duties.

## Core roadmap

### 1. Giving and donations

- Online giving with Stripe and Pix.
- Manual recording of cash, cheque/check and envelope gifts.
- Allow members and guests to give.
- One-time and recurring gifts.
- Member tithe setup through the Community Member app (working name: Connect).
- Assign each gift to a destination/fund, with finance managers able to reassign it under an auditable workflow.
- Support campaign- or event-linked giving when surfaced from Community or Planning.

### 2. Funds, budgets and expenses

- Designated funds and allocation rules.
- Budget planning and monitoring.
- Expenses as a principal part of the product, including capture, categorization and review.
- Expense approval workflows and supporting receipt/invoice records are candidate capabilities from the initial Finance concept.
- Keep restricted/designated fund balances and their permitted uses clear in reports.

### 3. Statements and reporting

- Official tax and giving statements, subject to the applicable jurisdiction and church requirements.
- Periodic financial reports.
- Giving history and statements for donors where appropriate.
- Exportable charts and tables for external board materials.
- History on every financial action.

### 4. Roles and controls

- Primary audience: treasurers, finance managers, owners and authorized administrators.
- Role-restricted access to donations, expenses, fund allocation and reports.
- Audit history for gift changes, reassignment, approvals and other sensitive actions.
- Separate duties where appropriate, so payment entry, approval and reconciliation are not unrestricted for every user.

## Additional candidate capabilities from the initial proposal

The following are sensible extensions to validate, not all explicitly committed in the current future-direction document:

- Payment reconciliation and reconciliation status for online and manually recorded gifts.
- Bank reconciliation and transaction matching.
- Invoice and receipt capture for expenses.
- Donor contribution history and downloadable statements.
- Campaign goals, progress and reporting.
- Multi-currency reporting and support for locally relevant payment methods.

## Integrations and ownership boundaries

- **Community / Connect:** Connect is the member-facing surface for one-time and recurring giving/tithes. Community can publish giving campaigns and expose event-linked giving entry points. Finance owns the transaction, gift record, destination, fund allocation, donor statement and financial ledger.
- **Planning:** Planning can supply event context for a campaign or event-linked gift. It does not own payments or accounting records.
- **Presenter:** A later optional handoff may let Finance send exported charts and tables into Presenter for board or in-room financial presentations. Initial operation can export materials for external decks.
- **Auth / platform billing:** Hosanna's own SaaS subscription billing is separate from church donations and giving. Finance must not conflate church gifts with organization subscription invoices.
- **Shared platform:** Uses common identity, organization tenancy, roles, notifications and audit infrastructure, with stricter financial permissions.

## Product boundaries

- Finance is the system of record for giving and church financial data.
- Community/Connect owns member-facing giving entry points, not the underlying financial ledger.
- Planning owns events and operational scheduling, not donations or expenses.
- Financial and tax statement behavior must be configurable for the jurisdictions served; do not assume one country's tax rules apply globally.

## Source material

- [docs/FUTURE_DIRECTION.md — Hosanna Finance section](https://github.com/Apoll011/hosanna-suite/blob/main/docs/FUTURE_DIRECTION.md)
- [Hosanna suite monorepo](https://github.com/Apoll011/hosanna-suite)
