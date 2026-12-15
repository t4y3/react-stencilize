# Repository Guidelines

## Project Structure & Module Organization
- Monorepo managed via npm workspaces (`package.json`), with `mise` (`mise.toml`) pinning Node 24.11.0.
- Example app: `apps/example` (Vite + React + Tailwind). Entry lives in `src/`; example views live in `components/`; Vite config is `vite.config.ts`.
- Library: `packages/react-stencilize` (runtime React skeleton engine). Source lives in `src/` (`index.ts`, `types.ts`, `proxy.ts`, `sanitize.ts`, `stencil.tsx`); unit & DOM tests at `src/index.test.tsx`; build artifacts emitted to `dist/` via `tsconfig.build.json`.
- Repo-level tooling: `biome.json` for lint/format rules; `lefthook` for git hooks (`npx lefthook install` to enable); GitHub Actions workflows in `.github/workflows/ci.yml` and `.github/workflows/publish.yml` (Release Please + npm Trusted Publishing configured via `release-please-config.json` and `.release-please-manifest.json`).

## Build, Test, and Development Commands
- Install: `npm install` (root).
- Root shortcuts: `npm run build`, `npm run test`, `npm run typecheck`, `npm run biome:check`, `npm run check`, `npm run dev`.
- Example app:
  - `npm run -w @react-stencilize/example dev` — Vite dev server.
  - `npm run -w @react-stencilize/example build` — type-check then Vite build (base path set for GitHub Pages).
  - `npm run -w @react-stencilize/example preview` — serve the built app locally.
  - `npm run -w @react-stencilize/example typecheck` / `biome:check` — TS types and lint/format verification.
- Library:
  - `npm run -w react-stencilize build` — clean and emit `dist/` with sourcemaps and declaration maps.
  - `npm run -w react-stencilize typecheck` — TS without emit.
  - `npm run -w react-stencilize test` — Vitest + Testing Library (`happy-dom`) suite.
  - `npm run -w react-stencilize biome:check` — lint/format check.

## Coding Style & Naming Conventions
- TypeScript everywhere; prefer explicit exports from entry files.
- Biome enforces formatting (2-space indent, semicolons optional per Biome defaults); run `biome:fix` to auto-fix.
- React components in PascalCase; hooks and utils in camelCase; tests named `*.test.tsx`.
- Keep components pure; avoid runtime branching solely for skeletons (use `withStencil` instead).

## Testing Guidelines
- Library tests use Vitest; place alongside source (`index.test.tsx` pattern).
- Aim to cover prop edge cases and Suspense fallbacks; prefer React Testing Library style assertions if added later.
- Run `npm run -w react-stencilize test` before pushing; add snapshots only when value outweighs maintenance cost.

## Commit & Pull Request Guidelines
- Follow conventional-style prefixes seen in history (`feat:`, `fix:`, `build:`, `ci:`); keep messages in imperative, ~50 chars subject.
- PRs should state scope (app vs library), link issues when applicable, and note user-facing changes; include screenshots for UI tweaks in `apps/example`.
- Ensure `biome:check`, type checks, and tests pass for touched workspaces; note any skipped checks with rationale.

## Security & Configuration Tips
- GitHub Pages expects base `/react-stencilize/`; keep `apps/example/vite.config.ts` `base` aligned with that path.
- Avoid committing `dist/` outside releases; run `npm run -w react-stencilize clean` before rebuilding artifacts intended for publish. 
