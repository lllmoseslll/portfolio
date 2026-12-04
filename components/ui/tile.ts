/**
 * The tile every small square control on this site sits in.
 *
 * A hard-edged square on the translucent surface with a 1.5px rule, which
 * floods to the `--letter` ground with `--ground` lettering under the pointer
 * and the keyboard (`mk_d.py:129-130`, `:424`): ink with lime in light, lime with
 * ink in dark. Only a link or a button floods; a tile that is a plain `span`
 * (the contact rows) stays still. The leading `tile` is a marker class: it is
 * what `Pointer` looks for to write the pointer's place into, and what the nudge
 * rule in `globals.css` (`.tile:is(a, button):hover`) hangs on. The same treatment appears on the Skills board
 * (`Skill.tsx`), in the header, and under the contact form, because those should
 * read as one system rather than three different ideas about what a small
 * square is.
 *
 * It lived in `Header.tsx` until the contact rows needed it too, at which point
 * "the same tile" would have meant a copied string — and a copied string is a
 * thing that agrees today and drifts next round.
 *
 * 40px rather than the 44 the first plan asked for, and the difference is
 * arithmetic rather than taste. At 320px the header has 280px of content width;
 * four 44px tiles with their gaps take 188 of it and the right-hand group takes
 * another 84, which fits with 8px to spare — too little slack for a header that
 * has to survive a fifth social being added in Studio. At 40px the same row
 * leaves 28px. WCAG 2.5.8 asks for 24×24 at AA, so both clear it comfortably;
 * only the iOS guideline of 44 is given up, and only on the narrowest phone.
 */
export const tile =
  'tile grid h-10 w-10 shrink-0 place-items-center rounded-plate border-[1.5px] border-letter bg-surface/76 text-letter backdrop-blur-[7px] transition-colors duration-200 [&:is(a,button):focus-visible]:bg-letter [&:is(a,button):focus-visible]:text-ground [&:is(a,button):hover]:bg-letter [&:is(a,button):hover]:text-ground'
