"use client";
// The option rows: strip size, theme, filter and font. Each is a shadcn ToggleGroup
// (a row of buttons where exactly one is picked).
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { GRIDS, type Rows } from "@/lib/strip/layout";
import { THEMES, type ThemeKey } from "@/lib/strip/themes";
import { FONTS, type FontKey } from "@/lib/strip/fonts";
import { FILTERS, type FilterKey } from "@/lib/photo";

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-sm text-muted-foreground">{children}</p>;
}

/** A tiny drawing of the grid: `rows` rows × 2 columns of little boxes. */
function GridIcon({ rows }: { rows: Rows }) {
  return (
    <svg viewBox="0 0 22 30" className="h-7 w-5" aria-hidden>
      <rect x="0.5" y="0.5" width="21" height="29" rx="3" fill="#fff" stroke="#f2a5b8" />
      {Array.from({ length: rows * 2 }, (_, k) => {
        const col = k % 2, row = Math.floor(k / 2);
        const h = (25 - (rows - 1) * 1.5) / rows;   // box height so they all fit
        return <rect key={k} x={3 + col * 8.5} y={2.5 + row * (h + 1.5)} width="7" height={h} rx="1" fill="#ffb3c6" />;
      })}
    </svg>
  );
}

// "onValueChange" gives "" if you tap the picked one again — we ignore that so one always stays picked.
export function GridPicker({ value, onChange, disabled }: { value: Rows; onChange: (r: Rows) => void; disabled?: boolean }) {
  return (
    <div>
      <Label>Strip size</Label>
      <ToggleGroup type="single" value={String(value)} onValueChange={(v) => v && onChange(Number(v) as Rows)} disabled={disabled}>
        {([4, 3, 2] as Rows[]).map((r) => (
          <ToggleGroupItem key={r} value={String(r)} aria-label={`${GRIDS[r].label} grid`} className="h-14 pr-5">
            <GridIcon rows={r} />
            <span className="flex flex-col items-start leading-tight">
              <span className="font-display">{GRIDS[r].label}</span>
              <span className="text-xs text-muted-foreground">{GRIDS[r].hint}</span>
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export function ThemePicker({ value, onChange }: { value: ThemeKey; onChange: (t: ThemeKey) => void }) {
  return (
    <div>
      <Label>Strip theme</Label>
      <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as ThemeKey)}>
        {(Object.keys(THEMES) as ThemeKey[]).map((key) => {
          const t = THEMES[key];
          return (
            <ToggleGroupItem key={key} value={key}>
              <span
                className="size-4 rounded-full border border-black/10"
                style={{ background: ("swatch" in t && t.swatch) || t.paper }}
              />
              {t.name}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
}

export function FilterPicker({ value, onChange }: { value: FilterKey; onChange: (f: FilterKey) => void }) {
  return (
    <div>
      <Label>Filter</Label>
      <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as FilterKey)}>
        {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
          <ToggleGroupItem key={key} value={key}>{FILTERS[key].name}</ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export function FontPicker({ value, onChange }: { value: FontKey; onChange: (f: FontKey) => void }) {
  return (
    <div>
      <Label>Font</Label>
      <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as FontKey)}>
        {(Object.keys(FONTS) as FontKey[]).map((key) => {
          const f = FONTS[key];
          return (
            <ToggleGroupItem
              key={key}
              value={key}
              className="text-base"
              style={{ fontFamily: `"${f.family}", "Gaegu", sans-serif`, fontStyle: f.style, fontWeight: f.weight }}
            >
              {f.name}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
}
