# Catat Uang — Design System (`MASTER.md`)

> Mode: **Preserve** (existing warm paper palette and `Plus Jakarta Sans` typography preserved; logo replaced; AI-slop tells removed).

## 1. Validated Theses & Dials

- **Visual thesis:** Mempertahankan palet kertas hangat yang sudah ada (`#f5f1e9` latar, `#fffdf8` kartu, `#2b2721` tinta, `#5e7c58` sage untuk aksi & pemasukan, `#b95a3c` clay untuk rekam aktif & pengeluaran, `#8a6428` honey untuk peringatan) dan jenis huruf `Plus Jakarta Sans` dengan angka `tabular-nums`, sekaligus menghilangkan kesan "AI slop" melalui kartu rata bergaris batas `1px #e6dfd1` dengan bayangan sangat tipis `0 1px 2px rgba(43,39,33,0.05)` (tanpa bayangan kabut lebar, tanpa *glow* berwarna pada tombol, tanpa gradasi di belakang mikrofon, tanpa `backdrop-blur`), skala radius 3 tingkat (`10px`, `16px`, `full`), jarak berbasis `4px/8px/12px/16px`, serta mengganti logo koin-grafik & lencana `CU` menjadi mark lembar buku kas terlipat dengan pita penanda clay dan tiga goresan catatan.
- **First screen:** Layar pertama (`compact only`, `max-w-md`) langsung menampilkan ringkasan bulan aktif tanpa gulir: nominal pengeluaran bulan ini (`32px`, `tabular-nums`), dua kolom pemasukan & selisih yang dipisahkan garis halus `1px #e6dfd1`, kartu rekam suara bersih tanpa kabut gradasi, dan 3 catatan terbaru pengguna.
- **Interaction thesis:** Seluruh interaksi memakai kurva tunggal `cubic-bezier(0.2, 0.8, 0.2, 1)` dengan tiga rentang durasi (`140ms` untuk tekan/hover `scale(0.98)` & pergeseran warna token, `220ms` untuk transisi status/fade, `280ms` untuk sheet naik/tutup), tanpa animasi *scroll reveal* atau *parallax*, tanpa animasi properti layout (`width`/`height`), tanpa *glow*, tanpa *bounce*, dan tanpa elemen bergerak terus saat diam.
- **The one motion:** Saat tombol mikrofon ditekan untuk mulai merekam, tombol beralih dari `sage` ke `clay` (`220ms`), cincin napas berdenyut berbasis `transform`/`opacity` (`2000ms`), dan 5 batang gelombang suara bergerak berbasis GPU `transform: scaleY(...)`; saat `prefers-reduced-motion` aktif, denyut & gelombang berhenti menjadi batang statis.
- **Allowed patterns:** `warm paper ground (#f5f1e9 / #fffdf8 preserved from existing brand), hairline rules (1px #e6dfd1), plain ink modal scrim without backdrop blur, active recording waveform & loading spinner only while recording or awaiting network`.

### Design Dials (`ui-ux-pro-max`)
- `--variance 3` — *Centered, minimal single-column pocket ledger* (from Visual Thesis: `max-w-md` layout, restrained symmetry).
- `--motion 2` — *Subtle* (from Interaction Thesis: `140ms / 220ms / 280ms`, no scroll reveals).
- `--density 5` — *Standard* (from Visual Thesis: `4px/8px/12px/16px` spacing rhythm).
- **Filter note:** Dropped `ui-ux-pro-max` reflex proposal (dark `#0F172A` / blue `#1E40AF` / `Caveat` + `Quicksand` / GSAP ScrollReveal) because Preserve mode keeps the validated warm paper palette, `Plus Jakarta Sans`, and zero-dependency CSS motion.

---

## 2. Color Tokens & Computed Contrast

