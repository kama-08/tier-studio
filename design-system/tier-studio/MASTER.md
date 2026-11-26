# Tier Studio design system

Based on the Minimalism & Swiss Style direction from `ui-ux-pro-max` for a creative ranking editor. The grid and violet accent carry through the shell, library, and settings. The app opens directly into the workspace, so saved projects take priority over the sample.

| Role              | Light     | Dark      |
| ----------------- | --------- | --------- |
| Workspace         | `#f8f7fb` | `#17171b` |
| Surface           | `#ffffff` | `#23232a` |
| Primary text      | `#211a2d` | `#f4f4f5` |
| Secondary text    | `#595366` | `#b2abba` |
| Primary action    | `#673bbd` | `#cab0ff` |
| On primary action | `#ffffff` | `#17171b` |
| Focus ring        | `#6135b4` | `#c6aaff` |

- Use system fonts so typography stays available offline. The editor title keeps Georgia.
- Use a 4/8px spacing rhythm, surface borders, and shared controls. Reserve saturated color for actions, focus, and user-selected tier colors.
- Use the same workspace background for the sidebar, top bars, and page canvas in each theme.
- Use Lucide SVGs with accessible names on icon-only controls. Project colors choose black or white ink by contrast; export reads the same computed styles.
- Keep the library searchable and show the sample board only when there are no saved projects.
- Put the theme switch and save status in the project heading. Let export actions wrap below the title on narrow screens and keep save errors visible as text.
- Start the Board tools fieldset with the sidebar toggle. Group the ranked count, reset, and **Add a tier** at the end. Keep item options available without dragging and use the same palette in the editor and exported PNGs.
- Slide the sidebar horizontally on wide screens and collapse it as a top navigation bar on narrow screens and in phone landscape. Let the bar scroll with the page when vertical space is limited. Make closed navigation inert immediately and skip the transition under reduced motion.
- Adapt the library grid and editor controls to their content width. On phones, stack save and export below the project title and place board tools in a touch-sized grid.
- Keep visible keyboard focus, a skip link, and reduced motion. Recheck primary text contrast in both themes and verify narrow portrait, landscape, and desktop layouts.
