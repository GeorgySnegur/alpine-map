// Builds what a popup shows for one clicked feature. Pure data, no DOM:
// controls.ts renders it.
import type { GeoJsonLayer, Lang } from './types.ts';

export interface PopupContent {
  title: string;
  subtitle: string;
  rows: { label: string; value: string }[];
  osmUrl: string;
}

export function popupContent(
  layer: GeoJsonLayer,
  properties: Record<string, string>,
  lang: Lang,
): PopupContent {
  const cls = layer.classes.find((c) => c.id === properties.class);
  const classLabel = cls?.label[lang] ?? '';

  const title =
    layer.popup.title?.(properties, lang) ??
    properties.name ??
    (classLabel || layer.label[lang]);

  const rows = layer.popup.fields.flatMap((field) => {
    const raw = properties[field.key];
    if (raw === undefined || raw === '') return [];
    const value = field.format ? field.format(raw, lang) : raw;
    return [{ label: field.label[lang], value }];
  });

  return {
    title,
    subtitle: [layer.label[lang], classLabel].filter(Boolean).join(' · '),
    rows,
    osmUrl: `https://www.openstreetmap.org/${properties.osm ?? ''}`,
  };
}
