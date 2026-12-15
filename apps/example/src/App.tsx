import { type ReactNode, Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import { Stencil, repeat, withStencil } from 'react-stencilize'
import { createHighlighterCoreSync } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import langCss from 'shiki/langs/css.mjs'
import langHtml from 'shiki/langs/html.mjs'
import langTsx from 'shiki/langs/tsx.mjs'
import themeDark from 'shiki/themes/github-dark.mjs'
import themeLight from 'shiki/themes/github-light.mjs'

const highlighter = createHighlighterCoreSync({
  themes: [themeLight, themeDark],
  langs: [langTsx, langCss, langHtml],
  engine: createJavaScriptRegexEngine(),
})

import { PlainCssCardView } from '../components/PlainCssCard/View'
import plainCssCardSource from '../components/PlainCssCard/View.tsx?raw'
import { ProfileCardView } from '../components/ProfileCard/View'
import profileCardViewSource from '../components/ProfileCard/View.tsx?raw'
import { type ReleaseItem, ReleasePanelView } from '../components/ReleasePanel/View'
import releasePanelViewSource from '../components/ReleasePanel/View.tsx?raw'
import { StatsView } from '../components/Stats/View'
import statsViewSource from '../components/Stats/View.tsx?raw'
import { UserView } from '../components/User/View'
import userViewSource from '../components/User/View.tsx?raw'

// --- Pre-wrapped v2 Stencil components ---
const SkeletonUser = withStencil(UserView)
const SkeletonProfileCard = withStencil(ProfileCardView, {
  defaults: {
    variant: undefined,
    profile: { socials: repeat(3) },
  },
})
const SkeletonReleasePanel = withStencil(ReleasePanelView, {
  defaults: {
    releases: repeat(3, (i) => ({
      status: i === 0 ? 'stable' : 'beta',
    })),
  },
})
const SkeletonPlainCard = withStencil(PlainCssCardView)

// --- Sample data ---
const sampleUser = {
  image:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&h=160&q=80',
  name: 'Sarah Jenkins',
  role: 'Staff UI',
  description: 'Building zero-drift design systems with React 19 Suspense.',
}

const sampleProfile = {
  image:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=180&h=180&q=80',
  name: 'Alexander Wright',
  role: 'Principal Frontend Architect',
  bio: 'Designing resilient concurrent UIs with automatic loading outlines.',
  socials: [{ label: 'GitHub' }, { label: 'X / Twitter' }, { label: 'LinkedIn' }],
}

const sampleStats = {
  stats: [
    { label: 'Requests / s', value: '18.4k', change: '+12.4%', positive: true },
    { label: 'P95 Latency', value: '42 ms', change: '-8.1%', positive: true },
    { label: 'Cache Hit', value: '98.7%', change: '+1.2%', positive: true },
    { label: 'Error Rate', value: '0.03%', change: '+0.01%', positive: false },
  ],
}

const sampleReleases: ReleaseItem[] = [
  {
    id: 'r1',
    version: 'v2.0.0',
    summary: 'Partial props, repeat() lists, and isolated fiber hooks',
    status: 'stable',
  },
  {
    id: 'r2',
    version: 'v2.1.0-beta.1',
    summary: 'Nested custom component recursion with maxDepth guard',
    status: 'beta',
  },
  {
    id: 'r3',
    version: 'v2.1.0-beta.2',
    summary: 'Built-in inert, aria-busy, and transparent SVG image safety',
    status: 'beta',
  },
]

const samplePlainArticle = {
  category: 'Architecture',
  title: 'Why runtime skeletons eliminate layout drift',
  excerpt:
    'Generate outline markup directly from your View components and style :empty nodes with plain CSS — no Tailwind required.',
  readTime: '4 min read',
}

// --- Static code snippets ---
const PLAIN_CSS_SNIPPET = `/* Zero CSS frameworks required — target [data-stencil] and :empty */
.plain-card[data-stencil] .plain-card__title:empty {
  width: 78%;
  height: 1lh;
  border-radius: 2px;
  background-color: var(--skeleton-color);
}

.plain-card[data-stencil] .plain-card__excerpt:empty {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  height: 2lh;
}`

const TW_SKELETON_SNIPPET = `/* Optional companion: npm i tailwindcss-skeleton-screen */
@import "tailwindcss";
@import "tailwindcss-skeleton-screen";

/* In your View component, add character-width or object classes: */
<img src={user.image} className="size-14 rounded-[2px] ss-object" />
<h4 className="text-base font-semibold ss-text-[7]">{user.name}</h4>
<p className="text-sm ss-text-[20/12]">{user.description}</p>`

const BEFORE_CODE = `// Duplicated layout — drifts whenever UserView changes
function UserCardSkeleton() {
  return (
    <div className="flex items-center gap-4 border p-4">
      <div className="size-14 bg-neutral-200" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-32 bg-neutral-200" />
        <div className="h-3 w-56 bg-neutral-200" />
      </div>
    </div>
  )
}

<Suspense fallback={<UserCardSkeleton />}>
  <User promise={userPromise} />
</Suspense>`

const AFTER_CODE = `// Single source of truth — derived directly from UserView
import { Suspense } from 'react'
import { withStencil } from 'react-stencilize'
import { UserView } from './User/View'

const UserSkeleton = withStencil(UserView)

<Suspense fallback={<UserSkeleton />}>
  <User promise={userPromise} />
</Suspense>`

const OPTIONS_ROWS = [
  {
    name: 'defaults',
    type: 'DeepPartial<P>',
    fallback: 'undefined',
    desc: 'Default real props merged beneath runtime overrides. Explicit undefined activates defaultVariants.',
  },
  {
    name: 'repeat',
    type: 'number',
    fallback: '1',
    desc: 'Number of placeholder items generated for virtual .map() / .flatMap() calls.',
  },
  {
    name: 'preserveStaticText',
    type: 'boolean',
    fallback: 'false',
    desc: 'Keep literal text labels while collapsing Proxy-derived dynamic nodes to :empty.',
  },
  {
    name: 'a11y',
    type: 'boolean | StencilA11yOptions',
    fallback: 'true',
    desc: 'Sets aria-busy="true", aria-hidden="true", and inert on root host element(s).',
  },
  {
    name: 'dataAttribute',
    type: 'string | false',
    fallback: "'data-stencil'",
    desc: 'Data attribute added to root host element(s) for CSS targeting.',
  },
  {
    name: 'imagePlaceholder',
    type: "'transparent' | 'omit' | string",
    fallback: "'transparent'",
    desc: 'Replaces Proxy <img> src with a 1×1 transparent SVG data URI, omits src, or uses a custom URL.',
  },
  {
    name: 'maxDepth',
    type: 'number',
    fallback: '16',
    desc: 'Recursion guard when stenciling nested custom React components.',
  },
] as const

// --- Utilities ---
function formatHtml(raw: string): string {
  const shortened = raw.replace(/data:image\/svg\+xml,[^"]+/g, 'data:image/svg+xml,...')
  const tokens = shortened
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  let indent = 0
  const formatted: string[] = []
  const voidTags = /^<(img|input|br|hr|meta|link|source)\b/i

  for (const token of tokens) {
    if (token.startsWith('</')) {
      indent = Math.max(0, indent - 1)
    }
    formatted.push(`${'  '.repeat(indent)}${token}`)
    const isOpening =
      token.startsWith('<') &&
      !token.startsWith('</') &&
      !token.endsWith('/>') &&
      !voidTags.test(token) &&
      !token.includes('</')
    if (isOpening) {
      indent += 1
    }
  }
  return formatted.join('\n')
}

// --- Real React 19 Suspense helper ---
function DeferredContent({
  promise,
  renderResolved,
}: {
  promise: Promise<void>
  renderResolved: () => ReactNode
}) {
  use(promise)
  return <div className="stencil-fade-in">{renderResolved()}</div>
}

// --- Theme-matched Bun-style flat CodeBlock ---
function CodeBlock({
  code,
  lang = 'tsx',
  darkMode,
  maxHeight = 'max-h-[360px]',
}: {
  code: string
  lang?: 'tsx' | 'css' | 'html'
  darkMode: boolean
  maxHeight?: string
}) {
  const [copied, setCopied] = useState(false)

  const html = useMemo(
    () =>
      highlighter.codeToHtml(code, {
        lang,
        theme: darkMode ? 'github-dark' : 'github-light',
      }),
    [code, lang, darkMode],
  )

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="overflow-hidden rounded-[3px] border border-[var(--c-line)] bg-[var(--c-code-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--c-line)] bg-[var(--c-surface)] px-3.5 py-1.5">
        <span className="font-mono text-[11px] uppercase text-[var(--c-fg-faint)]">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-[2px] border border-[var(--c-line)] bg-[var(--c-canvas)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--c-fg-muted)] transition-colors hover:border-[var(--c-line-strong)] hover:text-[var(--c-fg)] cursor-pointer"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div
        className={`code-scroll font-mono text-[13px] leading-[20px] [&_pre]:overflow-auto [&_pre]:${maxHeight} [&_pre]:!bg-transparent [&_pre]:p-4 [&_pre]:!m-0 [&_pre]:min-w-full`}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: shiki produces trusted syntax-highlighted HTML from static local source strings
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}

// --- Flat Bun-style Install Bar ---
function InstallCommandBar() {
  const [copied, setCopied] = useState(false)
  const command = 'npm i react-stencilize'

  const handleCopy = () => {
    navigator.clipboard?.writeText(command).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-[3px] border border-[var(--c-line)] bg-[var(--c-code-bg)] px-4 py-2.5 font-mono text-[13px]">
      <div className="overflow-x-auto whitespace-nowrap">
        <span className="mr-2 select-none text-[var(--c-fg-faint)]">$</span>
        <span className="text-[var(--c-fg)]">{command}</span>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 rounded-[2px] border border-[var(--c-line)] bg-[var(--c-canvas)] px-2.5 py-1 font-sans text-xs font-medium text-[var(--c-fg-muted)] transition-colors hover:border-[var(--c-line-strong)] hover:text-[var(--c-fg)] cursor-pointer"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

type ScenarioId = 'suspense' | 'variants' | 'lists' | 'hooks' | 'plain-css'
type SectionId = 'overview' | 'how-it-works' | 'playground' | 'compare' | 'api'

// --- Hero Live Comparison Box ---
function OverviewLiveStage() {
  const [suspensePromise, setSuspensePromise] = useState<Promise<void> | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [statusText, setStatusText] = useState('')
  const lastStatusRef = useRef('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const triggerHeroSuspense = () => {
    if (timerRef.current) clearTimeout(timerRef.current)

    let msg = 'Loading user card preview'
    if (msg === lastStatusRef.current) msg += '\u00A0'
    lastStatusRef.current = msg
    setStatusText(msg)

    const p = new Promise<void>((resolve) => {
      timerRef.current = setTimeout(() => {
        setIsLoading(false)
        setStatusText('')
        resolve()
      }, 1150)
    })

    setIsLoading(true)
    setSuspensePromise(p)
  }

  return (
    <div className="rounded-[3px] border border-[var(--c-line)] bg-[var(--c-subtle)]">
      <output className="sr-only" aria-live="polite">
        {statusText}
      </output>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--c-line)] bg-[var(--c-surface)] px-4 py-2.5">
        <div className="font-mono text-xs text-[var(--c-fg-muted)]">
          <span className="text-[var(--c-accent)]">const</span> SkeletonUser ={' '}
          <span className="font-semibold text-[var(--c-fg)]">withStencil(UserView)</span>
        </div>
        <button
          type="button"
          onClick={triggerHeroSuspense}
          disabled={isLoading}
          className="rounded-[3px] bg-[var(--c-slab)] px-3.5 py-1.5 text-xs font-semibold text-[var(--c-on-slab)] transition-opacity hover:opacity-85 disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? 'Suspending...' : 'Simulate <Suspense>'}
        </button>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--c-fg-faint)]">
            <span>{isLoading ? 'SUSPENSE FALLBACK' : 'REAL COMPONENT'}</span>
            <span>{'<UserView />'}</span>
          </div>
          {suspensePromise ? (
            <Suspense fallback={<SkeletonUser />}>
              <DeferredContent
                promise={suspensePromise}
                renderResolved={() => <UserView user={sampleUser} />}
              />
            </Suspense>
          ) : (
            <UserView user={sampleUser} />
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--c-accent)]">
            <span>GENERATED STENCIL</span>
            <span>{'<SkeletonUser />'}</span>
          </div>
          <SkeletonUser />
        </div>
      </div>
    </div>
  )
}

