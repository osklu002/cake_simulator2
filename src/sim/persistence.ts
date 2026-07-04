import {
  DEFAULT_CONFIG,
  createInitialState,
  createTable,
  type CakeId,
  type SimConfig,
  type SimState,
  type TableSides,
} from '../engine';

interface SavedTable {
  x: number;
  y: number;
  cakes: CakeId[];
  sides: TableSides;
}

export interface Layout {
  config: SimConfig;
  tables: SavedTable[];
}

const STORAGE_KEY = 'cake-sim-v2-layout';
const URL_PARAM = 'layout';

/** Extract the serialisable layout from a live state + config. */
export function toLayout(state: SimState, config: SimConfig): Layout {
  return {
    config,
    tables: state.tables.map((t) => ({ x: t.x, y: t.y, cakes: t.cakes, sides: t.sides })),
  };
}

/** Rebuild a fresh (empty of people) state from a layout. */
export function fromLayout(layout: Layout): { state: SimState; config: SimConfig } {
  const config: SimConfig = { ...DEFAULT_CONFIG, ...layout.config };
  const state = createInitialState(config);
  layout.tables.forEach((t, i) => {
    state.tables.push(createTable(i + 1, t.x, t.y, t.cakes, t.sides));
  });
  state.nextTableId = layout.tables.length + 1;
  return { state, config };
}

function encode(layout: Layout): string {
  return btoa(encodeURIComponent(JSON.stringify(layout)));
}

function decode(s: string): Layout | null {
  try {
    return JSON.parse(decodeURIComponent(atob(s))) as Layout;
  } catch {
    return null;
  }
}

export function saveLocal(layout: Layout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    /* storage unavailable — ignore */
  }
}

export function loadLocal(): Layout | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Layout) : null;
  } catch {
    return null;
  }
}

/** Build a shareable URL that encodes the whole layout. */
export function shareUrl(layout: Layout): string {
  const url = new URL(window.location.href);
  url.searchParams.set(URL_PARAM, encode(layout));
  return url.toString();
}

export function loadFromUrl(): Layout | null {
  const raw = new URLSearchParams(window.location.search).get(URL_PARAM);
  return raw ? decode(raw) : null;
}

/** Layout to load at startup: URL takes priority over localStorage. */
export function initialLayout(): Layout | null {
  return loadFromUrl() ?? loadLocal();
}
