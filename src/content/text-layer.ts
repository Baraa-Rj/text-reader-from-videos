import type { Rect } from '../core/geometry';
import { computeScaleX, type LineBox } from '../core/layout';

/** Above the video (z-index 10 in YouTube's player), below end cards (12) and controls (59). */
const LAYER_Z_INDEX = '11';

/**
 * Selecting text must not reach YouTube's player handlers: they toggle play/pause on click,
 * fullscreen on double-click, and replace the native context menu (which has Copy) with their
 * own. Stopping propagation keeps the default actions: selection and the native menu.
 */
const STOPPED_EVENTS = ['mousedown', 'click', 'dblclick', 'contextmenu'] as const;

const STYLES = `
  .layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .line {
    position: absolute;
    margin: 0;
    padding: 0;
    white-space: pre;
    line-height: 1;
    font-family: Arial, Helvetica, sans-serif;
    color: transparent;
    transform-origin: 0 0;
    cursor: text;
    pointer-events: auto;
    user-select: text;
    -webkit-user-select: text;
  }
  .line::selection {
    background: rgba(30, 136, 255, 0.45);
    color: transparent;
  }
  .status {
    position: absolute;
    top: 12px;
    left: 12px;
    padding: 4px 10px;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    font: 13px/1.4 Arial, Helvetica, sans-serif;
    pointer-events: none;
    user-select: none;
  }
`;

/**
 * Invisible, selectable text drawn over the video (the PDF.js text-layer technique), inside a
 * shadow root so YouTube's CSS can't reach it. Mounted inside the player element so it stays
 * visible in fullscreen.
 */
export class TextLayer {
  readonly #host: HTMLDivElement;
  readonly #layer: HTMLDivElement;
  readonly #status: HTMLDivElement;
  readonly #onKeyDown: (event: KeyboardEvent) => void;
  readonly #onWindowMouseDown = (): void => {
    this.#selecting = false;
  };
  readonly #onWindowClick = (event: MouseEvent): void => {
    if (!this.#selecting) return;
    this.#selecting = false;
    event.stopImmediatePropagation();
  };
  /**
   * True between a mousedown on the layer and the click that ends it. When a drag-selection is
   * released outside the layer (often over the controls, which appear on hover), the browser
   * fires that click on the nearest common ancestor, the player, which would toggle playback.
   */
  #selecting = false;

  /** `onDismiss` runs when the user presses Escape. */
  constructor(container: HTMLElement, onDismiss: () => void) {
    this.#host = document.createElement('div');
    this.#host.style.cssText = `all: initial; position: absolute; z-index: ${LAYER_Z_INDEX};`;
    const root = this.#host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLES;
    this.#layer = document.createElement('div');
    this.#layer.className = 'layer';
    this.#status = document.createElement('div');
    this.#status.className = 'status';
    this.#status.hidden = true;
    root.append(style, this.#layer, this.#status);

    for (const type of STOPPED_EVENTS) {
      this.#host.addEventListener(type, (event) => {
        event.stopPropagation();
      });
    }
    this.#host.addEventListener('mousedown', (event) => {
      this.#selecting = event.button === 0;
    });
    // Capture phase on window runs before any YouTube listener. The window mousedown listener
    // runs before the host's, so it resets the flag and the host then sets it for its own gestures.
    window.addEventListener('mousedown', this.#onWindowMouseDown, true);
    window.addEventListener('click', this.#onWindowClick, true);
    this.#onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onDismiss();
    };
    document.addEventListener('keydown', this.#onKeyDown, true);
    container.append(this.#host);
  }

  /** Positions the layer over the video element (`rect` relative to the container). */
  place(rect: Rect): void {
    Object.assign(this.#host.style, {
      left: `${String(rect.x)}px`,
      top: `${String(rect.y)}px`,
      width: `${String(rect.width)}px`,
      height: `${String(rect.height)}px`,
    });
  }

  showStatus(text: string): void {
    this.#status.textContent = text;
    this.#status.hidden = false;
  }

  hideStatus(): void {
    this.#status.hidden = true;
  }

  /** Replaces the text with one span per line, stretched to its box. */
  setLines(lines: readonly LineBox[]): void {
    const spans = lines.map(({ text, box }) => {
      const span = document.createElement('span');
      span.className = 'line';
      // The trailing newline keeps line breaks when the selection is copied.
      span.textContent = `${text}\n`;
      Object.assign(span.style, {
        left: `${String(box.x)}px`,
        top: `${String(box.y)}px`,
        fontSize: `${String(box.height)}px`,
      });
      return span;
    });
    this.#layer.replaceChildren(...spans);
    // Measure all spans first, then write all transforms, so layout runs once.
    const widths = spans.map((span) => span.getBoundingClientRect().width);
    spans.forEach((span, i) => {
      const target = lines[i]?.box.width ?? 0;
      span.style.transform = `scaleX(${String(computeScaleX(target, widths[i] ?? 0))})`;
    });
  }

  remove(): void {
    document.removeEventListener('keydown', this.#onKeyDown, true);
    window.removeEventListener('mousedown', this.#onWindowMouseDown, true);
    window.removeEventListener('click', this.#onWindowClick, true);
    this.#host.remove();
  }
}
