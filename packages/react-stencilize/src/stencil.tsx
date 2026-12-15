import React from 'react';
import { createStencilProxy, mergeOverrides } from './proxy.js';
import { isStencilComponent, resolveComponent, sanitizeNode } from './sanitize.js';
import {
  type DeepPartial,
  type ResolvedStencilOptions,
  STENCIL_WRAPPED,
  type StencilA11yOptions,
  type StencilComponent,
  type StencilOptions,
  type StencilProps,
} from './types.js';

const StencilContext = React.createContext<boolean>(false);

/**
 * Returns `true` when the current component is rendering inside a `withStencil` or `<Stencil>` tree.
 * Useful when a component with side-effect hooks (e.g. `useEffect`) wants to opt out while stenciling.
 */
export function useIsStencil(): boolean {
  return React.useContext(StencilContext);
}

const componentIds = new WeakMap<object, number>();
let nextComponentId = 1;

function getComponentId(component: unknown): number {
  if (component === null || (typeof component !== 'object' && typeof component !== 'function')) {
    return 0;
  }
  const existing = componentIds.get(component);
  if (existing !== undefined) return existing;
  const id = nextComponentId++;
  componentIds.set(component, id);
  return id;
}

function getComponentDisplayName(component: unknown): string {
  if (component === null || component === undefined) return 'Component';
  const named = component as {
    displayName?: string;
    name?: string;
    type?: unknown;
    render?: unknown;
  };
  if (named.displayName) return named.displayName;
  if (named.name) return named.name;
  if (named.render) return getComponentDisplayName(named.render);
  if (named.type) return getComponentDisplayName(named.type);
  return 'Component';
}

function resolveA11y(a11y: StencilOptions['a11y']): Required<StencilA11yOptions> {
  if (a11y === false) {
    return { busy: false, inert: false, hidden: false };
  }
  if (a11y === true || a11y === undefined) {
    return { busy: true, inert: true, hidden: true };
  }
  return {
    busy: a11y.busy ?? true,
    inert: a11y.inert ?? true,
    hidden: a11y.hidden ?? true,
  };
}

function resolveOptions<P extends object>(
  options?: Omit<StencilOptions<P>, 'defaults'>,
): ResolvedStencilOptions {
  return {
    repeat:
      typeof options?.repeat === 'number' && Number.isFinite(options.repeat)
        ? Math.max(0, Math.floor(options.repeat))
        : 1,
    preserveStaticText: options?.preserveStaticText ?? false,
    a11y: resolveA11y(options?.a11y),
    dataAttribute: options?.dataAttribute === undefined ? 'data-stencil' : options.dataAttribute,
    imagePlaceholder: options?.imagePlaceholder ?? 'transparent',
    maxDepth:
      typeof options?.maxDepth === 'number' && Number.isFinite(options.maxDepth)
        ? Math.max(0, Math.floor(options.maxDepth))
        : 16,
  };
}

interface StencilNodeInternalProps {
  readonly component: React.ComponentType<Record<string, unknown>>;
  readonly overrides: Record<PropertyKey, unknown> | undefined;
  readonly options: ResolvedStencilOptions;
  readonly depth: number;
  readonly isRoot: boolean;
}

/**
 * Isolated React fiber that executes a single component with merged Safe Proxy props
 * and sanitizes its returned VDOM tree.
 *
 * Giving every stenciled component its own fiber ensures React Hooks (`useState`, `useMemo`,
 * `useContext`, `useId`, etc.) execute cleanly in compliance with Rules of Hooks while still
 * allowing full output sanitization and recursive child stenciling.
 */
