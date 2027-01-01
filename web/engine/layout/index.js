// Custom layouts (contract section 11.3): a template whose author also wrote the page.
//
//   compileLayout({ html, css, extraFields }) -> { nodes, css, problems, uses }   clean and check a layout
//   drawLayout(c) -> { html, css, shown, rest, problems }                         what renderPage() puts on the page
//   sceneRest(c) -> html                                                          what no section of a scene shows
//   SLOTS, LISTS, CONDITIONS, WORDS, COMPONENTS, VARIABLES                        everything a layout can use, for the guide

export { compileLayout } from './compile.js';
export { drawLayout } from './page.js';
export { renderLayout } from './render.js';
export { sceneRest } from './cards.js';
export { SLOTS, LISTS, CONDITIONS, WORDS, COMPONENTS, VARIABLES } from './slots.js';
