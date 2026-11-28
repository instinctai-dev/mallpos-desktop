You are writing ONE React + TypeScript page for MallPOS, an Electron retail POS app (dark navy theme, English + Arabic RTL). Strict TypeScript, eslint-clean (no `any`, no unused vars, react-hooks rules). Do NOT edit any file other than the one you are told to create. Do not run npm install.

Read these files first (they are the contract):
- docs/reference/Items.tsx.txt  (reference CRUD page pattern: DataTable, Modal, ExportButton, toast, confirm)
- src/lib/pos.ts  (typed `pos(name,arg)` helper and the entity types) and electron/pos.ts (the exact actions, their args, and return shapes)
- src/ui/index.ts, src/ui/DataTable.tsx, src/ui/Form.tsx, src/ui/Modal.tsx, src/ui/StatCard.tsx, src/ui/Charts.tsx, src/ui/Badge.tsx, src/ui/ExportButton.tsx
- src/lib/store.tsx (`useStore()` gives `money(n)` formatter, `settings`, `refreshLow()`), src/lib/auth.tsx (`useAuth().hasRole`), src/lib/num.ts (date helpers), src/i18n/index.tsx (`useI18n()` -> {t, lang, dir, locale}, and `useStrings({en:{...}, ar:{...}})` for page-local strings)

Rules:
- All user-visible text goes through `useStrings` with BOTH `en` and `ar` (natural Egyptian-friendly Modern Standard Arabic). Define the dictionary object at module level (outside the component). Use `useI18n().t` only for existing common keys like 'common.save', 'common.cancel', 'common.edit', 'common.delete', 'common.actions', 'common.search', 'common.saved', 'common.deleted', 'common.required'.
- Format money ONLY with `useStore().money(n)`. Dates with fmtDateTime from src/lib/num.ts.
- Use the existing CSS classes: page-head, toolbar, card, btn (primary/danger/sm/ghost), input, select, textarea, badge via <Badge tone=...>, stats (grid of <StatCard/>), grid-2, row-gap, hint, empty, form-grid. Use logical CSS only (margin-inline-start etc.), never left/right, so RTL works.
- Errors from `pos()` throw Error with a readable message: show via `useToast().push(msg,'error')` or inline in the modal.
- Export default the page component. Keep the file self-contained (< 350 lines).
If the target file already exists, read it and finish/repair it instead of starting over.
