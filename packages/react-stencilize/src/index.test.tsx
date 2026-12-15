import { act, cleanup, render } from '@testing-library/react';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import React, { type CSSProperties, Suspense, use } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { twMerge } from 'tailwind-merge';
import { tv } from 'tailwind-variants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Stencil,
  TRANSPARENT_SVG_DATA_URI,
  createStencilProxy,
  isStencilComponent,
  isStencilProxy,
  repeat,
  useIsStencil,
  withStencil,
} from './index.js';

let errorSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  expect(errorSpy).not.toHaveBeenCalled();
  expect(warnSpy).not.toHaveBeenCalled();
  errorSpy.mockRestore();
  warnSpy.mockRestore();
});

describe('withStencil core & wrappers', () => {
  it('sanitizes host markup from memoized components and strips unsafe props', () => {
    const Profile = React.memo(function Profile(props: {
      user: { name: string; title?: string };
    }) {
      return (
        <section
          className="card"
          data-raw={{ nested: 1 } as unknown as string}
          onMouseDown={() => {}}
        >
          <button type="button" onClick={() => {}}>
            <h1>{props.user.name}</h1>
          </button>
          <p>{props.user.title}</p>
        </section>
      );
    });

    const Skeleton = withStencil(Profile);
    const { container } = render(<Skeleton />);
    const section = container.querySelector('section');

    expect(section).not.toBeNull();
    expect(section?.getAttribute('class')).toBe('card');
    expect(section?.hasAttribute('data-raw')).toBe(false);
    expect(section?.hasAttribute('onmousedown')).toBe(false);
    expect(container.querySelector('button')?.hasAttribute('onclick')).toBe(false);
    expect(section?.hasAttribute('data-stencil')).toBe(true);
    expect(section?.getAttribute('aria-busy')).toBe('true');
    expect(section?.getAttribute('aria-hidden')).toBe('true');
    expect(section?.hasAttribute('inert')).toBe(true);
    expect(container.querySelector('h1')?.textContent).toBe('');
    expect(container.querySelector('p')?.textContent).toBe('');
  });

  it('supports forwardRef and nested memo(forwardRef(...)) components', () => {
    const Inner = React.forwardRef<HTMLDivElement, { label: string }>(
      function ForwardedInner(props, ref) {
        return (
          <div ref={ref} className="box" data-static="ok" data-dyn={props.label}>
            <span>{props.label}</span>
          </div>
        );
      },
    );
    const MemoForward = React.memo(Inner);

    const Skeleton = withStencil(MemoForward);
    expect(Skeleton.displayName).toBe('Skeleton(ForwardedInner)');

    const { container } = render(<Skeleton />);
    const div = container.querySelector('div.box');
    expect(div?.getAttribute('data-static')).toBe('ok');
    expect(div?.hasAttribute('data-dyn')).toBe(false);
    expect(div?.querySelector('span')?.textContent).toBe('');
  });

  it('prevents double-wrapping with withStencil and marks via isStencilComponent', () => {
    function Card() {
      return <div className="card">hello</div>;
    }

    const Skeleton = withStencil(Card);
    const DoubleSkeleton = withStencil(Skeleton);

    expect(isStencilComponent(Card)).toBe(false);
    expect(isStencilComponent(Skeleton)).toBe(true);
    expect(DoubleSkeleton).toBe(Skeleton);
    expect(Skeleton.displayName).toBe('Skeleton(Card)');
  });

  it('supports class components with Safe Proxy and full sanitization', () => {
    class LegacyCard extends React.Component<{ user: { name: string } }> {
      render() {
        return (
          <article className="legacy" onMouseEnter={() => {}}>
            <h2>{this.props.user.name}</h2>
          </article>
        );
      }
    }

    const Skeleton = withStencil(LegacyCard);
    const { container } = render(<Skeleton />);
    const article = container.querySelector('article.legacy');
    expect(article).not.toBeNull();
    expect(article?.hasAttribute('data-stencil')).toBe(true);
    expect(article?.getAttribute('aria-busy')).toBe('true');
    expect(article?.querySelector('h2')?.textContent).toBe('');
  });

  it('applies root a11y and data attributes cleanly to Fragment roots without warnings', () => {
    function MultiRoot({ title, body }: { title: string; body: string }) {
      return (
        <>
          <header>{title}</header>
          <main>{body}</main>
        </>
      );
    }

    const Skeleton = withStencil(MultiRoot);
    const { container } = render(<Skeleton />);
    const header = container.querySelector('header');
    const main = container.querySelector('main');

    expect(header?.hasAttribute('data-stencil')).toBe(true);
    expect(header?.getAttribute('aria-busy')).toBe('true');
    expect(main?.hasAttribute('data-stencil')).toBe(true);
    expect(main?.getAttribute('aria-busy')).toBe('true');
  });

  it('allows configuring or disabling a11y and dataAttribute options', () => {
    function Box({ label }: { label: string }) {
      return <div className="box">{label}</div>;
    }

    const Minimal = withStencil(Box, { a11y: false, dataAttribute: false });
    expect(renderToStaticMarkup(<Minimal />)).toBe('<div class="box"></div>');

    const CustomAttr = withStencil(Box, {
      a11y: { busy: true, hidden: false, inert: false },
      dataAttribute: 'data-skeleton',
    });
    const { container } = render(<CustomAttr />);
    const div = container.querySelector('div.box');
    expect(div?.hasAttribute('data-skeleton')).toBe(true);
    expect(div?.hasAttribute('data-stencil')).toBe(false);
    expect(div?.getAttribute('aria-busy')).toBe('true');
    expect(div?.hasAttribute('aria-hidden')).toBe(false);
    expect(div?.hasAttribute('inert')).toBe(false);
  });
});

