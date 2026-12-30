// What Obsidian adds to Markdown, as a markdown-it plugin:
//   [[Note]] [[Note#Heading|label]]   links between posts
//   ![[picture.png|A caption|400]]    pictures; caption and width are optional
//   ![[diagram.svg]]                  drawn into the page, so it can use the site's
//                                     colours and the Diagram Build classes
//   > [!note] Title                   callouts
//   %% hidden %%                      comments, left out of the page

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

// Previewing (npm run write) shows every note; a build, only the live ones.
export const writing = process.argv.includes("--serve");

// A note is live once it is in Published, unless its "publish" box is unticked.
// Otherwise, why not; the preview shows this beside the date.
export function notLive(file, data) {
  if (!/(^|\/)Published\//.test(file)) return "Draft";
  return data.publish === false ? "Publish is unticked" : "";
}

// Obsidian links by file name alone, wherever the file is in the vault, and adds the
// folders when two share a name. Without them, the one beside the note wins. A build
// can't see Drafts, which only exists on the computer they are written on.
function find(vault, name, note = "") {
  const wanted = name.toLowerCase().replace(/^(\.?\/)+/, "");
  const beside = path.posix.dirname(note.replace(/^\.\//, "")).toLowerCase() + "/";
  const files = fs.readdirSync(vault, { recursive: true })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => !(writing ? /^(Templates|\.)/ : /^(Templates|Drafts|\.)/).test(file) && path.posix.basename(file).toLowerCase() === path.posix.basename(wanted));
  return files.find((file) => wanted.includes("/") && file.toLowerCase().endsWith(wanted)) ||
    files.find((file) => `${vault}/${path.posix.dirname(file)}/`.toLowerCase() === beside) ||
    files[0];
}

// The picture for the blog list: the note's "thumbnail", or else the first picture in it.
export function thumbnail(vault, post) {
  const chosen = String(post.data.thumbnail || ""); // [[picture.png]] without quotes is a list in YAML
  const text = chosen || post.rawInput.replace(/^```[\s\S]*?^```|`[^`\n]*`|%%[\s\S]*?%%/gm, "");
  const match = /!?\[\[([^\]|]+\.\w+)[^\]]*\]\]|!\[[^\]]*\]\((?!https?:)([^)]+)\)/.exec(text);
  const name = match ? match[1] || decodeURI(match[2]) : chosen;
  const file = name && find(vault, name, post.page.inputPath);
  if (!file) return "";
  if (/\.svg$/i.test(file)) return drawing(path.join(vault, file), "");
  return `<img src="/${vault}/${file.replaceAll("&", "&amp;")}" alt="" eleventy:widths="600">`;
}

// Minutes to read a note, at 200 words a minute. Comments, pictures, link addresses
// and HTML tags aren't read.
export function readingTime(text) {
  const words = text
    .replace(/%%[\s\S]*?%%|!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)|<[^>]+>|\]\([^)]*\)/g, " ")
    .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
  return Math.max(1, Math.round(words.length / 200));
}

// An SVG as markup for the page, without its XML header.
function drawing(file, label) {
  return fs.readFileSync(file, "utf8")
    .replace(/^[\s\S]*?(?=<svg[\s>])/, "")
    .replace("<svg", label ? `<svg role="img" aria-label="${label}"` : '<svg aria-hidden="true"');
}

export default function obsidian(md, { vault, slugify }) {
  const esc = md.utils.escapeHtml;

  // While writing, a slip is only a warning; it stops a real build.
  function problem(env, message) {
    const text = `${env.page?.inputPath}: ${message}`;
    if (!writing) throw new Error(text);
    console.warn("[blog] " + text);
  }

  function findPost(name) {
    const file = find(vault, name + ".md");
    if (!file) return null;
    const { data } = matter(fs.readFileSync(path.join(vault, file), "utf8"));
    const hidden = Boolean(notLive(file, data));
    if (hidden && !writing) return null;
    return { url: `/blog/${slugify(path.posix.basename(file, ".md"))}/`, hidden };
  }

  /* ---- [[links]] and ![[embeds]] ---- */

  md.inline.ruler.before("link", "wikilink", (state, silent) => {
    const match = /^(!?)\[\[([^\[\]\n]+)\]\]/.exec(state.src.slice(state.pos));
    if (!match) return false;
    if (!silent) {
      const [target, ...rest] = match[2].split("|").map((part) => part.trim());
      if (match[1]) {
        const token = state.push("image", "img", 0);
        token.attrs = [["src", target], ["alt", ""]];
        token.children = [];
        token.content = rest.join("|");
      } else {
        const [note, heading] = target.split("#");
        const post = note ? findPost(note) : { url: "" };
        const label = rest[0] || (note && heading ? `${note} > ${heading}` : note || heading);
        // a note that isn't live reads as plain words
        if (post) {
          const link = state.push("link_open", "a", 1);
          link.attrs = [["href", post.url + (heading ? "#" + slugify(heading) : "")]];
          if (post.hidden) link.attrs.push(["data-not-live", ""]); // see layouts/preview.njk
        }
        state.push("text", "", 0).content = label;
        if (post) state.push("link_close", "a", -1);
      }
    }
    state.pos += match[0].length;
    return true;
  });

  /* ---- Pictures ---- */

  md.renderer.rules.image = (tokens, i, options, env) => {
    const token = tokens[i];
    const src = decodeURI(token.attrGet("src"));
    let width = "";
    const caption = token.content.split("|").filter((part) => {
      if (!/^\s*\d+(x\d+)?\s*$/.test(part)) return true;
      width = parseInt(part, 10);
      return false;
    }).join("|").trim();

    let picture;
    if (/^https?:/.test(src)) {
      picture = `<img src="${esc(src)}" alt="${esc(caption)}" loading="lazy" eleventy:ignore>`;
    } else {
      const file = find(vault, src, env.page?.inputPath);
      if (!file || !/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file)) {
        problem(env, file ? `"${src}" can't be embedded, only pictures can` : `there is no picture called "${src}"`);
        return `<mark>${esc(src)}?</mark>`;
      }
      if (/\.svg$/i.test(file)) {
        picture = drawing(path.join(vault, file), esc(caption));
      } else {
        picture = `<img src="/${vault}/${esc(file)}" alt="${esc(caption)}">`;
      }
    }
    if (!token.meta?.alone) return picture;
    return `<figure${width ? ` style="max-width: ${width}px"` : ""}>${picture}` +
      (caption ? `<figcaption>${esc(caption)}</figcaption>` : "") + "</figure>\n";
  };

  // A picture on its own line is a figure, not a word in a paragraph.
  md.core.ruler.push("figures", (state) => {
    state.tokens.forEach((token, i) => {
      if (token.type !== "inline" || state.tokens[i - 1]?.type !== "paragraph_open") return;
      const parts = token.children.filter((c) => !/^(soft|hard)break$/.test(c.type) && (c.type !== "text" || c.content.trim()));
      if (!parts.length || parts.some((c) => c.type !== "image")) return;
      token.children = parts;
      parts.forEach((c) => { c.meta = { alone: true }; });
      state.tokens[i - 1].hidden = state.tokens[i + 1].hidden = true;
    });
  });

  /* ---- Headings can be linked to ---- */

  md.core.ruler.push("heading_ids", (state) => {
    const used = {};
    state.tokens.forEach((token, i) => {
      if (token.type !== "heading_open") return;
      const words = state.tokens[i + 1].children.filter((c) => /^(text|code_inline)$/.test(c.type)).map((c) => c.content).join("");
      const id = slugify(words);
      used[id] = (used[id] || 0) + 1;
      token.attrSet("id", used[id] > 1 ? `${id}-${used[id]}` : id);
    });
  });

  /* ---- Callouts ---- */

  md.core.ruler.after("block", "callouts", (state) => {
    for (let i = 0; i < state.tokens.length; i++) {
      const open = state.tokens[i];
      const first = state.tokens[i + 2];
      if (open.type !== "blockquote_open" || first?.type !== "inline") continue;
      const match = /^\[!([\w-]+)\][+-]?[ \t]*(.*)(?:\n|$)/.exec(first.content);
      if (!match) continue;

      const close = state.tokens.find((t, n) => n > i && t.type === "blockquote_close" && t.level === open.level);
      open.tag = close.tag = "aside";
      open.attrSet("class", `callout callout--${match[1].toLowerCase()}`);

      const start = new state.Token("paragraph_open", "p", 1);
      start.attrSet("class", "callout__title");
      const title = new state.Token("inline", "", 0);
      title.content = match[2] || match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
      title.children = [];
      title.map = first.map;
      const end = new state.Token("paragraph_close", "p", -1);

      first.content = first.content.slice(match[0].length);
      state.tokens.splice(i + 1, first.content ? 0 : 3, start, title, end);
    }
  });

  /* ---- %% comments %% ---- */

  md.inline.ruler.before("emphasis", "comment", (state, silent) => {
    if (!state.src.startsWith("%%", state.pos)) return false;
    const end = state.src.indexOf("%%", state.pos + 2);
    if (end < 0) return false;
    state.pos = end + 2;
    return true;
  });

  md.block.ruler.before("fence", "comment_block", (state, startLine, endLine, silent) => {
    const line = (n) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]);
    if (!line(startLine).startsWith("%%") || line(startLine).indexOf("%%", 2) > 0) return false;
    let n = startLine + 1;
    while (n < endLine && !line(n).trimEnd().endsWith("%%")) n++;
    if (n >= endLine) return false;
    if (!silent) state.line = n + 1;
    return true;
  }, { alt: ["paragraph"] });
}
