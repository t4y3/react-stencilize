import React from 'react';
import { type RepeatMarker, STENCIL_PROXY, STENCIL_REPEAT } from './types.js';

const EMPTY_ITERATOR = function* (): Generator<never, void, unknown> {
  /* intentionally empty */
};

export interface ProxyConfig {
  readonly repeat: number;
}

/**
 * Returns `true` if `value` is a Safe Proxy created by `react-stencilize`.
 */
export function isStencilProxy(value: unknown): boolean {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return false;
  }
  try {
    return Reflect.get(value, STENCIL_PROXY) === true;
  } catch {
    return false;
  }
}

/**
 * Returns `true` if `value` is a `RepeatMarker` created by `repeat()`.
 */
export function isRepeatMarker(value: unknown): value is RepeatMarker<unknown> {
  return typeof value === 'object' && value !== null && Reflect.get(value, STENCIL_REPEAT) === true;
}

/**
 * Creates a marker instructing the stencil proxy to materialize a real array of `count`
 * Safe Proxy items (optionally merged with per-item overrides).
 *
 * @example
 * <StatsSkeleton data={{ stats: repeat(4) }} />
 * <FeedSkeleton items={repeat(3, (i) => ({ featured: i === 0 }))} />
 */
export function repeat(count: number): RepeatMarker<never>;
export function repeat<const T>(
  count: number,
  itemOverrides: (index: number) => T,
): RepeatMarker<T>;
export function repeat<const T>(count: number, itemOverrides: T): RepeatMarker<T>;
export function repeat<T = never>(
  count: number,
  itemOverrides?: T | ((index: number) => T),
): RepeatMarker<T> {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return {
    [STENCIL_REPEAT]: true,
    count: safeCount,
    itemOverrides,
  };
}

