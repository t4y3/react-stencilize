import React from 'react';
import { isStencilProxy } from './proxy.js';
import { type ResolvedStencilOptions, STENCIL_WRAPPED } from './types.js';

export const TRANSPARENT_SVG_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";

const REACT_MEMO_TYPE = Symbol.for('react.memo');
const REACT_FORWARD_REF_TYPE = Symbol.for('react.forward_ref');
const REACT_LAZY_TYPE = Symbol.for('react.lazy');
const REACT_PROVIDER_TYPE = Symbol.for('react.provider');
const REACT_CONTEXT_TYPE = Symbol.for('react.context');

const EVENT_HANDLER_RE = /^on[A-Z]/;

const IS_REACT_19_OR_LATER = (() => {
  const major = Number.parseInt(React.version.split('.')[0] ?? '18', 10);
  return Number.isFinite(major) && major >= 19;
})();

const INTERACTIVE_VALUE_PROPS = new Set(['value', 'defaultValue', 'checked', 'defaultChecked']);

const MEDIA_BLOCKED_PROPS = new Set(['src', 'poster', 'autoPlay', 'controls', 'loop']);
const IFRAME_BLOCKED_PROPS = new Set(['src', 'srcDoc']);
const IMG_NETWORK_PROPS = new Set(['srcSet', 'loading', 'decoding', 'fetchPriority']);

export type ResolvedComponent =
  | { readonly kind: 'function'; readonly fn: (props: Record<string, unknown>) => unknown }
  | {
      readonly kind: 'forwardRef';
      readonly fn: (props: Record<string, unknown>, ref: null) => unknown;
    }
  | { readonly kind: 'class'; readonly ctor: React.ComponentClass<Record<string, unknown>> }
  | { readonly kind: 'unknown' };

/**
 * Unwraps nested `React.memo` and `React.forwardRef` wrappers to find the underlying
 * callable function or class component.
 */
export function resolveComponent(component: unknown): ResolvedComponent {
  let current: unknown = component;
  const visited = new Set<unknown>();

  while (current !== null && current !== undefined && !visited.has(current)) {
    visited.add(current);

    if (typeof current === 'function') {
      const proto = (current as { prototype?: { isReactComponent?: unknown } }).prototype;
      if (proto && Boolean(proto.isReactComponent)) {
        return { kind: 'class', ctor: current as React.ComponentClass<Record<string, unknown>> };
      }
      return { kind: 'function', fn: current as (props: Record<string, unknown>) => unknown };
    }

    if (typeof current === 'object') {
      const obj = current as { $$typeof?: symbol; type?: unknown; render?: unknown };
      if (obj.$$typeof === REACT_LAZY_TYPE) {
        return { kind: 'unknown' };
      }
      if (obj.$$typeof === REACT_FORWARD_REF_TYPE || typeof obj.render === 'function') {
        if (typeof obj.render === 'function') {
          return {
            kind: 'forwardRef',
            fn: obj.render as (props: Record<string, unknown>, ref: null) => unknown,
          };
        }
      }
      if (obj.$$typeof === REACT_MEMO_TYPE || 'type' in obj) {
        if (obj.type !== undefined) {
          current = obj.type;
          continue;
        }
      }
    }
    break;
  }

  return { kind: 'unknown' };
}

export function isStencilComponent(component: unknown): boolean {
  if (component === null || (typeof component !== 'object' && typeof component !== 'function')) {
    return false;
  }
  return Reflect.get(component, STENCIL_WRAPPED) === true;
}

function isContextProviderType(type: unknown): boolean {
  if (typeof type !== 'object' || type === null) return false;
  const typeofSymbol = (type as { $$typeof?: symbol }).$$typeof;
  return typeofSymbol === REACT_PROVIDER_TYPE || typeofSymbol === REACT_CONTEXT_TYPE;
}

function isPassthroughBoundary(type: unknown): boolean {
  return (
    type === React.Fragment ||
    type === React.StrictMode ||
    type === React.Suspense ||
    type === React.Profiler ||
    isContextProviderType(type)
  );
}

export interface SanitizeContext {
  readonly options: ResolvedStencilOptions;
  readonly depth: number;
  readonly isRoot: boolean;
  readonly renderNested: (
    component: React.ComponentType<Record<string, unknown>>,
    rawProps: Record<string, unknown>,
    key: string | null,
    depth: number,
    isRoot: boolean,
  ) => React.ReactNode;
}

