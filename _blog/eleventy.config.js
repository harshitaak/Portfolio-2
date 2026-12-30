// The blog: Markdown notes in writing/ (an Obsidian vault) become pages in /blog/.
// The rest of the site is hand-written HTML and is never read or changed from here.
//
// Notes in Published go on the site, unless "publish" is unticked. Drafts stay here.
// A post with pictures is a folder, holding the note and its pictures.
//
//   npm run write   preview the whole site on http://localhost:8080, drafts too
//   npm run build   build only the live notes, as the deploy does

import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import footnote from "markdown-it-footnote";
import mark from "markdown-it-mark";
import obsidian, { notLive, readingTime, thumbnail, writing } from "./obsidian.js";

export default function (config) {
  const slugify = config.getFilter("slugify");

  config.addGlobalData("writing", writing);
  config.ignores.add("writing/Templates/**");
  config.addWatchTarget("./writing/**/*.{png,jpg,jpeg,webp,gif,avif,svg}");
  config.watchIgnores.add("writing/.obsidian/**"); // Obsidian saves its layout on every click

  config.addPreprocessor("publish", "md", (data) => {
    if (writing) return;
    if (notLive(data.page.inputPath, data)) return false;
    if (!data.date) throw new Error(`"${data.page.inputPath}" is in Published but has no date.`);
  });

  config.addCollection("posts", (api) =>
    api.getFilteredByGlob("writing/**/*.md").sort((a, b) => b.date - a.date));

  config.addFilter("thumbnail", (post) => thumbnail("writing", post));
  config.addFilter("readingTime", readingTime);
  config.addFilter("day", (date) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date));
  config.addFilter("isoDay", (date) => date.toISOString().slice(0, 10));

  config.amendLibrary("md", (md) => {
    md.set({ html: true, breaks: true, linkify: true });
    md.use(footnote).use(mark).use(obsidian, { vault: "writing", slugify });
  });

  // Every picture becomes a WebP no wider than a large screen needs, with its size
  // written in the page so nothing jumps. Animated GIFs stay animated.
  config.addPlugin(eleventyImageTransformPlugin, {
    formats: ["webp"],
    widths: [1600], // smaller ones keep their own size
    outputDir: "../blog/images/",
    urlPath: "/blog/images/",
    transformOnRequest: false,
    sharpOptions: { animated: true },
    htmlOptions: {
      imgAttributes: { loading: "lazy", decoding: "async" }
    }
  });

  return {
    dir: { input: ".", includes: "layouts", output: ".." },
    templateFormats: ["md", "njk"],
    markdownTemplateEngine: false // {{ }} in a note is just text
  };
}
