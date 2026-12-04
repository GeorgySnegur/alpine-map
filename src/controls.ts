// The layer panel (toggles + legends) and the popup body. Plain DOM, no
// innerHTML, and no style attributes in markup (the CSP forbids them):
// colours go in through CSS custom properties set with the CSSOM, which the CSP allows.
import { t } from './i18n.ts';
import type { PopupContent } from './popup.ts';
import type { Lang, LayerClass, LayerDefinition, Theme } from './types.ts';

export type LayerStatus = 'idle' | 'loading' | 'error';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function swatch(cls: LayerClass, theme: Theme): HTMLElement {
  const node = el('span', `swatch swatch--${cls.swatch}`);
  node.setAttribute('aria-hidden', 'true');
  node.style.setProperty('--swatch-color', cls.color[theme]);
  return node;
}

export interface PanelOptions {
  layers: LayerDefinition[];
  visible: Set<string>;
  lang: Lang;
  theme: Theme;
  dataDate: string;
  onToggle: (layerId: string, on: boolean) => void;
}

export interface Panel {
  element: HTMLElement;
  setStatus: (layerId: string, status: LayerStatus) => void;
}

export function renderPanel(options: PanelOptions): Panel {
  const { layers, visible, lang, theme } = options;
  const panel = el('aside', 'panel');
  panel.id = 'layer-panel';
  panel.setAttribute('aria-labelledby', 'panel-title');

  const head = el('div', 'panel-head');
  const title = el('h2', 'panel-title', t('layers', lang));
  title.id = 'panel-title';
  const sheetToggle = el('button', 'sheet-toggle');
  sheetToggle.type = 'button';
  sheetToggle.setAttribute('aria-controls', 'layer-list');
  const setSheet = (open: boolean) => {
    panel.classList.toggle('is-open', open);
    sheetToggle.setAttribute('aria-expanded', String(open));
    sheetToggle.textContent = t(open ? 'hideLayers' : 'showLayers', lang);
  };
  sheetToggle.addEventListener('click', () =>
    setSheet(!panel.classList.contains('is-open')),
  );
  setSheet(panel.classList.contains('is-open'));
  head.append(title, sheetToggle);

  const list = el('ul', 'layer-list');
  list.id = 'layer-list';
  const statuses = new Map<string, HTMLElement>();

  for (const layer of layers) {
    const item = el('li', 'layer');
    item.dataset.layer = layer.id;
    const label = el('label', 'layer-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = visible.has(layer.id);
    input.name = `layer-${layer.id}`;
    input.addEventListener('change', () =>
      options.onToggle(layer.id, input.checked),
    );
    const name = el('span', 'layer-name', layer.label[lang]);
    const status = el('span', 'layer-status');
    status.setAttribute('role', 'status');
    statuses.set(layer.id, status);
    label.append(input, name, status);

    const legend = el('ul', 'legend');
    legend.setAttribute('aria-label', layer.label[lang]);
    for (const cls of layer.classes) {
      const row = el('li', 'legend-row');
      row.append(swatch(cls, theme), el('span', '', cls.label[lang]));
      legend.append(row);
    }
    item.append(label, legend);
    list.append(item);
  }

  const foot = el('p', 'panel-foot');
  foot.append(
    `${t('dataAsOf', lang)} `,
    Object.assign(el('time', '', options.dataDate), {
      dateTime: options.dataDate,
    }),
  );

  panel.append(head, list, foot);

  return {
    element: panel,
    setStatus(layerId, value) {
      const node = statuses.get(layerId);
      if (!node) return;
      node.dataset.status = value;
      node.textContent =
        value === 'loading'
          ? t('loading', lang)
          : value === 'error'
            ? t('loadError', lang)
            : '';
    },
  };
}

export function renderPopup(content: PopupContent, lang: Lang): HTMLElement {
  const root = el('div', 'popup');
  root.append(
    el('p', 'popup-kicker', content.subtitle),
    el('h3', 'popup-title', content.title),
  );
  if (content.rows.length > 0) {
    const dl = el('dl', 'popup-rows');
    for (const row of content.rows) {
      dl.append(el('dt', '', row.label), el('dd', '', row.value));
    }
    root.append(dl);
  }
  const link = el('a', 'popup-link', t('openOsm', lang));
  link.href = content.osmUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  root.append(link);
  return root;
}