function StencilNode({
  component,
  overrides,
  options,
  depth,
  isRoot,
}: StencilNodeInternalProps): React.ReactNode {
  const safeProps = createStencilProxy<Record<string, unknown>>(overrides, {
    repeat: options.repeat,
  });

  const resolved = resolveComponent(component);

  const renderNested = (
    nestedComponent: React.ComponentType<Record<string, unknown>>,
    rawProps: Record<string, unknown>,
    key: string | null,
    nextDepth: number,
    nextIsRoot: boolean,
  ): React.ReactNode => {
    const compKey = key !== null ? `${key}` : `__stencil_comp_${getComponentId(nestedComponent)}`;
    return (
      <StencilNode
        key={compKey}
        component={nestedComponent}
        overrides={rawProps}
        options={options}
        depth={nextDepth}
        isRoot={nextIsRoot}
      />
    );
  };

  if (resolved.kind === 'function' || resolved.kind === 'forwardRef') {
    let output: unknown;
    try {
      output =
        resolved.kind === 'forwardRef' ? resolved.fn(safeProps, null) : resolved.fn(safeProps);
    } catch {
      return null;
    }

    return sanitizeNode(output, {
      options,
      depth,
      isRoot,
      renderNested,
    });
  }

  if (resolved.kind === 'class') {
    let output: unknown;
    try {
      const instance = new resolved.ctor(safeProps);
      if (instance.props !== safeProps) {
        Object.defineProperty(instance, 'props', {
          value: safeProps,
          configurable: true,
        });
      }
      output = instance.render();
    } catch {
      return null;
    }

    return sanitizeNode(output, {
      options,
      depth,
      isRoot,
      renderNested,
    });
  }

  return React.createElement(component, safeProps);
}

/**
 * Wraps a React component into a skeleton stencil component.
 *
 * The returned component requires no props, accepts optional `DeepPartial<P>` overrides
 * (such as `variant`, `size`, or `repeat(n)` arrays), sanitizes the output DOM, blocks
 * interaction with `inert`/`aria-busy`/`aria-hidden`, and recursively stencils nested components.
 *
 * @example
 * const UserSkeleton = withStencil(UserView);
 * <Suspense fallback={<UserSkeleton />}>
 *   <User userPromise={promise} />
 * </Suspense>
 *
 * @example
 * const ProfileSkeleton = withStencil(ProfileCardView, {
 *   defaults: { variant: 'default', profile: { socials: repeat(3) } },
 * });
 * <ProfileSkeleton variant="compact" />
 */
export function withStencil<P extends object = Record<string, unknown>>(
  Component: React.ComponentType<P>,
  options?: StencilOptions<NoInfer<P>>,
): StencilComponent<P> {
  if (isStencilComponent(Component)) {
    return Component as unknown as StencilComponent<P>;
  }

  const resolvedOptions = resolveOptions(options);
  const defaultOverrides = options?.defaults as Record<PropertyKey, unknown> | undefined;
  const componentKey = `__stencil_root_${getComponentId(Component)}`;

  const Skeleton: React.FC<DeepPartial<P>> = (runtimeProps) => {
    const runtimeRecord =
      runtimeProps && Reflect.ownKeys(runtimeProps).length > 0
        ? (runtimeProps as Record<PropertyKey, unknown>)
        : undefined;
    const mergedOverrides = mergeOverrides(defaultOverrides, runtimeRecord);

    return (
      <StencilContext.Provider value={true}>
        <StencilNode
          key={componentKey}
          component={Component as React.ComponentType<Record<string, unknown>>}
          overrides={mergedOverrides}
          options={resolvedOptions}
          depth={0}
          isRoot={true}
        />
      </StencilContext.Provider>
    );
  };

  Reflect.set(Skeleton, STENCIL_WRAPPED, true);
  Skeleton.displayName = `Skeleton(${getComponentDisplayName(Component)})`;

  return Skeleton as StencilComponent<P>;
}

/**
 * Declarative component API to render any component as a skeleton stencil inline
 * without pre-creating an HOC via `withStencil`.
 *
 * @example
 * <Suspense fallback={<Stencil as={StatsView} repeat={4} />}>
 *   <Stats dataPromise={promise} />
 * </Suspense>
 */
export function Stencil<P extends object>({
  as: Component,
  props,
  repeat,
  preserveStaticText,
  a11y,
  dataAttribute,
  imagePlaceholder,
  maxDepth,
}: StencilProps<P>): React.ReactNode {
  if (isStencilComponent(Component)) {
    return React.createElement(Component, (props ?? {}) as P);
  }

  const resolvedOptions = resolveOptions<P>({
    repeat,
    preserveStaticText,
    a11y,
    dataAttribute,
    imagePlaceholder,
    maxDepth,
  });

  const overrides = props as Record<PropertyKey, unknown> | undefined;

  return (
    <StencilContext.Provider value={true}>
      <StencilNode
        key={`__stencil_as_${getComponentId(Component)}`}
        component={Component as React.ComponentType<Record<string, unknown>>}
        overrides={overrides}
        options={resolvedOptions}
        depth={0}
        isRoot={true}
      />
    </StencilContext.Provider>
  );
}
