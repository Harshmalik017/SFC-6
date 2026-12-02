# Contributor guide

Next.js App Router, React, TypeScript and Tailwind. Application source belongs under `src`; see [the memory-bank index](memory-bank/INDEX.md), then read only relevant core/module guides.

- Preserve the warm claymorphism palette and distinct hierarchy colors.
- Preserve factsheet/PDF layout, Hindi shaping/searchability, source periods/units, selected indicators and all export workflows.
- Reported values and location identities come from the configured server-only API. Never substitute fixtures, local masters, guessed relationships or fake zero totals.
- Load only the opened body/district/form/cursor. Server pages call shared services directly; client islands own interaction.
- Keep blank layout compatibility definitions value-free and server-only until the missing versioned schema contract is supplied. Document this gate honestly.
- Update relevant memory-bank documents when routes, API boundaries, structure or behavior change; do not add raw JSON/payload blobs to the bank.
- Keep existing route entry points and accessible keyboard/responsive behavior.
- Never expose tokens through client code, logs, exports or committed environment files.

Run `npm run typecheck`, `npm run lint`, `npm test` and a production build. Use `NEXT_BUILD_DIR=.next-check` for isolated validation when another server is running.
