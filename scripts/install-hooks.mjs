// Runs after an install (the "prepare" script) and turns on .githooks/, so a push is blocked when the checks fail.
// Never fails an install, and leaves alone: CI and deploy builds, a folder that isn't its own git repo, a hooks folder
// somebody chose, and hooks already in .git/hooks (core.hooksPath would silently turn those off).
// Git keeps the setting in the shared config, so one run covers every worktree.
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "")
const git = (...args) => execFileSync("git", args, { cwd: root, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" }).trim()

try {
  if (process.env.CI || process.env.VERCEL) process.exit(0)
  if (fs.realpathSync(git("rev-parse", "--show-toplevel")) !== fs.realpathSync(root)) process.exit(0)

  const own = path.join(fs.realpathSync(path.resolve(root, git("rev-parse", "--git-common-dir"))), "hooks")
  let current = ""
  try {
    current = git("config", "--get", "core.hooksPath")
  } catch {
    // Nothing set yet.
  }
  if (current === ".githooks") process.exit(0)
  if (current && path.resolve(root, current) !== own) {
    console.log(`Push checks not switched on: this repo already uses "${current}" for its git hooks.`)
    process.exit(0)
  }
  const existing = fs.existsSync(own) ? fs.readdirSync(own).filter((name) => !name.endsWith(".sample")) : []
  if (existing.length) {
    console.log(`Push checks not switched on: .git/hooks already holds ${existing.join(", ")}.`)
    process.exit(0)
  }
  git("config", "core.hooksPath", ".githooks")
  console.log("Push checks are on: every push now runs npm run check first.")
} catch {
  // No git here: nothing to switch on.
}
