# Seenical GitBook plugin

Use `seenical@1.0.2` in a GitBook 3.2.3 website. The plugin reads `pluginsConfig.seenical` from the book and its language overrides.

| Setting | Use |
| --- | --- |
| `footer_note` | Optional note appended to an article |
| `hook_sentence_slogan`, `hook_sentence_image` | Optional call to action and its illustration |
| `footer_note_path_list` | Page path prefixes where the note and call to action appear. An empty list includes every page |
| `friendship_links`, `friendship_links_prefix`, `friendship_links_position` | Markdown links with a label (default `**友情链接：**`). The default `homepage` position shows them on the language homepage. Any other position shows them on every page |
| `baidu_link_submit` | Include the Baidu link submission script by default. Set to `false` to disable it |
| `replacements` | Ordered HTML replacement rules with `origin`, `replacement`, and optional `regex`. A string replaces the first match per pass. A regex replaces all matches |
| `lanying_link` | Optional customer support widget, using the site owner's supported Link URL |
| `sitemap_hostname` | Public site URL used to generate the sitemap |

On multilingual builds, GitBook runs the language’s HTML replacements first, followed by the root book’s replacements across the output.

Image URLs ending in `@50p` render at 50% width. The plugin normalizes the GitBook 3.2.3 timestamp in HTML for reproducible output.

Build the Seenical template with this package installed to verify Chinese and English publication credits and the resulting sitemap.
