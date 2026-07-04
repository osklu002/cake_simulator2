import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import App from './App';

// Minimal polyfills for libraries that probe browser APIs jsdom lacks.
beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  if (!window.matchMedia) {
    window.matchMedia = () =>
      ({ matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;
  }
});

describe('App smoke test', () => {
  it('mounts, renders the UI, and survives simulated frames', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    await act(async () => {
      createRoot(container).render(<App />);
    });

    expect(container.textContent).toContain('Cake Queuing Simulator');
    expect(container.textContent).toContain('Strategy score');
    // Controls rendered
    expect(container.querySelector('input[type="range"]')).toBeTruthy();

    // Drive a couple of rAF frames to exercise the loop without throwing.
    await act(async () => {
      for (let i = 0; i < 3; i++) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    });

    expect(document.body.contains(container)).toBe(true);
  });
});