function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
  if (typeof value !== 'object' || value === null || isStencilProxy(value)) {
    return false;
  }
  if (Array.isArray(value) || React.isValidElement(value) || isRepeatMarker(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deeply merges default overrides and runtime overrides.
 * Explicit `undefined` in `runtime` takes precedence over `defaults`.
 */
export function mergeOverrides(
  defaults: Record<PropertyKey, unknown> | undefined,
  runtime: Record<PropertyKey, unknown> | undefined,
): Record<PropertyKey, unknown> | undefined {
  if (!defaults && !runtime) return undefined;
  if (!defaults) return runtime;
  if (!runtime) return defaults;

  const merged: Record<PropertyKey, unknown> = { ...defaults };
  for (const key of Reflect.ownKeys(runtime)) {
    const nextVal = runtime[key];
    const prevVal = merged[key];
    if (isPlainObject(prevVal) && isPlainObject(nextVal)) {
      merged[key] = mergeOverrides(prevVal, nextVal);
    } else {
      merged[key] = nextVal;
    }
  }
  return merged;
}

function assignFallbackKey(value: unknown, index: number, seenKeys: Set<string>): unknown {
  if (!React.isValidElement(value)) return value;
  const rawKey = value.key;
  if (rawKey !== null && rawKey !== '' && !seenKeys.has(rawKey)) {
    seenKeys.add(rawKey);
    return value;
  }
  const fallbackKey = `__stencil_item_${index}`;
  seenKeys.add(fallbackKey);
  return React.cloneElement(value, { key: fallbackKey });
}

function materializeRepeat(marker: RepeatMarker<unknown>, config: ProxyConfig): unknown[] {
  const result: unknown[] = [];
  for (let i = 0; i < marker.count; i++) {
    const rawOverride =
      typeof marker.itemOverrides === 'function' ? marker.itemOverrides(i) : marker.itemOverrides;
    result.push(wrapOverrideValue(rawOverride, config));
  }
  return result;
}

function wrapOverrideValue(value: unknown, config: ProxyConfig): unknown {
  if (isRepeatMarker(value)) {
    return materializeRepeat(value, config);
  }
  if (Array.isArray(value)) {
    return value.map((item) => wrapOverrideValue(item, config));
  }
  if (isPlainObject(value)) {
    return createStencilProxy(value, config);
  }
  if (value === undefined) {
    return createVirtualProxy(config);
  }
  return value;
}

function createVirtualProxy(config: ProxyConfig): unknown {
  type SafeFn = (...args: unknown[]) => unknown;
  const childCache = new Map<PropertyKey, unknown>();
  let callResultCache: unknown | undefined;

  const makeItems = (count: number): unknown[] =>
    Array.from({ length: count }, () => createVirtualProxy(config));

  const runMap = (cb: unknown, thisArg: unknown, flatten: boolean): unknown[] => {
    if (typeof cb !== 'function' || config.repeat <= 0) return [];
    const items = makeItems(config.repeat);
    const seenKeys = new Set<string>();
    const results: unknown[] = [];
    for (let i = 0; i < items.length; i++) {
      try {
        const mapped = (cb as (item: unknown, idx: number, arr: unknown[]) => unknown).call(
          thisArg,
          items[i],
          i,
          items,
        );
        if (flatten && Array.isArray(mapped)) {
          for (let j = 0; j < mapped.length; j++) {
            results.push(assignFallbackKey(mapped[j], i * 1000 + j, seenKeys));
          }
        } else {
          results.push(assignFallbackKey(mapped, i, seenKeys));
        }
      } catch {
        // Never allow user map callbacks to crash skeleton rendering
      }
    }
    return results;
  };

  const fnTarget: SafeFn = () => undefined;

  const handler: ProxyHandler<SafeFn> = {
    get(_target, prop) {
      if (prop === STENCIL_PROXY) return true;
      if (prop === 'then' || prop === '$$typeof' || prop === 'ref' || prop === 'key') {
        return undefined;
      }
      if (prop === 'style') return {};
      if (prop === 'length') return 0;
      if (prop === 'toString' || prop === 'valueOf' || prop === 'toJSON') return () => '';
      if (prop === Symbol.toPrimitive) {
        return (hint?: string) => (hint === 'number' ? 0 : '');
      }
      if (prop === Symbol.toStringTag) return 'StencilProxy';
      if (prop === Symbol.iterator) return EMPTY_ITERATOR;

      // Array-safe methods
      if (prop === 'map') {
        return (cb: unknown, thisArg?: unknown) => runMap(cb, thisArg, false);
      }
      if (prop === 'flatMap') {
        return (cb: unknown, thisArg?: unknown) => runMap(cb, thisArg, true);
      }
      if (prop === 'join') return () => '';
      if (prop === 'forEach') return () => undefined;
      if (prop === 'some' || prop === 'every' || prop === 'includes') return () => false;
      if (prop === 'indexOf' || prop === 'lastIndexOf' || prop === 'findIndex') return () => -1;
      if (prop === 'reduce' || prop === 'reduceRight') {
        return (_cb: unknown, initialValue?: unknown) =>
          initialValue !== undefined ? initialValue : createVirtualProxy(config);
      }
      if (prop === 'slice') {
        return (start?: number, end?: number) => {
          if (typeof end === 'number' && Number.isFinite(end)) {
            const from =
              typeof start === 'number' && Number.isFinite(start) ? Math.max(0, start) : 0;
            const bounded = Math.max(0, Math.min(config.repeat, end - from));
            return createVirtualProxy({ ...config, repeat: bounded });
          }
          return createVirtualProxy(config);
        };
      }

      if (childCache.has(prop)) {
        return childCache.get(prop);
      }
      const child = createVirtualProxy(config);
      childCache.set(prop, child);
      return child;
    },
    apply() {
      if (callResultCache === undefined) {
        callResultCache = createVirtualProxy(config);
      }
      return callResultCache;
    },
    ownKeys() {
      return [];
    },
    getOwnPropertyDescriptor() {
      return undefined;
    },
    has() {
      return false;
    },
  };

  return new Proxy(fnTarget, handler);
}

/**
 * Creates a merge-aware, memoized Safe Proxy object.
 *
 * - Keys explicitly present in `overrides` return their real (or recursively wrapped) values,
 *   including explicit `undefined` (allowing JS default params and `cva`/`tv` `defaultVariants`).
 * - Omitted keys resolve to memoized virtual Safe Proxies that never throw on access or calls
 *   and support `.map()` / `.flatMap()` placeholder expansion.
 */
export function createStencilProxy<P extends object = Record<string, unknown>>(
  overrides?: Record<PropertyKey, unknown>,
  config: ProxyConfig = { repeat: 1 },
): P {
  const source: Record<PropertyKey, unknown> = overrides ?? {};
  const wrappedOverrideCache = new Map<PropertyKey, unknown>();
  const virtualChildCache = new Map<PropertyKey, unknown>();

  const target: Record<PropertyKey, unknown> = {};
  // Copy own keys to target so Proxy ownKeys/descriptor invariants hold cleanly
  for (const key of Reflect.ownKeys(source)) {
    target[key] = source[key];
  }

  const handler: ProxyHandler<Record<PropertyKey, unknown>> = {
    get(_t, prop) {
      if (prop === STENCIL_PROXY) return true;
      if (prop === 'then' || prop === '$$typeof') return undefined;
      if (prop === 'toString' || prop === 'valueOf' || prop === 'toJSON') return () => '';
      if (prop === Symbol.toPrimitive) {
        return (hint?: string) => (hint === 'number' ? 0 : '');
      }
      if (prop === Symbol.toStringTag) return 'StencilProxy';
      if (prop === Symbol.iterator) return EMPTY_ITERATOR;

      if (Object.hasOwn(source, prop)) {
        const raw = source[prop];
        // Explicit `undefined` or primitive/null passes through directly
        if (
          raw === undefined ||
          raw === null ||
          (typeof raw !== 'object' && typeof raw !== 'function')
        ) {
          return raw;
        }
        if (wrappedOverrideCache.has(prop)) {
          return wrappedOverrideCache.get(prop);
        }
        let wrapped: unknown;
        if (isRepeatMarker(raw)) {
          wrapped = materializeRepeat(raw, config);
        } else if (Array.isArray(raw)) {
          wrapped = raw.map((item) => wrapOverrideValue(item, config));
        } else if (isPlainObject(raw)) {
          wrapped = createStencilProxy(raw, config);
        } else {
          wrapped = raw;
        }
        wrappedOverrideCache.set(prop, wrapped);
        return wrapped;
      }

      if (prop === 'ref' || prop === 'key') return undefined;
      if (prop === 'style') return {};

      if (virtualChildCache.has(prop)) {
        return virtualChildCache.get(prop);
      }
      const child = createVirtualProxy(config);
      virtualChildCache.set(prop, child);
      return child;
    },
    has(_t, prop) {
      return Object.hasOwn(source, prop);
    },
    ownKeys() {
      return Reflect.ownKeys(source);
    },
    getOwnPropertyDescriptor(_t, prop) {
      if (!Object.hasOwn(source, prop)) return undefined;
      return {
        configurable: true,
        enumerable: true,
        writable: true,
        value: source[prop],
      };
    },
  };

  return new Proxy(target, handler) as P;
}
