// 브라우저 파일(engine.js·data.js)을 node 에서 그대로 읽는다
const fs = require("fs"), path = require("path"), vm = require("vm");
module.exports = function load() {
  const ctx = { window: {}, console };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ["engine.js", "data.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
  return { E: ctx.ENGINE, L: ctx.LEGACY };
};