| Token | Hex | Role | Contrast vs Ground |
|---|---|---|---|
| `--color-paper` | `#f5f1e9` | App background | — |
| `--color-paper-2` | `#ece6da` | Subtle recessed tab / pill surface | — |
| `--color-card` | `#fffdf8` | Flat card & sheet surface | — |
| `--color-line` | `#e6dfd1` | Hairline 1px borders & dividers | — |
| `--color-ink` | `#2b2721` | Primary text & monetary figures | `14.60:1` on `card`, `13.18:1` on `paper` |
| `--color-ink-soft` | `#47413a` | Secondary labels & body | `9.91:1` on `card` |
| `--color-muted` | `#625b50` | Metadata, hints, icons | `6.60:1` on `card`, `5.95:1` on `paper` |
| `--color-sage` | `#5e7c58` | Primary CTA fill & indicator | `4.67:1` (`#ffffff` on `sage`) |
| `--color-sage-deep` | `#4a6245` | Hover state & income figures | `6.72:1` (`#ffffff` on `sage-deep`), `5.71:1` on `sage-soft` |
| `--color-sage-soft` | `#e7efe2` | Income status tint | — |
| `--color-clay` | `#b95a3c` | Active recording & destructive cue | `4.57:1` (`#ffffff` on `clay`) |
| `--color-clay-deep` | `#a44e33` | Active recording hover & expense emphasis | `4.74:1` on `clay-soft`, `5.56:1` on `card` |
| `--color-clay-soft` | `#f8e8e0` | Error & expense badge tint | — |
| `--color-honey` | `#8a6428` | Warning & offline banner text | `4.55:1` on `honey-soft` |
| `--color-honey-soft` | `#f6ecd8` | Warning & offline banner surface | — |

---

## 3. Typography

- **Font family:** `"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (bundled locally via `@fontsource/plus-jakarta-sans`, weights `400`, `500`, `600`, `700`).
- **Numeric rule:** All currency amounts, dates, and counters use `tabular-nums`.
- **Type scale:**
  - Hero total: `32px` (`2rem`), `font-bold`, `tracking-tight`, `line-height: 1.1`
  - Modal total / detail amount: `30px`–`36px`, `font-bold`, `tracking-tight`
  - Screen / sheet heading: `15px`–`20px`, `font-bold`, `tracking-tight`
  - Body / row title: `14px`, `font-semibold`
  - Compact UI label / button: `13px`, `font-semibold` / `font-bold`
  - Metadata / caption: `12px`, `font-medium`
  - Bottom nav caption: `11px`, `font-semibold`

---

## 4. Spacing, Radii & Elevation

- **Spacing base unit:** `4px` (`4, 8, 12, 16, 20, 24px`).
- **Radii (3 steps only):**
  - `--radius-sm: 10px` (`rounded-[10px]`) — inputs, inner toggle tabs, compact action buttons, row icon badges, inline alerts.
  - `--radius-md: 16px` (`rounded-2xl` / `rounded-t-2xl sm:rounded-2xl`) — `.paper-card`, `.sheet` modals, toasts.
  - `--radius-full: 9999px` (`rounded-full`) — microphone button, circular icon buttons, category pills.
- **Elevation (no colored glows, no backdrop-blur):**
  - `--shadow-card: 0 1px 2px rgba(43, 39, 33, 0.05)`
  - `--shadow-sheet: 0 -8px 28px rgba(43, 39, 33, 0.12)`
  - Modal scrim: `bg-ink/35` (solid translucent ink, no blur).

---

## 5. Motion & Interaction States

- **Easing:** `--ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)`
- **Durations:**
  - `--duration-fast: 140ms` — hover, focus, active press (`active:scale-[0.98]`), color shifts.
  - `--duration-normal: 220ms` — overlay fade, mic color transition.
  - `--duration-sheet: 280ms` — sheet entry (`translateY(16px)` → `0`).
  - Countdown bar: `1000ms linear` using `transform: scaleX(...)` (never `width`).
- **5-State Rule:** Every interactive button/row implements `default`, `hover`, `focus-visible` (`2px solid #4a6245`, `2px` offset), `active` (`scale(0.98)`), and `disabled` (`opacity-50` + `cursor-not-allowed`).
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` stops `.pulse-soft` and `.soundwave-bar-*` into static frames and collapses transition/animation durations to `0.01ms`.

---

## 6. BrandMark Specification

- **Geometry (`viewBox="0 0 64 64"` / `512x512`):**
  - Background rounded square (`rx="16"` in 64px / `rx="128"` in 512px) filled flat `#5e7c58` (zero gradients).
  - Cream pocket-ledger sheet (`#f5f1e9`) with top-right corner fold (`#dfd7c6`).
  - Clay bookmark ribbon (`#b95a3c`) tucked over the top edge.
  - Three rounded ledger-voice strokes (`#2b2721`, `#5e7c58`, `#2b2721` at `0.55` opacity).
