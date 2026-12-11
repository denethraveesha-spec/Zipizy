# Contributing

Fixes and new tools are welcome. For a new tool, open an issue first describing who it helps and how it would work, so we can agree before you build it.

## Ground rules

1. Keep file processing on the user's device. A tool must not upload files. If it needs any network request, explain it in the tool's page text and in the privacy page.
2. Make it work on a phone and a computer, with a keyboard and a screen reader.
3. Handle bad input with a plain, friendly message: a wrong file type, a damaged file, a password-protected file, a huge file.
4. Add tests for any logic that can live outside the page.
5. Run `npm test` and `npm run build` before opening a pull request.

## Adding a tool

1. **Register it** in `src/data/tools.ts` with an `id`, `path`, `name`, short `description`, `category` and search `keywords`. The home page, search, sidebar, related links and offline cache all read from this list.
2. **Create the page** at `src/pages/tools/<id>.astro` using `ToolLayout` (title, description, intro, how-to steps and FAQs) and the shared `Dropzone` component for file input.
3. **Use the shared UI classes** from `src/styles/ui.css` (`z-card`, `z-field`, `z-btn`, `z-status` and so on) and helpers from `src/lib/ui.ts` (`setupDropzone`, `setStatus`, `downloadBlob`). They follow the light and dark themes for you.
4. **Put the logic in `src/lib/`** as plain TypeScript functions and test them in `tests/<name>.test.mjs`. Imports between files in `src/lib` that tests load use the `.ts` extension.
5. **Style elements made by scripts** with `<style is:global>` and class names prefixed with the tool's id, because Astro's scoped styles don't reach elements created at run time.
6. **Load heavy libraries lazily** with `await import(...)` inside the action, so the page opens fast.

## What not to commit

User documents, credentials, `.env` files, `dist/`, `release/` or installer binaries. Don't remove third-party copyright notices; run `npm run notices` after changing dependencies.
