# react-stencilize

実際の React コンポーネントからスケルトンプレースホルダーを自動生成するランタイムライブラリ。レンダーロジックの分岐やスケルトン専用の複製マークアップは不要です。

`withStencil(Component, options?)` または宣言的な `<Stencil as={Component} />` を使うことで、マージ対応 Safe Proxy と再帰 VDOM サニタイズにより、レイアウト・バリアント・リスト・アクセシビリティまで一致したスケルトンを生成できます。

## v2 の主な特徴

- **ゼロブランチ スケルトン** — `withStencil(View)` / `<Stencil as={View} />` で実コンポーネントから直接スケルトンを生成
- **Partial Props & `defaults` マージ** — `<ProfileSkeleton variant="compact" />` のようにレイアウトに関わる props だけ実値で渡し、未指定フィールドはメモ化済みの安全な Proxy にフォールバック。`cva` / `tailwind-variants` のための View 側ワークアラウンド分岐が不要に
- **配列・リスト展開 (`repeat`)** — 未指定配列への `.map()` / `.flatMap()` を自動で指定回数展開（デフォルト `1`）。さらに `repeat(n, itemOverrides?)` で実配列（`Array.isArray === true`）とアイテム別バリアントを正確に生成し、キー重複警告も自動解消
- **コンポーネント単位の Fiber 分離（Hooks / Context / ネスト対応）** — 各コンポーネントを独立した React Fiber で実行するため、`useState` / `useMemo` / `useId` / `useContext` / `Context.Provider` / `React.memo` / `React.forwardRef` / クラスコンポーネント / ネストされた子コンポーネントすべてに完全なサニタイズが適用されます
- **アクセシビリティ & メディア保護を標準搭載** — ルート要素に `data-stencil`、`aria-busy="true"`、`aria-hidden="true"`、`inert` を自動付与。イベントハンドラや `dangerouslySetInnerHTML`、`autoFocus`、`<video controls>` を除去し、Proxy 由来の `<img src>` には透明 SVG data URI を自動設定（壊れた画像アイコンや無駄な HTTP リクエストを防止）
- **CSS ライブラリ非依存** — `clsx`、`cva`、`tailwind-merge`、`tailwind-variants`、[tailwindcss-skeleton-screen](https://github.com/t4y3/tailwindcss-skeleton-screen) とシームレスに連携

## インストール

```bash
npm i react-stencilize
```

ピア依存: `react` および `react-dom` (`>=18 || ^19`)

## クイックスタート（React 19 `Suspense` + `use`）

```tsx
import { Suspense, use } from 'react';
import { withStencil } from 'react-stencilize';

type User = { name: string; bio: string };

// 1. 純粋な View コンポーネント（ローディング分岐ゼロ）
function UserCardView({ user }: { user: User }) {
  return (
    <section className="card">
      <h2 className="ss-text-[8]">{user.name}</h2>
      <p className="ss-text-[20/14]">{user.bio}</p>
    </section>
  );
}

// 2. View からスケルトンを生成
const UserCardSkeleton = withStencil(UserCardView);

// 3. データコンポーネントで React.use() により Promise を解決
function UserCard({ promise }: { promise: Promise<User> }) {
  const user = use(promise);
  return <UserCardView user={user} />;
}

// 4. Suspense の fallback として使用
export function Page({ promise }: { promise: Promise<User> }) {
  return (
    <Suspense fallback={<UserCardSkeleton />}>
      <UserCard promise={promise} />
    </Suspense>
  );
}
```

## Partial Props・バリアント・リスト展開

`withStencil` が返すコンポーネントは `DeepPartial<P>` を受け取れるため、View 側にスケルトン都合のガード分岐を書く必要はありません。

```tsx
import { repeat, Stencil, withStencil } from 'react-stencilize';

// 1. defaults で cva / tv の defaultVariants や配列件数を指定
const ProfileSkeleton = withStencil(ProfileCardView, {
  defaults: {
    variant: undefined, // 明示的な undefined で defaultVariants や JS デフォルト引数を有効化
    profile: { socials: repeat(3) },
  },
});

// レンダリング時にレイアウト用 variant だけ上書き可能
<ProfileSkeleton variant="compact" />

// 2. 宣言的 <Stencil /> API（HOC の事前定義不要）
<Suspense fallback={<Stencil as={StatsView} repeat={4} />}>
  <Stats dataPromise={statsPromise} />
</Suspense>

// 3. ネストした子コンポーネントのリスト + アイテムごとのバリアント指定
const ReleasePanelSkeleton = withStencil(ReleasePanelView);

<ReleasePanelSkeleton
  releases={repeat(3, (i) => ({
    status: i === 0 ? 'stable' : 'beta',
  }))}
/>
```

## API

### `withStencil(Component, options?)`

```ts
function withStencil<P extends object = Record<string, unknown>>(
  Component: React.ComponentType<P>,
  options?: StencilOptions<NoInfer<P>>,
): StencilComponent<P>;
```

- props 不要でそのまま描画でき、必要に応じて `DeepPartial<P>` を渡せるスケルトンコンポーネントを返します。
- `displayName` に `Skeleton(ComponentName)` を自動設定します。
- すでにラップ済みのコンポーネントを渡しても二重ラップしません（`isStencilComponent` で判定）。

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

`defaults` やスケルトン props 内で `count` 件の実配列（`Array.isArray === true`）を生成するマーカーです。第 2 引数に固定オブジェクトまたは `(index) => override` 関数を渡して、要素ごとのバリアントを指定できます。

### `useIsStencil()`

コンポーネントが `withStencil` / `<Stencil>` ツリー内でレンダリング中であれば `true`、通常レンダリング時は `false` を返します。`useEffect` 等の副作用をスケルトン時だけ抑止したい場合に利用できます。

### `StencilOptions<P>`

| オプション | 型 | デフォルト | 説明 |
| --- | --- | --- | --- |
| `defaults` | `DeepPartial<P>` | `undefined` | ランタイム props の下地にマージされるデフォルト値。明示的な `undefined` はそのまま透過します。 |
| `repeat` | `number` | `1` | 未指定配列への `.map()` / `.flatMap()` で生成する要素数。`0` で展開を無効化。 |
| `preserveStaticText` | `boolean` | `false` | `false` のときすべてのテキストを空にして `:empty` に一致させます。`true` のとき静的文字列ラベルを残しつつ Proxy 由来の動的値のみ空にします。 |
| `a11y` | `boolean \| { busy?: boolean; inert?: boolean; hidden?: boolean }` | `true` | ルートのホスト要素に `aria-busy="true"`、`aria-hidden="true"`、`inert` を付与。 |
| `dataAttribute` | `string \| false` | `'data-stencil'` | ルートのホスト要素に付与する data 属性。CSS で `[data-stencil]` をターゲット可能。 |
| `imagePlaceholder` | `'transparent' \| 'omit' \| string` | `'transparent'` | Proxy / 空文字の `<img src>` を 1×1 透明 SVG data URI に置換、省略 (`'omit'`)、または任意 URL に設定。 |
| `maxDepth` | `number` | `16` | ネストされた子コンポーネントを再帰的にスケルトン化する最大深度。 |

## スケルトンのスタイリング

このライブラリは CSS を同梱しません。`:empty` 擬似クラス（[tailwindcss-skeleton-screen](https://github.com/t4y3/tailwindcss-skeleton-screen) 推奨）や `[data-stencil]` 属性を使って自由にスタイリングできます。

```css
/* @import "tailwindcss-skeleton-screen"; と組み合わせる例 */
@theme {
  --skeleton-color: color-mix(in oklab, #18181b 78%, #f4f4f5);
}

/* 独自 CSS で [data-stencil] を直接狙う例 */
[data-stencil][aria-busy="true"] .avatar {
  background-color: #e5e7eb;
}
```

## 設計ガイドライン

- **データ取得（`use(promise)` 等）は Container、表示は View に分離**するのがベストプラクティスです。
- `useState` / `useMemo` / `useId` / `useContext` を使う UI コンポーネントでもそのまま安全にサニタイズされます。副作用を持つ `useEffect` がある場合は `if (useIsStencil()) return` でガードできます。
- 静的テキストの扱いは `preserveStaticText` で明示的に切り替えられます（デフォルトは `false` で全テキストを空にし `:empty` に揃えます）。

## ライセンス

MIT
