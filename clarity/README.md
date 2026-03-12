# Clarity Contract Examples

Last updated: 2026-03-12 16:58 IST

This folder contains **example BTCHub contracts** to prove on-chain architecture direction.

Contracts:
- `contracts/btchub-lobby.clar`
  - create/join/close lobby
  - anchor flow-state transitions on-chain
- `contracts/btchub-objects.clar`
  - bind object IDs to contract/token references
  - owner-gated updates and transfer of binding ownership

Notes:
- These are minimal architecture examples for grant proof and iterative development.
- They are designed to align with trustless-lobby and object-binding requirements.
- They are not yet wired into deployment scripts in this repo.

Ecosystem references:
- Trustless Rewards Smart Contract:
  - https://gamefi-stacks.gitbook.io/stacks-degens-gaming-universe/trustless-rewards/smart-contract
- Flow Lobbies:
  - https://gamefi-stacks.gitbook.io/stacks-degens-gaming-universe/trustless-rewards/flow-lobbies
