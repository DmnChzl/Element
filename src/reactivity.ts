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

function resetDependencies(ctx: EffectContext) {
  ctx.dependencies.forEach(dependency => {
    dependency.delete(ctx);
  });
  ctx.dependencies.clear();
}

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

function getActiveEffect(): EffectContext | null {
  if (effectStack.length === 0) return null;
  return effectStack[effectStack.length - 1];
}
