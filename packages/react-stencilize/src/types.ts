import type React from 'react';

export const STENCIL_PROXY = Symbol.for('react-stencilize.proxy');
export const STENCIL_REPEAT = Symbol.for('react-stencilize.repeat');
export const STENCIL_WRAPPED = Symbol.for('react-stencilize.wrapped');

export type Primitive = string | number | boolean | bigint | symbol | null | undefined;

type Builtin =
  | Primitive
  | ((...args: never[]) => unknown)
  | Date
  | RegExp
  | Map<unknown, unknown>
  | Set<unknown>
  | React.ReactElement;

/**
 * Marker returned by `repeat(count, itemOverrides?)` to materialize a placeholder array
 * of a specific length inside `defaults` or skeleton props.
 */
export interface RepeatMarker<out T = never> {
  readonly [STENCIL_REPEAT]: true;
  readonly count: number;
  readonly itemOverrides?: T | ((index: number) => T);
}

/**
 * Recursive partial type that preserves primitives, functions, built-ins, and React elements,
 * while allowing `RepeatMarker` anywhere an array is expected.
 */
export type DeepPartial<T> = T extends Builtin
  ? T
  : T extends ReadonlyArray<infer U>
    ? ReadonlyArray<DeepPartial<U>> | RepeatMarker<DeepPartial<U>>
    : T extends object
      ? { [K in keyof T]?: DeepPartial<T[K]> }
      : T;

export interface StencilA11yOptions {
  /**
   * Set `aria-busy="true"` on the stencil root host element(s).
   * @default true
   */
  busy?: boolean;
  /**
   * Set `inert` on the stencil root host element(s) to block focus and pointer interaction.
   * @default true
   */
  inert?: boolean;
  /**
   * Set `aria-hidden="true"` on the stencil root host element(s).
   * @default true
   */
  hidden?: boolean;
}

export interface StencilOptions<P extends object = Record<string, unknown>> {
  /**
   * Default prop overrides merged with Safe Proxy fallbacks.
   * Real values (including explicit `undefined`) are passed through untouched,
   * while omitted paths resolve to Safe Proxies.
   */
  defaults?: DeepPartial<P>;
  /**
   * Number of placeholder items generated when a component calls `.map()` or `.flatMap()`
   * on an unspecified array prop. Set to `0` to suppress virtual list items.
   * @default 1
   */
  repeat?: number;
  /**
   * Preserve hardcoded static text/number nodes (such as labels `"Name:"`) while collapsing
   * dynamic Proxy-derived values to empty.
   * When `false`, all text/number nodes collapse so CSS `:empty` rules match cleanly.
   * @default false
   */
  preserveStaticText?: boolean;
  /**
   * Accessibility and interaction blocking on the stencil root host element(s).
   * @default true
   */
  a11y?: boolean | StencilA11yOptions;
  /**
   * Data attribute added to the stencil root host element(s) so CSS can target `[data-stencil]`
   * in addition to `:empty`. Pass `false` to disable.
   * @default 'data-stencil'
   */
  dataAttribute?: string | false;
  /**
   * Replacement strategy for `<img>` `src` when it originates from a Proxy or is empty.
   * - `'transparent'`: 1x1 transparent SVG data URI (prevents broken-image icons & network fetches)
   * - `'omit'`: omit the `src` attribute completely
   * - custom string: use the provided URL or data URI
   * @default 'transparent'
   */
  imagePlaceholder?: 'transparent' | 'omit' | (string & {});
  /**
   * Maximum recursion depth when stenciling nested custom React components.
   * @default 16
   */
  maxDepth?: number;
}

export interface ResolvedStencilOptions {
  readonly repeat: number;
  readonly preserveStaticText: boolean;
  readonly a11y: Required<StencilA11yOptions>;
  readonly dataAttribute: string | false;
  readonly imagePlaceholder: 'transparent' | 'omit' | string;
  readonly maxDepth: number;
}

export type StencilComponent<P extends object> = React.FC<DeepPartial<P>> & {
  readonly [STENCIL_WRAPPED]: true;
};

export type StencilProps<P extends object> = {
  /** Component to render as a skeleton stencil. */
  as: React.ComponentType<P>;
  /** Partial real props merged over Safe Proxy fallbacks. */
  props?: DeepPartial<P>;
} & Omit<StencilOptions<P>, 'defaults'>;
