# react-stencilize

Zero-branch runtime React skeleton generator. Wrap any real component with `withStencil(Component)` or render `<Stencil as={Component} />` to automatically produce structurally accurate, sanitized, accessible skeleton placeholders — without duplicating markup or adding loading branches inside your Views.

## Features (v2)

- **Zero-branch skeletons** — reuse your real View components as Suspense fallbacks via `withStencil(View)` or `<Stencil as={View} />`
- **Merge-aware Safe Proxy & Partial Props** — pass layout/variant props (`<ProfileSkeleton variant="compact" />`) or `defaults` while omitted fields resolve to memoized, non-throwing Safe Proxies
- **List expansion with `repeat()`** — virtual `.map()` / `.flatMap()` expands automatically (`repeat` option, default `1`), or pass `repeat(n, itemOverrides?)` for exact array counts and per-item variants
- **Isolated fiber rendering (Hooks + Context + Nested Components)** — every stenciled component renders in its own React fiber, so `useState`, `useMemo`, `useId`, `useContext`, `Context.Provider`, `React.memo`, `React.forwardRef`, class components, and arbitrarily nested child components are recursively sanitized up to `maxDepth`
- **Built-in accessibility & safe media** — root host elements automatically receive `data-stencil`, `aria-busy="true"`, `aria-hidden="true"`, and `inert`; event handlers, `dangerouslySetInnerHTML`, `autoFocus`, and `<video controls>` are stripped; Proxy-backed `<img>` tags receive a transparent SVG data URI (no broken-image icons or spurious network requests)
- **CSS-agnostic** — works with `clsx`, `cva`, `tailwind-merge`, `tailwind-variants`, and [tailwindcss-skeleton-screen](https://github.com/t4y3/tailwindcss-skeleton-screen)

## Install

```bash
npm i react-stencilize
```

Peer dependencies: `react` and `react-dom` (`>=18 || ^19`).

## Quick Start (React 19 `Suspense` + `use`)

```tsx
import { Suspense, use } from 'react';
import { withStencil } from 'react-stencilize';

type User = { name: string; bio: string };

// 1. Pure View component — zero loading branches
function UserCardView({ user }: { user: User }) {
  return (
    <section className="card">
      <h2 className="ss-text-[8]">{user.name}</h2>
      <p className="ss-text-[20/14]">{user.bio}</p>
    </section>
  );
}

// 2. Generate skeleton from the View
const UserCardSkeleton = withStencil(UserCardView);

// 3. Resolve Promise via React.use()
function UserCard({ promise }: { promise: Promise<User> }) {
  const user = use(promise);
  return <UserCardView user={user} />;
}

// 4. Use as Suspense fallback
export function View({ userPromise }: { userPromise: Promise<User> }) {
  return (
    <Suspense fallback={<UserCardSkeleton />}>
      <UserCard promise={userPromise} />
    </Suspense>
  );
}
```

## Partial Props, Variant Libraries, & Lists

Because generated skeletons accept `DeepPartial<P>`, you never need `typeof variant === 'string'` workarounds inside your View components:

```tsx
import { repeat, Stencil, withStencil } from 'react-stencilize';

// 1. HOC with defaults & per-render partial overrides
const ProfileSkeleton = withStencil(ProfileCardView, {
  defaults: {
    variant: undefined, // lets cva / tv defaultVariants or JS default params apply
    profile: { socials: repeat(3) },
  },
});

<ProfileSkeleton variant="compact" />

// 2. Declarative inline component (great for grids/lists)
<Suspense fallback={<Stencil as={StatsView} repeat={4} />}>
  <Stats dataPromise={statsPromise} />
</Suspense>

// 3. Per-item overrides for nested component lists
const ReleasePanelSkeleton = withStencil(ReleasePanelView);

<ReleasePanelSkeleton
  releases={repeat(3, (i) => ({
    status: i === 0 ? 'stable' : 'beta',
  }))}
/>
```

## API Reference

### `withStencil(Component, options?)`

```ts
function withStencil<P extends object = Record<string, unknown>>(
  Component: React.ComponentType<P>,
  options?: StencilOptions<NoInfer<P>>,
): StencilComponent<P>;
```

Returns a React component accepting `DeepPartial<P>` with `displayName` set to `Skeleton(ComponentName)`. Double-wrapping an already stenciled component returns the original stencil component unchanged.

### `<Stencil />`

```tsx
<Stencil
  as={Component}
  props={partialProps}
  repeat={1}
  preserveStaticText={false}
  a11y={true}
  dataAttribute="data-stencil"
  imagePlaceholder="transparent"
  maxDepth={16}
/>
```

### `repeat(count, itemOverrides?)`

Materializes a real JavaScript array (`Array.isArray === true`, `.length === count`) of Safe Proxy elements inside `defaults` or runtime props. Optionally accepts an override object or `(index) => override` function.

### `useIsStencil()`

Returns `true` when rendering inside a `withStencil` or `<Stencil>` tree (`false` otherwise). Useful if a component with side-effect hooks (`useEffect`) needs to skip effects while rendering as a stencil.

### `StencilOptions<P>`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `defaults` | `DeepPartial<P>` | `undefined` | Default real props merged beneath runtime overrides. Explicit `undefined` passes `undefined` through (activating JS defaults and `cva`/`tv` `defaultVariants`). |
| `repeat` | `number` | `1` | Number of placeholder items generated when calling `.map()` / `.flatMap()` on an unspecified array prop. Set to `0` to suppress virtual items. |
| `preserveStaticText` | `boolean` | `false` | When `false`, collapses all text/number nodes to empty (`:empty`-friendly). When `true`, preserves hardcoded static string literals while collapsing Proxy-derived dynamic nodes. |
| `a11y` | `boolean \| { busy?: boolean; inert?: boolean; hidden?: boolean }` | `true` | Sets `aria-busy="true"`, `aria-hidden="true"`, and `inert` on root host element(s). |
| `dataAttribute` | `string \| false` | `'data-stencil'` | Data attribute added to root host element(s) for CSS targeting alongside `:empty`. |
| `imagePlaceholder` | `'transparent' \| 'omit' \| string` | `'transparent'` | Replaces Proxy/empty `<img>` `src` with a 1×1 transparent SVG data URI, omits `src`, or uses a custom URL. |
| `maxDepth` | `number` | `16` | Maximum recursion depth for nested custom components. |

## Styling Skeletons

`react-stencilize` ships zero CSS. Style the sanitized markup using `:empty` (such as [tailwindcss-skeleton-screen](https://github.com/t4y3/tailwindcss-skeleton-screen)) and/or `[data-stencil]`:

```css
/* Target empty placeholder text/objects */
.title:empty {
  background-color: var(--skeleton-color, #e5e7eb);
  border-radius: 0.375rem;
}

/* Or target any element inside a stenciled root */
[data-stencil][aria-busy="true"] img {
  background-color: var(--skeleton-color, #e5e7eb);
}
```

## Notes & Best Practices

- **Keep data-fetching (`use(promise)`, `useEffect` fetches) in Container components** and stencil your View components. Hooks like `useState`, `useMemo`, `useId`, and `useContext` work safely inside stenciled components; for components with `useEffect`, guard side effects with `useIsStencil()`.
- **Static vs dynamic text**: By default (`preserveStaticText: false`), all text nodes collapse to empty so CSS `:empty` rules match consistently. Set `preserveStaticText: true` if you want static labels (e.g., `"Name:"`) kept while dynamic `{user.name}` values collapse.

## License

MIT
