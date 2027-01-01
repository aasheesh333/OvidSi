// The picture of the custom starter: a mirror ball with its glints, on nothing, so the layout can put it anywhere.
//   node web/art/bake.mjs ../../starters/art/ball --out web/starters/custom/art --budget 60

import { W, glint, mirrorBall } from '../../art/kit/index.js';

function ball({ ctx }) {
  mirrorBall({ r: 96, cord: 120, rows: 17, seed: 6, colors: ['#ff7a59', '#ffb347', '#ffe0b0', '#f08bb0', '#56b8ab'] }).draw(ctx, W / 2, -6);
  for (const [x, y, r, rot] of [[142, 168, 26, 0.1], [236, 250, 18, 0.3], [180, 282, 11, 0], [222, 148, 12, 0.2]]) glint(ctx, x, y, r, { color: '#fff3dc', rot });
}

export const layers = [{ name: 'ball', draw: ball }];