describe('partial props & defaults merging', () => {
  it('merges runtime partial props and defaults over Safe Proxy fallbacks', () => {
    type Props = {
      variant?: 'default' | 'compact';
      user: { name: string; role: string };
    };

    function Card({ variant = 'default', user }: Props) {
      return (
        <div className={`card card-${variant}`}>
          <h3>{user.name}</h3>
          <p>{user.role}</p>
        </div>
      );
    }

    const CardSkeleton = withStencil(Card, {
      defaults: { variant: undefined },
    });

    // Explicit `undefined` in defaults activates JS default parameter
    const defaultHtml = renderToStaticMarkup(<CardSkeleton />);
    expect(defaultHtml).toContain('class="card card-default"');

    // Runtime prop overrides defaults while leaving `user` as a Safe Proxy
    const compactHtml = renderToStaticMarkup(<CardSkeleton variant="compact" />);
    expect(compactHtml).toContain('class="card card-compact"');
    expect(compactHtml).toContain('<h3></h3>');
    expect(compactHtml).toContain('<p></p>');
  });

  it('deep-merges nested object defaults with runtime overrides', () => {
    type Props = {
      config: { size: 'sm' | 'lg'; theme: 'light' | 'dark'; label: string };
    };

    function Widget({ config }: Props) {
      return (
        <div className={`${config.size} ${config.theme}`}>
          <span>{config.label}</span>
        </div>
      );
    }

    const Skeleton = withStencil(Widget, {
      defaults: { config: { size: 'lg', theme: 'dark' } },
    });

    const html = renderToStaticMarkup(<Skeleton config={{ theme: 'light' }} />);
    expect(html).toContain('class="lg light"');
    expect(html).toContain('<span></span>');
  });
});

