# MCF Showcase — QA Test Plan

## Automated smoke

Run from the repository root:

    node apps/mcf-showcase/tests/smoke.mjs

Expected result:

    MCF Showcase smoke: PASS

Exit code MUST be `0`.

The smoke validates:

- non-empty `index.html`, `styles.css`, and `app.js`;
- document title;
- viewport metadata;
- skip link with a valid target;
- interactive Evidence Mode control;
- literal `HUMAN_GATE` presence;
- Mission Trace UI/control;
- `prefers-reduced-motion: reduce`;
- zero external JS/CSS dependencies;
- absence of obvious TODO/FIXME/TBD/WIP/placeholder content.

Any failed assertion returns a nonzero exit code and blocks the QA smoke gate.

## Manual acceptance

Test desktop at 1280, 1440, and 1920 px.

Test mobile at 320, 375, 390, and 430 px.

Verify:

1. no horizontal overflow, clipping, or overlapping UI;
2. primary navigation and controls work;
3. Evidence Mode changes the intended presentation/state;
4. Mission Trace controls are usable and expose the intended evidence;
5. keyboard-only navigation has logical order and visible focus;
6. skip link reaches main content;
7. reduced-motion mode removes/reduces non-essential animation;
8. HUMAN_GATE and evidence semantics remain understandable;
9. links and evidence destinations resolve correctly;
10. browser console contains no unhandled errors.

Browser coverage:

- Chrome
- Firefox
- Edge
- Safari

## Accessibility

Target WCAG 2.2 AA.

Check semantic headings, landmarks, labels, alternative text,
contrast, focus visibility, keyboard traps, and reduced motion.

## Visual regression

Capture approved baseline screenshots for:

- desktop default;
- mobile default;
- Evidence Mode;
- Mission Trace expanded/active state;
- HUMAN_GATE state where applicable.

Any unexplained structural regression blocks release.

## Release gate

PASS requires:

- automated smoke: 100%;
- zero P0/P1 defects;
- no critical accessibility defect;
- required manual matrix completed;
- evidence/links verified;
- visual regression reviewed;
- tested commit SHA recorded.

QA PASS is evidence for the tested SHA only.
It does not authorize deployment or production promotion.

Nenhum deploy ou ação de produção foi executado.