function sanitizeStyle(value: unknown): Record<string, string | number> | undefined {
  if (!value || typeof value !== 'object' || isStencilProxy(value)) {
    return undefined;
  }
  const clean: Record<string, string | number> = {};
  let hasEntries = false;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) {
      clean[k] = v;
      hasEntries = true;
    }
  }
  return hasEntries ? clean : undefined;
}

function resolveImagePlaceholder(
  setting: ResolvedStencilOptions['imagePlaceholder'],
): string | undefined {
  if (setting === 'omit') return undefined;
  if (setting === 'transparent') return TRANSPARENT_SVG_DATA_URI;
  return setting;
}

function sanitizeHostProps(
  tag: string,
  prevProps: Record<string, unknown>,
  ctx: SanitizeContext,
): Record<string, unknown> {
  const nextProps: Record<string, unknown> = {};
  const isImg = tag === 'img';
  const isMedia = tag === 'video' || tag === 'audio';
  const isIframe = tag === 'iframe';
  const isFormControl = tag === 'input' || tag === 'textarea' || tag === 'select';

  let imgSrcPlaceholderized = false;

  for (const key of Object.keys(prevProps)) {
    if (
      key === 'children' ||
      key === 'key' ||
      key === 'ref' ||
      key === 'dangerouslySetInnerHTML' ||
      key === 'autoFocus'
    ) {
      continue;
    }

    // Strip all event handlers (onClick, onChange, onMouseDown, etc.)
    if (EVENT_HANDLER_RE.test(key)) {
      continue;
    }

    const value = prevProps[key];

    if (key === 'style') {
      const cleanStyle = sanitizeStyle(value);
      if (cleanStyle) {
        nextProps.style = cleanStyle;
      }
      continue;
    }

    if (isImg) {
      if (key === 'src') {
        if (isStencilProxy(value) || typeof value !== 'string' || value === '') {
          imgSrcPlaceholderized = true;
          const placeholder = resolveImagePlaceholder(ctx.options.imagePlaceholder);
          if (placeholder !== undefined) {
            nextProps.src = placeholder;
          }
        } else {
          nextProps.src = value;
        }
        continue;
      }
      if (key === 'alt') {
        nextProps.alt = typeof value === 'string' && !isStencilProxy(value) ? value : '';
        continue;
      }
      if (IMG_NETWORK_PROPS.has(key) && isStencilProxy(value)) {
        continue;
      }
    }

    if (isMedia && MEDIA_BLOCKED_PROPS.has(key)) {
      continue;
    }

    if (isIframe && IFRAME_BLOCKED_PROPS.has(key)) {
      continue;
    }

    if (isFormControl && INTERACTIVE_VALUE_PROPS.has(key)) {
      // Avoid React controlled-input warnings when onChange is stripped
      continue;
    }

    if (isStencilProxy(value)) {
      continue;
    }

    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      nextProps[key] = value;
    }
  }

  if (isImg && imgSrcPlaceholderized) {
    for (const prop of IMG_NETWORK_PROPS) {
      delete nextProps[prop];
    }
    if (!('alt' in nextProps)) {
      nextProps.alt = '';
    }
  }

  // Apply root stencil and a11y attributes on the outermost host element(s)
  if (ctx.isRoot) {
    if (ctx.options.dataAttribute) {
      nextProps[ctx.options.dataAttribute] = '';
    }
    if (ctx.options.a11y.busy) {
      nextProps['aria-busy'] = true;
    }
    if (ctx.options.a11y.hidden) {
      nextProps['aria-hidden'] = true;
    }
    if (ctx.options.a11y.inert) {
      nextProps.inert = IS_REACT_19_OR_LATER ? true : '';
    }
  }

  return nextProps;
}

function sanitizeArray(
  items: readonly unknown[],
  ctx: SanitizeContext,
  ensureKeys: boolean,
): React.ReactNode[] {
  const seenKeys = new Set<string>();
  const out: React.ReactNode[] = [];

  for (let i = 0; i < items.length; i++) {
    const sanitized = sanitizeNode(items[i], ctx);
    if (ensureKeys && React.isValidElement(sanitized)) {
      const k = sanitized.key;
      if (k !== null && k !== '' && !seenKeys.has(k)) {
        seenKeys.add(k);
        out.push(sanitized);
      } else {
        const fallbackKey = `__stencil_k_${i}`;
        seenKeys.add(fallbackKey);
        out.push(React.cloneElement(sanitized, { key: fallbackKey }));
      }
    } else {
      out.push(sanitized);
    }
  }

  return out;
}