describe('array expansion (.map / .flatMap / repeat)', () => {
  it('expands virtual array .map() using the repeat option without duplicate key warnings', () => {
    function StatGrid({ stats }: { stats: { label: string; value: string }[] }) {
      return (
        <div className="grid">
          {stats.map((stat) => (
            <div key={stat.label} className="stat-card">
              <p>{stat.label}</p>
              <strong>{stat.value}</strong>
            </div>
          ))}
        </div>
      );
    }

    // Default repeat = 1
    const DefaultSkeleton = withStencil(StatGrid);
    const { container: c1 } = render(<DefaultSkeleton />);
    expect(c1.querySelectorAll('.stat-card')).toHaveLength(1);

    // Custom repeat = 4
    const FourSkeleton = withStencil(StatGrid, { repeat: 4 });
    const { container: c4 } = render(<FourSkeleton />);
    expect(c4.querySelectorAll('.stat-card')).toHaveLength(4);

    // repeat = 0 suppresses list items
    const ZeroSkeleton = withStencil(StatGrid, { repeat: 0 });
    const { container: c0 } = render(<ZeroSkeleton />);
    expect(c0.querySelectorAll('.stat-card')).toHaveLength(0);
  });

  it('supports explicit repeat(n) marker with real Array semantics and per-item overrides', () => {
    type Item = { id: string; featured: boolean; title: string };

    function Feed({ items }: { items: Item[] }) {
      return (
        <ul data-is-array={Array.isArray(items)} data-len={items.length}>
          {items.map((item) => (
            <li key={item.id} className={item.featured ? 'featured' : 'normal'}>
              {item.title}
            </li>
          ))}
        </ul>
      );
    }

    const FeedSkeleton = withStencil(Feed);
    const { container } = render(
      <FeedSkeleton
        items={repeat(3, (index) => ({
          featured: index === 0,
        }))}
      />,
    );

    const ul = container.querySelector('ul');
    expect(ul?.getAttribute('data-is-array')).toBe('true');
    expect(ul?.getAttribute('data-len')).toBe('3');
    const listItems = container.querySelectorAll('li');
    expect(listItems).toHaveLength(3);
    expect(listItems[0]?.className).toBe('featured');
    expect(listItems[1]?.className).toBe('normal');
    expect(listItems[2]?.className).toBe('normal');
  });

  it('handles chained filter/slice/flatMap/join/reduce safely on virtual arrays', () => {
    function ComplexList({
      items,
      classes,
    }: {
      items: { name: string; price: number; active: boolean }[];
      classes: string[];
    }) {
      const total = items.reduce((acc, item) => acc + item.price, 0);
      return (
        <div className={classes.join(' ')} data-total={total}>
          {items
            .filter((i) => i.active)
            .slice(0, 2)
            .map((i) => (
              <span key={i.name} className="item">
                {i.name}
              </span>
            ))}
        </div>
      );
    }

    const Skeleton = withStencil(ComplexList, { repeat: 5 });
    const { container } = render(<Skeleton />);
    expect(container.querySelector('div')?.getAttribute('data-total')).toBe('0');
    expect(container.querySelectorAll('.item')).toHaveLength(2);
  });
});

