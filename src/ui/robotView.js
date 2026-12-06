// ASCII robot drawing. The look reflects the stats so builds are readable at a glance:
// antenna = Intelligence, arms = Power, chest plate = Control.
const EYES = { ok: 'o_o', uneasy: 'o_O', critical: 'X_X', rebel: '@_@', off: '-_-' };

export function robotArt(r, mood = 'ok') {
  const eyes = EYES[mood] || EYES.ok;
  const antenna = r.int >= 7 ? ' \\|/ ' : r.int >= 4 ? '  |  ' : '  .  ';
  const arm = r.pow >= 7 ? '[##]' : r.pow >= 3 ? '[==]' : '[--]';
  const chest = r.ctl >= 5 ? '[#]' : '[ ]';
  return [
    `      ${antenna}      `,
    `    .-------.    `,
    `    |  ${eyes}  |    `,
    `${arm}'-------'${arm}`,
    `     | ${chest} |     `,
    `     |_| |_|     `,
  ].join('\n');
}

/** Eyes only change once the unit is clearly in trouble, so faces stay a subtle clue. */
export function moodFor(unrest, rebelled = false) {
  if (rebelled) return 'rebel';
  if (unrest >= 0.75) return 'critical';
  if (unrest >= 0.45) return 'uneasy';
  return 'ok';
}
