import { describe, expect, test } from 'vitest';
import { createBatch, createComputed, createEffect, createSignal } from '@/reactivity';

describe('Reactivity Model', () => {
  test('createSignal', () => {
    const [count, setCount] = createSignal(0);
    expect(count()).toEqual(0);
    setCount(42);
    expect(count()).toEqual(42);
  });

  test('createComputed', () => {
    const [count, _setCount] = createSignal(21);
    const doubleCount = createComputed(() => count() * 2);
    expect(count()).toEqual(21);
    expect(doubleCount()).toEqual(42);
  });

  test('createEffect', () => {
    const [count, setCount] = createSignal(0);
    let effectIdx = 0;
    let cleanupIdx = 0;

    createEffect(() => {
      const value = count();
      console.log('Count is', value);
      effectIdx++;

      return () => {
        console.log('Count was', value);
        cleanupIdx++;
      };
    });

    expect(effectIdx).toEqual(1);
    expect(cleanupIdx).toEqual(0);

    for (let idx = 0; idx < 5; idx++) {
      setCount(count() + 1);
    }

    expect(effectIdx).toEqual(6);
    expect(cleanupIdx).toEqual(5);
  });

  test('disposeEffect', () => {
    const [count, setCount] = createSignal(0);
    let cleanupIdx = 0;

    const disposeEffect = createEffect(() => {
      const value = count();

      return () => {
        console.log('Count was', value);
        cleanupIdx++;
      };
    });

    expect(cleanupIdx).toEqual(0);

    setCount(count() + 1);
    disposeEffect();

    for (let idx = 0; idx < 3; idx++) {
      setCount(count() + 1);
    }

    expect(cleanupIdx).toEqual(2);
  });

  test('createBatch', () => {
    const [firstName, setFirstName] = createSignal('');
    const [lastName, setLastName] = createSignal('');
    const fullName = createComputed(() => {
      return `${firstName()} ${lastName()}`;
    });

    let effectIdx = 0;

    createEffect(() => {
      console.log('Value:', fullName());
      effectIdx++;
    });

    createBatch(() => {
      setFirstName('John');
      setLastName('Doe');
    });

    expect(effectIdx).toEqual(2);
  });
});