describe('hooks, context, and nested custom components', () => {
  it('fully sanitizes components that use useState, useMemo, and useId', () => {
    function HookedCard({ user }: { user: { name: string } }) {
      const [expanded] = React.useState(false);
      const id = React.useId();
      const summary = React.useMemo(() => `Summary: ${user.name}`, [user.name]);
      return (
        <section id={id} data-expanded={expanded} onMouseEnter={() => {}}>
          <h2>{user.name}</h2>
          <p>{summary}</p>
        </section>
      );
    }

    const Skeleton = withStencil(HookedCard);
    const { container } = render(<Skeleton />);
    const section = container.querySelector('section');

    expect(section?.getAttribute('data-expanded')).toBe('false');
    expect(section?.hasAttribute('data-stencil')).toBe(true);
    expect(section?.querySelector('h2')?.textContent).toBe('');
    expect(section?.querySelector('p')?.textContent).toBe('');
  });

  it('provides useIsStencil() context and preserves user Context.Provider values', () => {
    const ThemeContext = React.createContext('light');

    function ThemeConsumer({ title }: { title: string }) {
      const theme = React.useContext(ThemeContext);
      const isStencil = useIsStencil();
      return (
        <div data-theme={theme} data-in-stencil={isStencil}>
          <span>{title}</span>
        </div>
      );
    }

    function Wrapper({ title }: { title: string }) {
      return (
        <ThemeContext.Provider value="dark">
          <ThemeConsumer title={title} />
        </ThemeContext.Provider>
      );
    }

    // Outside stencil
    const { container: realContainer } = render(<Wrapper title="Real" />);
    expect(realContainer.querySelector('div')?.getAttribute('data-in-stencil')).toBe('false');
    expect(realContainer.querySelector('span')?.textContent).toBe('Real');

    // Inside stencil
    const WrapperSkeleton = withStencil(Wrapper);
    const { container: skelContainer } = render(<WrapperSkeleton />);
    const div = skelContainer.querySelector('div');
    expect(div?.getAttribute('data-theme')).toBe('dark');
    expect(div?.getAttribute('data-in-stencil')).toBe('true');
    expect(div?.hasAttribute('data-stencil')).toBe(true);
    expect(div?.querySelector('span')?.textContent).toBe('');
  });

  it('recursively stencils nested custom components while preserving concrete props', () => {
    function Tag({ label, tone }: { label: string; tone: 'blue' | 'gray' }) {
      return <span className={`tag tag-${tone}`}>{label}</span>;
    }

    function Article({ tags }: { tags: { name: string }[] }) {
      return (
        <article className="article">
          {tags.map((t) => (
            <Tag key={t.name} label={t.name} tone="blue" />
          ))}
        </article>
      );
    }

    const ArticleSkeleton = withStencil(Article, { repeat: 3 });
    const { container } = render(<ArticleSkeleton />);

    const tags = container.querySelectorAll('span.tag.tag-blue');
    expect(tags).toHaveLength(3);
    for (const tag of tags) {
      expect(tag.textContent).toBe('');
      // Only root <article> should carry data-stencil, not nested children
      expect(tag.hasAttribute('data-stencil')).toBe(false);
    }
    expect(container.querySelector('article')?.hasAttribute('data-stencil')).toBe(true);
  });

  it('guards against infinite recursion via maxDepth', () => {
    function TreeNode({ node }: { node: { label: string; child?: { label: string } } }) {
      return (
        <div className="tree-node">
          <span>{node.label}</span>
          {node.child && <TreeNode node={node.child} />}
        </div>
      );
    }

    const TreeSkeleton = withStencil(TreeNode, { maxDepth: 3 });
    const { container } = render(<TreeSkeleton />);
    // depth 0, 1, 2, 3 -> 4 rendered levels, stops cleanly without stack overflow
    expect(container.querySelectorAll('.tree-node').length).toBe(4);
  });

  it('handles runtime errors inside components gracefully without crashing', () => {
    function ThrowingView(): React.ReactNode {
      throw new Error('Unexpected render crash');
    }

    const Skeleton = withStencil(ThrowingView);
    const { container } = render(<Skeleton />);
    expect(container.innerHTML).toBe('');
  });
});

describe('declarative <Stencil /> component', () => {
  it('renders inline without pre-creating an HOC and safely switches components with different hooks', () => {
    function CompA({ text }: { text: string }) {
      const [a] = React.useState('a');
      return (
        <div className="comp-a" data-a={a}>
          {text}
        </div>
      );
    }

    function CompB({ count }: { count: number }) {
      const [b1] = React.useState(1);
      const [b2] = React.useState(2);
      return (
        <section className="comp-b" data-sum={b1 + b2}>
          {count}
        </section>
      );
    }

    const { container, rerender } = render(<Stencil as={CompA} />);
    expect(container.querySelector('.comp-a')?.getAttribute('data-a')).toBe('a');

    // Switching to CompB with different hook count must not violate Rules of Hooks
    rerender(<Stencil as={CompB} />);
    expect(container.querySelector('.comp-b')?.getAttribute('data-sum')).toBe('3');
  });
});