function sanitizeChildrenArray(items: readonly unknown[], ctx: SanitizeContext): React.ReactNode[] {
  const seenKeys = new Set<string>();
  return items.map((child, i) => {
    if (Array.isArray(child)) {
      return sanitizeArray(child, ctx, true);
    }
    const sanitized = sanitizeNode(child, ctx);
    if (React.isValidElement(sanitized)) {
      const k = sanitized.key;
      if (k === '' || (k !== null && seenKeys.has(k))) {
        const fallbackKey = `__stencil_k_${i}`;
        seenKeys.add(fallbackKey);
        return React.cloneElement(sanitized, { key: fallbackKey });
      }
      if (k !== null) {
        seenKeys.add(k);
      }
    }
    return sanitized;
  });
}

function cloneWithSanitizedChildren(
  element: React.ReactElement<Record<string, unknown>>,
  nextProps: Record<string, unknown>,
  rawChildren: unknown,
  childCtx: SanitizeContext,
): React.ReactElement {
  if (rawChildren === undefined) {
    return React.cloneElement(element, nextProps);
  }

  if (Array.isArray(rawChildren)) {
    const sanitizedChildren = sanitizeChildrenArray(rawChildren, childCtx);
    return React.cloneElement(element, nextProps, ...sanitizedChildren);
  }

  const sanitizedChild = sanitizeNode(rawChildren, childCtx);
  return React.cloneElement(element, nextProps, sanitizedChild);
}

/**
 * Recursively sanitizes a React node tree for skeleton rendering:
 * - Collapses Proxy values and (optionally) static strings/numbers to `null`
 * - Strips event handlers, `dangerouslySetInnerHTML`, `ref`, `autoFocus`, and unsafe props
 * - Handles `<img>`, `<video>`, `<audio>`, `<iframe>`, and form controls safely
 * - Applies `data-stencil` and a11y attributes (`aria-busy`, `aria-hidden`, `inert`) on root host elements
 * - Delegates nested custom components to `ctx.renderNested` (isolated React fibers up to `maxDepth`)
 */
export function sanitizeNode(node: unknown, ctx: SanitizeContext): React.ReactNode {
  if (node == null || typeof node === 'boolean') {
    return null;
  }

  if (isStencilProxy(node)) {
    return null;
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return ctx.options.preserveStaticText ? node : null;
  }

  if (Array.isArray(node)) {
    return sanitizeArray(node, ctx, true);
  }

  if (!React.isValidElement(node)) {
    return null;
  }

  const element = node as React.ReactElement<Record<string, unknown>>;
  const type = element.type;
  const prevProps = (element.props ?? {}) as Record<string, unknown>;

  // 1. Host DOM / SVG elements
  if (typeof type === 'string') {
    const nextProps = sanitizeHostProps(type, prevProps, ctx);
    const childCtx: SanitizeContext = ctx.isRoot ? { ...ctx, isRoot: false } : ctx;
    // Create a fresh element for host tags so removed props (like onClick / data-raw / ref)
    // are genuinely omitted instead of carried over by React.cloneElement!
    const rawChildren = prevProps.children;
    const keyProps = element.key !== null ? { ...nextProps, key: element.key } : nextProps;

    if (rawChildren === undefined) {
      return React.createElement(type, keyProps);
    }
    if (Array.isArray(rawChildren)) {
      const sanitizedChildren = sanitizeChildrenArray(rawChildren, childCtx);
      return React.createElement(type, keyProps, ...sanitizedChildren);
    }
    return React.createElement(type, keyProps, sanitizeNode(rawChildren, childCtx));
  }

  // 2. React structural boundaries (Fragment, Context.Provider, StrictMode, Suspense, Profiler)
  if (isPassthroughBoundary(type)) {
    const boundaryProps: Record<string, unknown> = {};
    if (element.key !== null) {
      boundaryProps.key = element.key;
    }
    // Preserve provider `value`, Suspense `fallback`, Profiler props
    if (type !== React.Fragment) {
      for (const k of Object.keys(prevProps)) {
        if (k !== 'children' && k !== 'key' && k !== 'ref') {
          boundaryProps[k] = prevProps[k];
        }
      }
    }
    return cloneWithSanitizedChildren(element, boundaryProps, prevProps.children, ctx);
  }

  // 3. Already-stenciled component: render as-is to prevent double-wrapping
  if (isStencilComponent(type)) {
    return element;
  }

  // 4. Nested custom component: delegate to an isolated StencilNode fiber
  if (ctx.depth >= ctx.options.maxDepth) {
    return null;
  }

  return ctx.renderNested(
    type as React.ComponentType<Record<string, unknown>>,
    prevProps,
    element.key,
    ctx.depth + 1,
    ctx.isRoot,
  );
}
