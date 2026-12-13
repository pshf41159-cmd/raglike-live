(function (root) {
  "use strict";
  const pack = () => ({ spec: {}, run: {} });
  if (typeof module === "object" && module.exports) module.exports = pack;
  else (root.SKILL_PACKS ||= []).push(pack);
})(globalThis);