describe('DOM sanitization, media safety, and preserveStaticText', () => {
  it('sanitizes img, video, input, and dangerouslySetInnerHTML safely', () => {
    function RichMedia({
      media,
    }: {
      media: { imgUrl: string; alt: string; videoUrl: string; html: string; inputVal: string };
    }) {
      return (
        <div>
          <img src={media.imgUrl} alt={media.alt} className="avatar ss-object" />
          {/* biome-ignore lint/a11y/useMediaCaption: testing video attribute stripping */}
          <video src={media.videoUrl} controls autoPlay className="vid" />
          {/* biome-ignore lint/a11y/noAutofocus: testing autoFocus stripping */}
          <input value={media.inputVal} onChange={() => {}} autoFocus />
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: testing dangerouslySetInnerHTML stripping */}
          <div className="raw" dangerouslySetInnerHTML={{ __html: media.html }} />
        </div>
      );
    }

    const Skeleton = withStencil(RichMedia);
    const { container } = render(<Skeleton />);

    const img = container.querySelector('img');
    expect(img?.getAttribute('src')).toBe(TRANSPARENT_SVG_DATA_URI);
    expect(img?.getAttribute('alt')).toBe('');
    expect(img?.className).toBe('avatar ss-object');

    const video = container.querySelector('video');
    expect(video?.hasAttribute('src')).toBe(false);
    expect(video?.hasAttribute('controls')).toBe(false);
    expect(video?.hasAttribute('autoplay')).toBe(false);

    const input = container.querySelector('input');
    expect(input?.hasAttribute('value')).toBe(false);
    expect(input?.hasAttribute('autofocus')).toBe(false);

    const raw = container.querySelector('.raw');
    expect(raw?.innerHTML).toBe('');
  });

  it('strips src and srcDoc from iframe elements', () => {
    function Embed({ url }: { url: string }) {
      return <iframe src={url} srcDoc="<p>hi</p>" title="embed" />;
    }

    const Skeleton = withStencil(Embed);
    const html = renderToStaticMarkup(<Skeleton />);
    expect(html).not.toContain('src=');
    expect(html).not.toContain('srcdoc=');
    expect(html).toContain('title="embed"');
  });

  it('supports imagePlaceholder: "omit" and custom placeholder strings', () => {
    function Avatar({ src }: { src: string }) {
      return <img src={src} alt="avatar" className="ss-object" />;
    }

    const OmitSkeleton = withStencil(Avatar, { imagePlaceholder: 'omit' });
    const { container: c1 } = render(<OmitSkeleton />);
    expect(c1.querySelector('img')?.hasAttribute('src')).toBe(false);

    const CustomSkeleton = withStencil(Avatar, { imagePlaceholder: '/placeholder.svg' });
    const { container: c2 } = render(<CustomSkeleton />);
    expect(c2.querySelector('img')?.getAttribute('src')).toBe('/placeholder.svg');
  });

  it('keeps static text when preserveStaticText is true while collapsing dynamic proxy values', () => {
    function LabeledField({ user }: { user: { name: string } }) {
      return (
        <dl>
          <dt>Name:</dt>
          <dd className="val">{user.name}</dd>
        </dl>
      );
    }

    const StripAll = withStencil(LabeledField);
    const { container: c1 } = render(<StripAll />);
    expect(c1.querySelector('dt')?.textContent).toBe('');
    expect(c1.querySelector('.val')?.textContent).toBe('');

    const KeepStatic = withStencil(LabeledField, { preserveStaticText: true });
    const { container: c2 } = render(<KeepStatic />);
    expect(c2.querySelector('dt')?.textContent).toBe('Name:');
    expect(c2.querySelector('.val')?.textContent).toBe('');
  });

  it('preserves safe primitive style properties and drops unsafe ones', () => {
    function Styled({ style }: { style?: CSSProperties }) {
      return (
        <div
          className="box"
          style={
            {
              color: 'blue',
              padding: { left: 1 } as unknown as string,
              width: 50,
              '--flag': 'on',
            } as CSSProperties
          }
        >
          <span style={style}>child</span>
        </div>
      );
    }

    const Skeleton = withStencil(Styled, { a11y: false, dataAttribute: false });
    const html = renderToStaticMarkup(<Skeleton />);
    expect(html).toBe(
      '<div class="box" style="color:blue;width:50px;--flag:on"><span></span></div>',
    );
  });
});

