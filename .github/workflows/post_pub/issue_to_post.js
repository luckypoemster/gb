// Turns a GitHub issue into _posts/YYYY-MM-DD-title.md
const matter = require("gray-matter")
const fs = require("fs")
const path = require("path")

const issue = JSON.parse(process.argv[2])
// Only the milestone named exactly "publish" publishes. Any other one does nothing.
if (issue.milestone?.title !== "publish") {
  console.log(`Skipped: milestone is not "publish"`)
  process.exit(0)
}
const parsed = matter(issue.body || "", {})
const data = { ...parsed.data }
const content = parsed.content

// Keep only letters, numbers and "-", so the name is safe for Jekyll and the host
const clean = (text) =>
  Array.from(String(text || "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, ""))
    .slice(0, 60).join("").replace(/-+$/, "")

// Wall-clock time in China, e.g. 2025-02-22 11:20:11
const shanghai = (value) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).format(new Date(value))

// A "date:" written in the issue front matter is used as written
const written = (parsed.matter || "").match(/^date:\s*['"]?(\d{4})-(\d{1,2})-(\d{1,2})([ T][^'"#\r\n]*)?/m)
const pad = (n) => n.padStart(2, "0")
data.date = written
  ? `${written[1]}-${pad(written[2])}-${pad(written[3])}${(written[4] || "").trimEnd()}`
  : shanghai(issue.created_at)
const day = data.date.slice(0, 10)

data.layout = "post"
data.title = issue.title.trim()
data.tags = issue.labels.map((x) => x.name)
data.issue = issue.number
data.source_issue = issue.html_url

const custom = clean(data.slug)
let slug = custom ? `${issue.number}-${custom}` : `${issue.number}`

const posts = fs.readdirSync("_posts").map((name) => {
  const file = path.join("_posts", name)
  try {
    return { file, data: matter(fs.readFileSync(file, "utf-8"), {}).data }
  } catch (e) {
    return { file, data: {} }
  }
})
// Publishing the same issue again replaces its earlier post
const isSame = (p) =>
  p.data.source_issue === issue.html_url ||
  (!p.data.source_issue && p.data.issue === issue.number && p.data.title === data.title)
const others = posts.filter((p) => !isSame(p))

while (others.some((p) => String(p.data.slug) === slug)) slug += "-gh"
data.slug = slug

let filename = path.join("_posts", `${day}-${clean(data.title) || "issue-" + issue.number}.md`)
if (others.some((p) => p.file === filename)) filename = filename.replace(/\.md$/, `-${issue.number}.md`)

posts.filter(isSame).forEach((p) => fs.unlinkSync(p.file))
fs.writeFileSync(filename, matter.stringify(content, data), "utf-8")
console.log(`Published to file ${filename}`)
// Tells the workflow it may build the site
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "published=true\n")
