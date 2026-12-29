import { notLive } from "../obsidian.js";

// Every note in the vault is a post. Obsidian doesn't show this file.
const name = (data) => data.page.inputPath.split("/").pop().replace(/\.md$/, "");

export default {
  layout: "post.njk",
  permalink(data) { return `/blog/${this.slugify(name(data))}/`; },
  eleventyComputed: {
    // the file name is the title unless the note gives another
    title: (data) => data.title || name(data),
    notLive: (data) => notLive(data.page.inputPath, data)
  }
};
