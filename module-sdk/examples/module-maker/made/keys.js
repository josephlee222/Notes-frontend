// What the data of a made module is kept under, all of it as one object: { glasses: 3, $day: '2026-12-30' }. (The preview looks for it there, too.)

/** (Not simply "data": the module's own code can keep things of its own, too.) */
export const KEY = '$data';
/** The day that the data which starts afresh each day is of. */
export const DAY = '$day';