// --- Main Docs & Playground App ---
function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [activeSection, setActiveSection] = useState<SectionId>('overview')
  const [cssTab, setCssTab] = useState<'plain' | 'tailwind'>('plain')
  const [scenario, setScenario] = useState<ScenarioId>('suspense')
  const [stageMode, setStageMode] = useState<'split' | 'skeleton' | 'suspense'>('split')
  const [codeTab, setCodeTab] = useState<'usage' | 'view' | 'dom'>('usage')

  const [profileVariant, setProfileVariant] = useState<'default' | 'compact'>('default')
  const [statsCount, setStatsCount] = useState<2 | 4>(4)

  const [playPromise, setPlayPromise] = useState<Promise<void> | null>(null)
  const [playPending, setPlayPending] = useState(false)
  const [playStatus, setPlayStatus] = useState('')
  const lastPlayStatusRef = useRef('')
  const playTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const skeletonMeasureRef = useRef<HTMLDivElement | null>(null)
  const [generatedHtml, setGeneratedHtml] = useState('')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  useEffect(() => {
    return () => {
      if (playTimerRef.current) clearTimeout(playTimerRef.current)
    }
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-capture live skeleton HTML whenever active scenario or controls change
  useEffect(() => {
    const el = skeletonMeasureRef.current
    if (!el) return
    const firstChild = el.firstElementChild
    if (firstChild) {
      setGeneratedHtml(formatHtml(firstChild.outerHTML))
    }
  }, [scenario, profileVariant, statsCount, stageMode])

  const jumpToSection = (id: SectionId) => {
    setActiveSection(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const jumpToScenario = (id: ScenarioId) => {
    setScenario(id)
    if (stageMode === 'suspense') setStageMode('split')
    setActiveSection('playground')
    document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' })
  }

  const runPlaygroundSuspense = () => {
    if (playTimerRef.current) clearTimeout(playTimerRef.current)

    let msg = `Loading ${scenario} demo`
    if (msg === lastPlayStatusRef.current) msg += '\u00A0'
    lastPlayStatusRef.current = msg
    setPlayStatus(msg)

    const p = new Promise<void>((resolve) => {
      playTimerRef.current = setTimeout(() => {
        setPlayPending(false)
        setPlayStatus('')
        resolve()
      }, 1200)
    })

    setPlayPending(true)
    setPlayPromise(p)
    setStageMode('suspense')
  }

  const scenarios: Record<
    ScenarioId,
    {
      label: string
      title: string
      summary: string
      usageCode: string
      viewCode: string
      controls?: ReactNode
      wide?: boolean
      renderReal: () => ReactNode
      renderSkeleton: () => ReactNode
    }
  > = {
    suspense: {
      label: 'Suspense + use()',
      title: 'Zero-branch React 19 Suspense fallback',
      summary:
        'Keep data fetching in a thin wrapper and generate the fallback straight from your View. Portrait <img> tags swap to a transparent SVG data URI so no broken-image icon appears.',
      usageCode: `import { Suspense, use } from 'react'
import { withStencil } from 'react-stencilize'
import { UserView, type UserData } from './User/View'

const UserSkeleton = withStencil(UserView)

function User({ promise }: { promise: Promise<UserData> }) {
  const user = use(promise)
  return <UserView user={user} />
}

export function Card({ promise }: { promise: Promise<UserData> }) {
  return (
    <Suspense fallback={<UserSkeleton />}>
      <User promise={promise} />
    </Suspense>
  )
}`,
      viewCode: userViewSource,
      renderReal: () => <UserView user={sampleUser} />,
      renderSkeleton: () => <SkeletonUser />,
    },
    variants: {
      label: 'Variants & Layouts',
      title: 'Pass layout props straight into skeletons',
      summary:
        'Generated skeletons accept DeepPartial<P>. Pass layout-affecting props like variant="compact" directly — omitted fields stay Safe Proxies, and cva / tailwind-variants defaultVariants work with zero View guards.',
      usageCode: `import { repeat, withStencil } from 'react-stencilize'
import { ProfileCardView } from './ProfileCard/View'

const ProfileSkeleton = withStencil(ProfileCardView, {
  defaults: {
    variant: undefined, // activates tv() defaultVariants
    profile: { socials: repeat(3) },
  },
})

// Override layout variant at render time
<ProfileSkeleton variant="${profileVariant}" />`,
      viewCode: profileCardViewSource,
      controls: (
        <div className="inline-flex rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] p-0.5">
          {(['default', 'compact'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setProfileVariant(v)}
              className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                profileVariant === v
                  ? 'bg-[var(--c-canvas)] text-[var(--c-fg)]'
                  : 'text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      ),
      renderReal: () => <ProfileCardView profile={sampleProfile} variant={profileVariant} />,
      renderSkeleton: () => <SkeletonProfileCard variant={profileVariant} />,
    },
    lists: {
      label: 'Lists & repeat()',
      title: 'Automatic .map() expansion without key warnings',
      summary:
        'Use the declarative <Stencil as={StatsView} repeat={n} /> inline without pre-creating an HOC. Virtual .map() calls expand cleanly to the exact grid count with deduplicated React keys.',
      usageCode: `import { Suspense } from 'react'
import { Stencil } from 'react-stencilize'
import { StatsView } from './Stats/View'

// No HOC boilerplate required; .map() repeats ${statsCount} times automatically
<Suspense fallback={<Stencil as={StatsView} repeat={${statsCount}} />}>
  <Stats dataPromise={statsPromise} />
</Suspense>`,
      viewCode: statsViewSource,
      wide: true,
      controls: (
        <div className="inline-flex rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] p-0.5 tabular-nums">
          {([2, 4] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStatsCount(n)}
              className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                statsCount === n
                  ? 'bg-[var(--c-canvas)] text-[var(--c-fg)]'
                  : 'text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
              }`}
            >
              repeat={n}
            </button>
          ))}
        </div>
      ),
      renderReal: () => <StatsView data={sampleStats} />,
      renderSkeleton: () => <Stencil as={StatsView} repeat={statsCount} />,
    },
    hooks: {
      label: 'Hooks & Nested',
      title: 'useState, useMemo, useId, onClick, and nested children',
      summary:
        'Every stenciled component runs in its own isolated React fiber. Interactive Hooks execute safely, nested <StatusBadge /> children are recursively stenciled, and onClick handlers are stripped.',
      usageCode: `import { repeat, withStencil } from 'react-stencilize'
import { ReleasePanelView } from './ReleasePanel/View'

// Hooks (useState, useMemo, useId) + nested <StatusBadge /> all sanitize cleanly
const ReleasePanelSkeleton = withStencil(ReleasePanelView, {
  defaults: {
    releases: repeat(3, (i) => ({
      status: i === 0 ? 'stable' : 'beta',
    })),
  },
})

<ReleasePanelSkeleton />`,
      viewCode: releasePanelViewSource,
      renderReal: () => (
        <ReleasePanelView projectName="react-stencilize" releases={sampleReleases} />
      ),
      renderSkeleton: () => <SkeletonReleasePanel />,
    },
    'plain-css': {
      label: 'Plain CSS',
      title: 'Works with any CSS stack — zero Tailwind dependency',
      summary:
        'react-stencilize ships zero styles. Target [data-stencil] and :empty in plain CSS, CSS Modules, Panda CSS, or Emotion — you own 100% of the visual appearance.',
      usageCode: `import { withStencil } from 'react-stencilize'
import { PlainCssCardView } from './PlainCssCard/View'

const PlainCardSkeleton = withStencil(PlainCssCardView)

/* CSS:
.plain-card[data-stencil] .plain-card__title:empty {
  width: 78%;
  height: 1lh;
  border-radius: 2px;
  background-color: var(--skeleton-color);
}
*/
<PlainCardSkeleton />`,
      viewCode: plainCssCardSource,
      renderReal: () => <PlainCssCardView article={samplePlainArticle} />,
      renderSkeleton: () => <SkeletonPlainCard />,
    },
  }

  const active = scenarios[scenario]

  return (
    <div className="min-h-screen bg-[var(--c-canvas)] text-[var(--c-fg)]">
      {/* Top Bar — Bun-style flat 1px border, zero decorative header icons */}
      <header className="sticky top-0 z-30 border-b border-[var(--c-line)] bg-[var(--c-canvas)]">
        <div className="mx-auto flex h-14 max-w-[92rem] items-center justify-between px-5 lg:px-8">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => jumpToSection('overview')}
              className="flex items-baseline gap-2 cursor-pointer"
            >
              <span className="font-display-condensed text-xl tracking-tight text-[var(--c-fg)]">
                react-stencilize
              </span>
              <span className="rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--c-fg-muted)]">
                v2.0
              </span>
            </button>

            <nav className="hidden h-14 items-center gap-1 md:flex" aria-label="Main sections">
              {(
                [
                  ['overview', 'Docs'],
                  ['how-it-works', 'Styling'],
                  ['playground', 'Playground'],
                  ['api', 'Reference'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => jumpToSection(id)}
                  className={`flex h-full items-center border-b-2 px-3 text-sm font-medium transition-colors cursor-pointer ${
                    activeSection === id
                      ? 'border-[var(--c-accent)] text-[var(--c-fg)]'
                      : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="rounded-[3px] border border-[var(--c-line)] bg-[var(--c-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--c-fg-muted)] transition-colors hover:border-[var(--c-line-strong)] hover:text-[var(--c-fg)] cursor-pointer"
            >
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <a
              href="https://github.com/t4y3/react-stencilize"
              target="_blank"
              rel="noreferrer"
              className="rounded-[3px] border border-[var(--c-line)] bg-[var(--c-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--c-fg-muted)] transition-colors hover:border-[var(--c-line-strong)] hover:text-[var(--c-fg)]"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={() => {
                setActiveSection('overview')
                document.getElementById('install')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className="rounded-[3px] bg-[var(--c-slab)] px-3.5 py-1.5 text-xs font-semibold text-[var(--c-on-slab)] transition-opacity hover:opacity-85 cursor-pointer"
            >
              Install
            </button>
          </div>
        </div>
      </header>

      {/* Docs Shell: Sticky Left Sidebar + Main Content Column */}
      <div className="mx-auto flex max-w-[92rem]">
        <aside className="hidden w-64 shrink-0 border-r border-[var(--c-line)] px-5 py-8 lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto">
          <nav aria-label="Documentation sidebar" className="space-y-7 text-sm">
            <div>
              <p className="mb-2 font-semibold text-[var(--c-fg)]">Get Started</p>
              <ul className="border-l border-[var(--c-line)]">
                {(
                  [
                    ['overview', 'Welcome'],
                    ['how-it-works', 'Runtime & CSS'],
                    ['compare', 'Before / After'],
                  ] as const
                ).map(([id, label]) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => jumpToSection(id)}
                      className={`-ml-px block w-full border-l-2 py-1.5 pl-3.5 text-left transition-colors cursor-pointer ${
                        activeSection === id
                          ? 'border-[var(--c-accent)] font-semibold text-[var(--c-fg)]'
                          : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-2 font-semibold text-[var(--c-fg)]">Live Playground</p>
              <ul className="border-l border-[var(--c-line)]">
                {(Object.keys(scenarios) as ScenarioId[]).map((id) => {
                  const isCurrent = activeSection === 'playground' && scenario === id
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => jumpToScenario(id)}
                        className={`-ml-px block w-full border-l-2 py-1.5 pl-3.5 text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'border-[var(--c-accent)] font-semibold text-[var(--c-fg)]'
                            : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                        }`}
                      >
                        {scenarios[id].label}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div>
              <p className="mb-2 font-semibold text-[var(--c-fg)]">Reference</p>
              <ul className="border-l border-[var(--c-line)]">
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('api')}
                    className={`-ml-px block w-full border-l-2 py-1.5 pl-3.5 text-left transition-colors cursor-pointer ${
                      activeSection === 'api'
                        ? 'border-[var(--c-accent)] font-semibold text-[var(--c-fg)]'
                        : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                    }`}
                  >
                    StencilOptions API
                  </button>
                </li>
              </ul>
            </div>
          </nav>
        </aside>

        {/* Main Documentation & Playground Article */}
        <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 lg:px-14">
          <article className="mx-auto max-w-4xl space-y-16">
            {/* 1. Overview & Live Proof */}
            <section id="overview" className="scroll-mt-20 space-y-6">
              <div className="space-y-3">
                <h1 className="font-display-condensed text-balance text-4xl text-[var(--c-fg)] sm:text-5xl">
                  One component. Zero skeleton boilerplate.
                </h1>
                <p className="max-w-2xl text-base text-[var(--c-fg-muted)] sm:text-lg">
                  Wrap any React component with{' '}
                  <code className="rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--c-fg)]">
                    withStencil(View)
                  </code>{' '}
                  to render a layout-accurate, accessible skeleton inside{' '}
                  <code className="rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--c-fg)]">
                    {'<Suspense>'}
                  </code>{' '}
                  — without duplicating markup or adding loading branches.
                </p>
              </div>

              <div id="install" className="scroll-mt-20 max-w-md">
                <InstallCommandBar />
              </div>

              <OverviewLiveStage />

              {/* 2x2 Bun-style Quick Jump Grid */}
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                {(
                  [
                    {
                      id: 'suspense' as const,
                      title: 'React 19 Suspense + use()',
                      desc: 'Drop generated skeletons straight into Suspense fallbacks with built-in aria-busy and inert.',
                      cmd: 'withStencil(UserView)',
                    },
                    {
                      id: 'variants' as const,
                      title: 'Partial Props & Variants',
                      desc: 'Pass layout props like variant="compact" directly while keeping data fields Safe Proxies.',
                      cmd: '<ProfileSkeleton variant="compact" />',
                    },
                    {
                      id: 'lists' as const,
                      title: 'Lists & repeat()',
                      desc: 'Expand .map() grids inline with deduplicated keys and zero boilerplate HOCs.',
                      cmd: '<Stencil as={StatsView} repeat={4} />',
                    },
                    {
                      id: 'hooks' as const,
                      title: 'Hooks & Nested Children',
                      desc: 'Isolated React fibers sanitize useState, useMemo, useId, and nested components safely.',
                      cmd: 'useIsStencil()',
                    },
                  ] as const
                ).map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => jumpToScenario(card.id)}
                    className="group flex flex-col justify-between rounded-[3px] border border-[var(--c-line)] bg-[var(--c-surface)] p-4 text-left transition-colors hover:border-[var(--c-accent)] cursor-pointer"
                  >
                    <div>
                      <h2 className="text-sm font-bold text-[var(--c-fg)]">{card.title}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--c-fg-muted)]">
                        {card.desc}
                      </p>
                    </div>
                    <p className="mt-3 font-mono text-[11px] text-[var(--c-fg-muted)] transition-colors group-hover:text-[var(--c-accent)]">
                      {card.cmd} &rarr;
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* 2. Runtime vs CSS Responsibility */}
            <section
              id="how-it-works"
              className="scroll-mt-20 space-y-5 border-t border-[var(--c-line)] pt-12"
            >
              <div className="space-y-2">
                <h2 className="font-display-condensed text-3xl text-[var(--c-fg)]">
                  Runtime structure, your CSS
                </h2>
                <p className="max-w-2xl text-sm text-[var(--c-fg-muted)] sm:text-base">
                  <code className="font-mono text-[var(--c-fg)]">react-stencilize</code> ships{' '}
                  <strong className="font-semibold text-[var(--c-fg)]">zero CSS</strong>. At runtime
                  it renders your View with a Safe Proxy, collapses dynamic content to{' '}
                  <code className="font-mono text-[var(--c-fg)]">:empty</code>, strips event
                  handlers, replaces Proxy{' '}
                  <code className="font-mono text-[var(--c-fg)]">&lt;img&gt;</code> sources with a
                  transparent SVG, and sets{' '}
                  <code className="font-mono text-[var(--c-fg)]">
                    data-stencil aria-busy=&quot;true&quot; aria-hidden=&quot;true&quot; inert
                  </code>
                  .
                </p>
              </div>

              {/* Bun-style underline tabs */}
              <div>
                <div className="mb-3 flex border-b border-[var(--c-line)]">
                  {(
                    [
                      ['plain', 'Plain CSS (:empty + [data-stencil])'],
                      ['tailwind', 'tailwindcss-skeleton-screen'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCssTab(id)}
                      className={`-mb-px border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        cssTab === id
                          ? 'border-[var(--c-accent)] text-[var(--c-fg)]'
                          : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <CodeBlock
                  code={cssTab === 'plain' ? PLAIN_CSS_SNIPPET : TW_SKELETON_SNIPPET}
                  lang="css"
                  darkMode={darkMode}
                  maxHeight="max-h-[260px]"
                />
              </div>
            </section>

            {/* 3. Interactive Playground + Live Generated HTML Inspector */}
            <section
              id="playground"
              className="scroll-mt-20 space-y-5 border-t border-[var(--c-line)] pt-12"
            >
              <output className="sr-only" aria-live="polite">
                {playStatus}
              </output>

              <div className="space-y-2">
                <h2 className="font-display-condensed text-3xl text-[var(--c-fg)]">
                  Interactive Playground
                </h2>
                <p className="max-w-2xl text-sm text-[var(--c-fg-muted)] sm:text-base">
                  Compare Real Component vs. Generated Stencil side-by-side and inspect the live
                  sanitized DOM output for each scenario.
                </p>
              </div>

              {/* Scenario underline tabs */}
              <div
                role="tablist"
                aria-label="Playground scenarios"
                className="flex flex-wrap border-b border-[var(--c-line)]"
              >
                {(Object.keys(scenarios) as ScenarioId[]).map((id) => {
                  const selected = scenario === id
                  return (
                    <button
                      key={id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => {
                        setScenario(id)
                        setActiveSection('playground')
                        if (stageMode === 'suspense') setStageMode('split')
                      }}
                      className={`-mb-px border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                        selected
                          ? 'border-[var(--c-accent)] text-[var(--c-fg)]'
                          : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                      }`}
                    >
                      {scenarios[id].label}
                    </button>
                  )
                })}
              </div>

              {/* Scenario Header + Controls */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <h3 className="text-base font-bold text-[var(--c-fg)]">{active.title}</h3>
                  <p className="mt-1 text-sm text-[var(--c-fg-muted)]">{active.summary}</p>
                </div>
                {active.controls && <div>{active.controls}</div>}
              </div>

              {/* Live Preview Box */}
              <div className="rounded-[3px] border border-[var(--c-line)] bg-[var(--c-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--c-line)] bg-[var(--c-surface)] px-4 py-2.5">
                  <div className="inline-flex rounded-[2px] border border-[var(--c-line)] bg-[var(--c-subtle)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setStageMode('split')}
                      disabled={playPending}
                      className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        stageMode === 'split'
                          ? 'bg-[var(--c-canvas)] text-[var(--c-fg)]'
                          : 'text-[var(--c-fg-muted)] hover:text-[var(--c-fg)] disabled:opacity-50'
                      }`}
                    >
                      Side-by-Side
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageMode('skeleton')}
                      disabled={playPending}
                      className={`rounded-[2px] px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        stageMode === 'skeleton'
                          ? 'bg-[var(--c-canvas)] text-[var(--c-fg)]'
                          : 'text-[var(--c-fg-muted)] hover:text-[var(--c-fg)] disabled:opacity-50'
                      }`}
                    >
                      Skeleton Only
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={runPlaygroundSuspense}
                    disabled={playPending}
                    className="rounded-[3px] bg-[var(--c-slab)] px-3.5 py-1.5 text-xs font-semibold text-[var(--c-on-slab)] transition-opacity hover:opacity-85 disabled:opacity-50 cursor-pointer"
                  >
                    {playPending ? 'Suspending...' : 'Simulate <Suspense>'}
                  </button>
                </div>

                <div className="p-5">
                  <div
                    className={
                      active.wide ? 'w-full space-y-5' : 'mx-auto w-full max-w-md space-y-5'
                    }
                  >
                    {stageMode === 'split' && (
                      <>
                        <div>
                          <div className="mb-1.5 font-mono text-[11px] text-[var(--c-fg-faint)]">
                            REAL COMPONENT
                          </div>
                          {active.renderReal()}
                        </div>
                        <div>
                          <div className="mb-1.5 font-mono text-[11px] text-[var(--c-accent)]">
                            GENERATED STENCIL
                          </div>
                          <div ref={skeletonMeasureRef}>{active.renderSkeleton()}</div>
                        </div>
                      </>
                    )}

                    {stageMode === 'skeleton' && (
                      <div>
                        <div className="mb-1.5 font-mono text-[11px] text-[var(--c-accent)]">
                          GENERATED STENCIL
                        </div>
                        <div ref={skeletonMeasureRef}>{active.renderSkeleton()}</div>
                      </div>
                    )}

                    {stageMode === 'suspense' && (
                      <div>
                        <div className="mb-1.5 font-mono text-[11px] text-[var(--c-accent)]">
                          {playPending
                            ? '<SUSPENSE FALLBACK={<STENCIL />}>'
                            : 'RESOLVED FROM PROMISE'}
                        </div>
                        {playPromise ? (
                          <Suspense
                            fallback={<div ref={skeletonMeasureRef}>{active.renderSkeleton()}</div>}
                          >
                            <DeferredContent
                              promise={playPromise}
                              renderResolved={active.renderReal}
                            />
                          </Suspense>
                        ) : (
                          active.renderReal()
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Code & Live DOM Inspector Tabs */}
              <div>
                <div className="mb-3 flex items-center justify-between border-b border-[var(--c-line)]">
                  <div className="flex">
                    {(
                      [
                        ['usage', 'Stencil Usage'],
                        ['view', 'View.tsx'],
                        ['dom', 'Generated HTML'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCodeTab(id)}
                        className={`-mb-px border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          codeTab === id
                            ? 'border-[var(--c-accent)] text-[var(--c-fg)]'
                            : 'border-transparent text-[var(--c-fg-muted)] hover:text-[var(--c-fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[11px] text-[var(--c-fg-faint)]">
                    {codeTab === 'dom' ? 'Live sanitized DOM' : 'TypeScript'}
                  </span>
                </div>

                {codeTab === 'usage' && (
                  <CodeBlock code={active.usageCode} lang="tsx" darkMode={darkMode} />
                )}
                {codeTab === 'view' && (
                  <CodeBlock code={active.viewCode} lang="tsx" darkMode={darkMode} />
                )}
                {codeTab === 'dom' && (
                  <CodeBlock
                    code={generatedHtml || '<!-- Switch to Side-by-Side or Skeleton Only -->'}
                    lang="html"
                    darkMode={darkMode}
                  />
                )}
              </div>
            </section>

            {/* 4. Before / After Comparison */}
            <section
              id="compare"
              className="scroll-mt-20 space-y-5 border-t border-[var(--c-line)] pt-12"
            >
              <div className="space-y-2">
                <h2 className="font-display-condensed text-3xl text-[var(--c-fg)]">
                  Before / After
                </h2>
                <p className="max-w-2xl text-sm text-[var(--c-fg-muted)] sm:text-base">
                  Replace hand-maintained shadow components with a single{' '}
                  <code className="font-mono text-[var(--c-fg)]">withStencil(View)</code> wrapper.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--c-fg)]">Traditional manual skeleton</span>
                    <span className="font-mono text-[11px] text-[var(--c-fg-faint)]">
                      duplicates layout
                    </span>
                  </div>
                  <CodeBlock
                    code={BEFORE_CODE}
                    lang="tsx"
                    darkMode={darkMode}
                    maxHeight="max-h-[290px]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--c-fg)]">With react-stencilize</span>
                    <span className="font-mono text-[11px] text-[var(--c-accent)]">
                      always in sync
                    </span>
                  </div>
                  <CodeBlock
                    code={AFTER_CODE}
                    lang="tsx"
                    darkMode={darkMode}
                    maxHeight="max-h-[290px]"
                  />
                </div>
              </div>
            </section>

            {/* 5. API Options Table */}
            <section
              id="api"
              className="scroll-mt-20 space-y-5 border-t border-[var(--c-line)] pt-12"
            >
              <div className="space-y-2">
                <h2 className="font-display-condensed text-3xl text-[var(--c-fg)]">
                  StencilOptions API
                </h2>
                <p className="max-w-2xl text-sm text-[var(--c-fg-muted)] sm:text-base">
                  Pass options to{' '}
                  <code className="font-mono text-[var(--c-fg)]">
                    withStencil(Component, options)
                  </code>{' '}
                  or directly as props on{' '}
                  <code className="font-mono text-[var(--c-fg)]">
                    {'<Stencil as={Component} />'}
                  </code>
                  .
                </p>
              </div>

              <div className="overflow-x-auto rounded-[3px] border border-[var(--c-line)]">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[var(--c-line)] bg-[var(--c-subtle)] text-[var(--c-fg-muted)]">
                      <th className="px-4 py-2.5 font-mono text-xs font-semibold">Option</th>
                      <th className="px-4 py-2.5 font-mono text-xs font-semibold">Default</th>
                      <th className="px-4 py-2.5 font-semibold">Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--c-line)]">
                    {OPTIONS_ROWS.map((row) => (
                      <tr key={row.name} className="align-top">
                        <td className="px-4 py-3 font-mono text-xs">
                          <div className="font-semibold text-[var(--c-fg)]">{row.name}</div>
                          <div className="mt-0.5 text-[11px] text-[var(--c-fg-faint)]">
                            {row.type}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[var(--c-accent)]">
                          {row.fallback}
                        </td>
                        <td className="px-4 py-3 text-xs leading-relaxed text-[var(--c-fg-muted)] sm:text-sm">
                          {row.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Footer */}
            <footer className="flex flex-col items-start justify-between gap-3 border-t border-[var(--c-line)] pt-8 pb-6 text-xs text-[var(--c-fg-faint)] sm:flex-row sm:items-center">
              <p>
                <span className="font-semibold text-[var(--c-fg)]">react-stencilize</span> v2.0 —
                MIT License
              </p>
              <div className="flex items-center gap-5">
                <a
                  href="https://github.com/t4y3/react-stencilize"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--c-fg)]"
                >
                  GitHub
                </a>
                <a
                  href="https://github.com/t4y3/tailwindcss-skeleton-screen"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--c-fg)]"
                >
                  tailwindcss-skeleton-screen
                </a>
              </div>
            </footer>
          </article>
        </main>
      </div>
    </div>
  )
}

export default App