describe('Safe Proxy invariants & memoization', () => {
  it('maintains referential stability and safe coercions', () => {
    const proxy = createStencilProxy<{
      user: { address: { city: () => string }; count: number };
    }>();

    expect(isStencilProxy(proxy)).toBe(true);
    expect(isStencilProxy(proxy.user)).toBe(true);
    expect(proxy.user).toBe(proxy.user);
    expect(proxy.user.address).toBe(proxy.user.address);
    expect((proxy.user as unknown as { then?: unknown }).then).toBeUndefined();
    expect(String(proxy.user.address.city())).toBe('');
    expect(Number(proxy.user.count)).toBe(0);
    expect(JSON.stringify(proxy.user)).toBe('""');
    expect(Object.keys(proxy.user)).toEqual([]);
    expect(Object.entries(proxy.user)).toEqual([]);
    expect([...(proxy.user as unknown as Iterable<unknown>)]).toEqual([]);
  });
});

describe('real CSS utility libraries (clsx, cva, tailwind-merge, tailwind-variants)', () => {
  it('works with clsx and twMerge (cn pattern) and produces exact merged classes', () => {
    function cn(...inputs: unknown[]) {
      return twMerge(clsx(inputs));
    }

    function Box({ className, isActive }: { className?: string; isActive: boolean }) {
      return (
        <div className={cn('px-2 py-1 bg-red-500', isActive && 'px-4', className)}>content</div>
      );
    }

    const Skeleton = withStencil(Box, { defaults: { isActive: false } });
    const { container } = render(<Skeleton />);
    expect(container.querySelector('div')?.className).toBe('px-2 py-1 bg-red-500');

    const { container: activeContainer } = render(
      <Skeleton isActive={true} className="bg-blue-500" />,
    );
    expect(activeContainer.querySelector('div')?.className).toBe('py-1 px-4 bg-blue-500');
  });

  it('works with cva including defaultVariants, compoundVariants, and zero view workarounds', () => {
    const button = cva('btn rounded-md font-medium', {
      variants: {
        intent: {
          primary: 'bg-blue-600 text-white',
          danger: 'bg-red-600 text-white',
        },
        size: {
          sm: 'px-3 py-1.5',
          lg: 'px-6 py-3',
        },
      },
      compoundVariants: [{ intent: 'primary', size: 'lg', class: 'uppercase' }],
      defaultVariants: {
        intent: 'primary',
        size: 'sm',
      },
    });

    function ButtonView({
      intent,
      size,
      label,
    }: {
      intent?: 'primary' | 'danger';
      size?: 'sm' | 'lg';
      label: string;
    }) {
      return (
        <button type="button" className={button({ intent, size })}>
          <span>{label}</span>
        </button>
      );
    }

    // Passing `undefined` defaults lets cva's defaultVariants apply natively!
    const ButtonSkeleton = withStencil(ButtonView, {
      defaults: { intent: undefined, size: undefined },
    });

    const { container: c1 } = render(<ButtonSkeleton />);
    expect(c1.querySelector('button')?.className).toBe(
      'btn rounded-md font-medium bg-blue-600 text-white px-3 py-1.5',
    );

    // Compound variant works via runtime partial props
    const { container: c2 } = render(<ButtonSkeleton size="lg" />);
    expect(c2.querySelector('button')?.className).toBe(
      'btn rounded-md font-medium bg-blue-600 text-white px-6 py-3 uppercase',
    );
  });

  it('works with tailwind-variants slots and defaultVariants cleanly', () => {
    const card = tv({
      slots: {
        base: 'rounded-xl border',
        title: 'font-bold',
        body: 'text-sm',
      },
      variants: {
        variant: {
          default: { base: 'p-6', title: 'text-lg' },
          compact: { base: 'p-4 flex', title: 'text-base' },
        },
      },
      defaultVariants: {
        variant: 'default',
      },
    });

    function ProfileCard({
      profile,
      variant,
    }: {
      profile: { name: string; bio: string; socials: { label: string }[] };
      variant?: 'default' | 'compact';
    }) {
      const styles = card({ variant });
      return (
        <div className={styles.base()}>
          <h3 className={styles.title()}>{profile.name}</h3>
          <p className={styles.body()}>{profile.bio}</p>
          <div className="socials">
            {profile.socials.map((s) => (
              <span key={s.label} className="social">
                {s.label}
              </span>
            ))}
          </div>
        </div>
      );
    }

    const ProfileSkeleton = withStencil(ProfileCard, {
      defaults: { variant: undefined, profile: { socials: repeat(3) } },
    });

    const { container: cDefault } = render(<ProfileSkeleton />);
    expect(cDefault.querySelector('div')?.className).toContain('p-6');
    expect(cDefault.querySelector('h3')?.className).toContain('text-lg');
    expect(cDefault.querySelectorAll('.social')).toHaveLength(3);

    const { container: cCompact } = render(<ProfileSkeleton variant="compact" />);
    expect(cCompact.querySelector('div')?.className).toContain('p-4');
    expect(cCompact.querySelector('div')?.className).toContain('flex');
    expect(cCompact.querySelector('h3')?.className).toContain('text-base');
  });
});

