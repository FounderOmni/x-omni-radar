/* Shared local placement policy: pool count is approved eligible inventory, not batch size. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FounderOmniSpotlightRotation = api;
})(globalThis, function () {
  'use strict';
  function invitationCount(poolCount) {
    return Number.isSafeInteger(poolCount) && poolCount >= 40 ? 1 : 2;
  }
  function cycleSize(poolCount, capacity = 40) {
    const limit = capacity === 20 ? 20 : 40;
    return Math.max(
      1,
      Math.min(limit, Number.isSafeInteger(poolCount) && poolCount > 0 ? poolCount : 1),
    );
  }
  function afterReal(realTurns, poolCount, capacity = 40) {
    if (!Number.isSafeInteger(realTurns) || realTurns < 1) return [];
    const size = cycleSize(poolCount, capacity),
      position = realTurns % size;
    if (invitationCount(poolCount) === 1) return position === 0 ? [0] : [];
    if (size === 1) return [0, 1];
    return position === Math.ceil(size / 2) % size ? [0] : position === 0 ? [1] : [];
  }
  return { invitationCount, cycleSize, afterReal };
});
