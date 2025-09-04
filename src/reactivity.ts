/* --- Reactivity Model --- */
type Subscriber = () => void;
type Cleanup = () => void;
type Dispose = () => void;

interface EffectContext {
  subscriber: Subscriber | null;
  cleanup: Cleanup | null;
  dependencies: Set<Set<EffectContext>>;
}

let isBatching = false;
const effectQueue = new Set<EffectContext>();

/**
 * Clears all dependencies for an effect context
 * and removes the context from all dependency sets
 *
 * @param {EffectContext} ctx The effect context to reset
 */
function resetDependencies(ctx: EffectContext) {
  ctx.dependencies.forEach(dependency => {
    dependency.delete(ctx);
  });
  ctx.dependencies.clear();
}

// Executes all effects currently in the queue
function flushEffects() {
  const effects = [...effectQueue];
  effectQueue.clear();

  for (const ctx of effects) {
    if (typeof ctx.subscriber === 'function') {
      ctx.subscriber();
    } else {
      resetDependencies(ctx);
    }
  }
}

/**
 * Executes a function in a batch, ensuring that all signal updates
 * within this function only trigger effects once
 *
 * @param fn {() => void} fn The function to execute in a batch
 *
 * @example
 * ```ts
 * const [x, setX] = createSignal(0);
 * const [y, setY] = createSignal(0);
 *
 * createEffect(() => {
 *   console.log('Sum:', x() + y());
 * });
 *
 * // Without batching, the effect triggers twice
 * // With batching, it triggers only once
 * createBatch(() => {
 *   setX(1);
 *   setY(2);
 * }); // Log: Sum: 3
 * ```
 */
export function createBatch(fn: () => void) {
  const wasBatching = isBatching;
  isBatching = true;

  try {
    fn();
  } finally {
    isBatching = wasBatching;
    if (!isBatching) {
      flushEffects();
    }
  }
}

/**
 * Creates a reactive effect that automatically re-executes
 * when its dependencies change
 *
 * @param {Subscriber} fn Function to execute, can return a cleanup function
 * @returns {Dispose} Function to manually detach the effect from its dependencies
 *
 * @example
 * ```ts
 * const [count, setCount] = createSignal(0);
 *
 * const disposeEffect = createEffect(() => {
 *   const value = count();
 *   console.log('Count is', value);
 *
 *   return () => {
 *     console.log('Count was', value);
 *   };
 * });
 *
 * setCount(21); // Logs: Count was 0, Count is 21
 * disposeEffect(); // Log: Count is 21
 * setCount(42); // Nothing...
 * ```
 */
export function createEffect(fn: Subscriber): Dispose {
  const ctx: EffectContext = {
    subscriber: null,
    cleanup: null,
    dependencies: new Set()
  };

  const effect = () => {
    if (ctx.cleanup) {
      ctx.cleanup();
      ctx.cleanup = null;
    }

    resetDependencies(ctx);
    effectStack.push(ctx);
    const cleanup = fn();

    if (typeof cleanup === 'function') {
      ctx.cleanup = cleanup;
    }

    effectStack.pop();
  };

  ctx.subscriber = effect;
  effect();

  return () => {
    if (ctx.cleanup) {
      ctx.cleanup();
      ctx.cleanup = null;
    }

    resetDependencies(ctx);
    effectQueue.delete(ctx);
    ctx.subscriber = null;
  };
}

export type Signal<T = unknown> = () => T;

/**
 * Creates a reactive signal with getter and setter
 *
 * @template T The type of the stored value
 * @param {T} initialValue The initial value of the signal
 * @returns {[(Signal<T>, (val: T) => void]} Getter and setter as tuple
 *
 * @example
 * ```ts
 * const [count, setCount] = createSignal(0);
 * console.log(count()); // 0
 * setCount(42);
 * console.log(count()); // 42
 * ```
 */
export function createSignal<T>(initialValue: T): [Signal<T>, (val: T) => void] {
  let value = initialValue;
  const subscribers = new Set<EffectContext>();

  const getter = () => {
    const activeEffect = getActiveEffect();
    if (activeEffect) {
      subscribers.add(activeEffect);
      activeEffect.dependencies.add(subscribers);
    }
    return value;
  };

  const setter = (nextValue: T) => {
    if (Object.is(nextValue, value)) return;
    value = nextValue;

    if (isBatching) {
      subscribers.forEach(ctx => effectQueue.add(ctx));
    } else {
      [...subscribers].forEach(ctx => {
        if (typeof ctx.subscriber === 'function') {
          ctx.subscriber();
        } else {
          subscribers.delete(ctx);
        }
      });
    }
  };

  return [getter, setter];
}

/**
 * Creates a computed value that automatically updates
 * when its dependencies change
 *
 * @template T The type of the computed value
 * @param {() => T} fn Function to compute the value
 * @returns {Signal<T>} Getter for the computed value
 *
 * @example
 * ```ts
 * const [count, setCount] = createSignal(21);
 * const doubleCount = createComputed(() => count() * 2);
 * console.log(count()); // 21
 * console.log(doubleCount()); // 42
 * ```
 */
export function createComputed<T>(fn: () => T): Signal<T> {
  let prevValue: T;
  const [get, set] = createSignal<T>(undefined as T);

  createEffect(() => {
    const nextValue = fn();
    if (Object.is(nextValue, prevValue)) return;
    prevValue = nextValue;
    set(prevValue);
  });

  return get;
}

const effectStack: EffectContext[] = [];

// Get the active reactive effect from the top of the effect stack
function getActiveEffect(): EffectContext | null {
  if (effectStack.length === 0) return null;
  return effectStack[effectStack.length - 1];
}
