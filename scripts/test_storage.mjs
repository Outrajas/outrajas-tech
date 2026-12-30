import { safeStorageGet, safeStorageSet } from "./storage.js";

function makeMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

function makeThrowingStorage(errName) {
  const err = new Error(errName);
  err.name = errName;
  return {
    getItem: () => { throw err; },
    setItem: () => { throw err; },
  };
}

const memLocal = makeMemStorage();
const memSession = makeMemStorage();
const deniedStorage = makeThrowingStorage("SecurityError");
const fullStorage = makeThrowingStorage("QuotaExceededError");

const checks = [
  ["local miss returns fallback", safeStorageGet(memLocal, "k", "space") === "space"],
  ["local set returns true", safeStorageSet(memLocal, "k", "paper") === true],
  ["local get returns written value", safeStorageGet(memLocal, "k", "space") === "paper"],
  ["session miss returns fallback", safeStorageGet(memSession, "t", "0") === "0"],
  ["session set/get works", safeStorageSet(memSession, "t", "1.25") && safeStorageGet(memSession, "t") === "1.25"],
  ["null storage get returns fallback", safeStorageGet(null, "k", "ok") === "ok"],
  ["null storage set returns false", safeStorageSet(null, "k", "v") === false],
  ["SecurityError get returns fallback", safeStorageGet(deniedStorage, "k", "space") === "space"],
  ["SecurityError set returns false", safeStorageSet(deniedStorage, "k", "paper") === false],
  ["QuotaExceededError get returns fallback", safeStorageGet(fullStorage, "k", "0") === "0"],
  ["QuotaExceededError set returns false", safeStorageSet(fullStorage, "k", "x") === false],
  ["empty string value preserved", safeStorageSet(memLocal, "empty", "") && safeStorageGet(memLocal, "empty", "fallback") === ""],
];

let failed = 0;
for (const [label, ok] of checks) {
  if (!ok) {
    failed += 1;
    console.error(`FAIL: ${label}`);
  }
}
if (failed > 0) {
  console.error(`storage tests failed: ${failed}/${checks.length}`);
  process.exit(1);
}
console.log(`storage tests passed: ${checks.length}/${checks.length}`);
