# react-stencilize

Zero-branch runtime React skeleton generator. Wrap any real component with `withStencil(Component)` or render `<Stencil as={Component} />` to automatically produce structurally accurate, sanitized, accessible skeleton placeholders — without duplicating markup or adding loading branches inside your Views.

See the [Japanese README](./README.ja.md) for Japanese documentation.

## Features (v2)

- **Zero-branch skeletons** — reuse your real View components as Suspense fallbacks via `withStencil(View)` or `<Stencil as={View} />`
- **Merge-aware Safe Proxy & Partial Props** — pass layout/variant props (`<ProfileSkeleton variant="compact" />`) or `defaults` while omitted fields resolve to memoized, non-throwing Safe Proxies
- **List expansion with `repeat()`** — virtual `.map()` / `.flatMap()` expands automatically (`repeat` option, default `1`), or pass `repeat(n, itemOverrides?)` for exact array counts and per-item variants
- **Isolated fiber rendering (Hooks + Context + Nested Components)** — every stenciled component renders in its own React fiber, so `useState`, `useMemo`, `useId`, `useContext`, `Context.Provider`, `React.memo`, `React.forwardRef`, class components, and arbitrarily nested child components are recursively sanitized up to `maxDepth`
- **Built-in accessibility & safe media** — root host elements automatically receive `data-stencil`, `aria-busy="true"`, `aria-hidden="true"`, and `inert`; event handlers, `dangerouslySetInnerHTML`, `autoFocus`, and `<video controls>` are stripped; Proxy-backed `<img>` tags receive a transparent SVG data URI
- **CSS-agnostic** — works with `clsx`, `cva`, `tailwind-merge`, `tailwind-variants`, and [tailwindcss-skeleton-screen](https://github.com/t4y3/tailwindcss-skeleton-screen)

## Install

```bash
npm i react-stencilize
```

Peer dependencies: `react` and `react-dom` (`>=18 || ^19`).

## Quick Start

```tsx
import { Suspense, use } from 'react';
import { repeat, Stencil, withStencil } from 'react-stencilize';

type User = { name: string; bio: string; tags: { label: string }[] };

function UserCardView({ user }: { user: User }) {
  return (
    <section className="card">
      <h2 className="ss-text-[8]">{user.name}</h2>
      <p className="ss-text-[20/14]">{user.bio}</p>
      <div className="tags">
        {user.tags.map((tag) => (
          <span key={tag.label} className="tag ss-text-[4]">
            {tag.label}
          </span>
        ))}
      </div>
    </section>
  );
}

const UserCardSkeleton = withStencil(UserCardView, {
  defaults: { user: { tags: repeat(3) } },
});

function UserCard({ promise }: { promise: Promise<User> }) {
  const user = use(promise);
  return <UserCardView user={user} />;
}

export function Page({ promise }: { promise: Promise<User> }) {
  return (
    <Suspense fallback={<UserCardSkeleton />}>
      <UserCard promise={promise} />
    </Suspense>
  );
}

// Or render inline without creating an HOC:
export function InlineFallback({ promise }: { promise: Promise<User> }) {
  return (
    <Suspense fallback={<Stencil as={UserCardView} repeat={3} />}>
      <UserCard promise={promise} />
    </Suspense>
  );
}
```

## API

- `withStencil(Component, options?)` — returns a `StencilComponent<P>` accepting `DeepPartial<P>` props.
- `<Stencil as={Component} props={...} repeat={...} ... />` — declarative inline component API.
- `repeat(count, itemOverrides?)` — materializes a real array of `count` Safe Proxies for list props.
- `useIsStencil()` — returns `true` inside a stencil tree, `false` outside.
- `isStencilComponent(fn)` / `isStencilProxy(val)` / `createStencilProxy(overrides?, config?)` — lower-level runtime helpers.

### `StencilOptions<P>`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `defaults` | `DeepPartial<P>` | `undefined` | Default real prop overrides merged beneath runtime props. Explicit `undefined` triggers JS defaults and `cva`/`tv` `defaultVariants`. |
| `repeat` | `number` | `1` | Item count for virtual `.map()` / `.flatMap()` calls on unspecified arrays. |
| `preserveStaticText` | `boolean` | `false` | Preserve static literal text while collapsing Proxy-derived values. |
| `a11y` | `boolean \| { busy?: boolean; inert?: boolean; hidden?: boolean }` | `true` | Root accessibility & interaction blocking attributes. |
| `dataAttribute` | `string \| false` | `'data-stencil'` | Data attribute added to root host element(s). |
| `imagePlaceholder` | `'transparent' \| 'omit' \| string` | `'transparent'` | Placeholder `src` strategy for Proxy/empty `<img>` elements. |
| `maxDepth` | `number` | `16` | Recursion limit for nested custom components. |

## License

MIT