describe('React 19 Suspense + use() integration', () => {
  it('renders stencil fallback while pending and transitions cleanly when resolved', async () => {
    type User = { name: string; bio: string };

    function UserView({ user }: { user: User }) {
      return (
        <section className="user-card">
          <h2>{user.name}</h2>
          <p>{user.bio}</p>
        </section>
      );
    }

    function UserData({ promise }: { promise: Promise<User> }) {
      const user = use(promise);
      return <UserView user={user} />;
    }

    const UserSkeleton = withStencil(UserView);

    let resolveUser!: (u: User) => void;
    const promise = new Promise<User>((resolve) => {
      resolveUser = resolve;
    });

    let rendered!: ReturnType<typeof render>;
    await act(async () => {
      rendered = render(
        <Suspense fallback={<UserSkeleton />}>
          <UserData promise={promise} />
        </Suspense>,
      );
    });
    const { container } = rendered;

    // While pending, skeleton renders with a11y + data-stencil + empty text
    const pendingSection = container.querySelector('section.user-card');
    expect(pendingSection?.hasAttribute('data-stencil')).toBe(true);
    expect(pendingSection?.getAttribute('aria-busy')).toBe('true');
    expect(pendingSection?.hasAttribute('inert')).toBe(true);
    expect(pendingSection?.querySelector('h2')?.textContent).toBe('');

    // Resolve the promise and verify clean transition to real component
    await act(async () => {
      resolveUser({ name: 'Ada Lovelace', bio: 'First programmer' });
      await promise;
    });

    const resolvedSection = container.querySelector('section.user-card');
    expect(resolvedSection?.hasAttribute('data-stencil')).toBe(false);
    expect(resolvedSection?.hasAttribute('aria-busy')).toBe(false);
    expect(resolvedSection?.hasAttribute('inert')).toBe(false);
    expect(resolvedSection?.querySelector('h2')?.textContent).toBe('Ada Lovelace');
    expect(resolvedSection?.querySelector('p')?.textContent).toBe('First programmer');
  });
});
