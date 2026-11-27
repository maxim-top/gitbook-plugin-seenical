'use strict';

const fs = require('fs');
const path = require('path');
const sitemap = require('sitemap');

// One GitBook build visits the root followed by each language book.
const pages = new Map();

function supportScript(link) {
  if (!link) return '';
  let url;
  try {
    url = new URL(link);
  } catch (error) {
    return '';
  }
  const hosts = ['lanying.link', 'lanyinglink.com', 'link.lanyingim.com'];
  if (url.protocol !== 'https:' || !hosts.includes(url.host) || url.username || url.password) return '';
  if (url.hostname === 'lanying.link') url.hostname = 'lanyinglink.com';
  url.pathname = '/support' + url.pathname;
  const src = url.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return '\n<script src="' + src + '" charset="utf-8" async defer></script>\n';
}

function addFooter(page) {
  const config = this.config.get('pluginsConfig.seenical', {});
  const additions = [];
  if (config.footer_note) additions.push('*\x60\x60\x60' + config.footer_note + '\x60\x60\x60*');
  if (config.hook_sentence_slogan && page.content.split(/\r?\n/).length > 5) {
    additions.push('---', config.hook_sentence_slogan);
    if (config.hook_sentence_image) {
      const image = path.posix.relative(path.posix.dirname(page.path), config.hook_sentence_image);
      additions.push('![](' + image + ')');
    }
  }
  if (additions.length) {
    const footer = '\n\n' + additions.join('\n\n') + '\n\n';
    const index = page.content.search(/<footer\b/i);
    page.content = index < 0 ? page.content + footer : page.content.slice(0, index) + footer + page.content.slice(index);
  }
  page.content += supportScript(config.lanying_link);
  return page;
}

function langCode(book) {
  return book.isLanguageBook() ? book.config.values.language : '';
}

function recordPage(page) {
  if (this.output.name === 'website') {
    const key = langCode(this);
    const url = this.output.toURL(page.path);
    pages.get(key).add(url === './' ? '' : url);
  }
  return page;
}

function addCredit() {
  if (this.output.name !== 'website' || this.isMultilingual()) return;
  const label = this.config.values.language === 'en' ? 'Published with Seenical' : '由 Seenical 发布';
  for (const url of pages.get(langCode(this))) {
    const file = this.output.resolve(!url || url.endsWith('/') ? url + 'index.html' : url);
    const html = fs.readFileSync(file, 'utf8');
    // tbfed-pagefooter appends its own credit after the site's configured copyright.
    const withoutFooterCredit = html.replace(
      /(<footer class="page-footer"><span class="copyright">)([\s\S]*?)(<\/span><span class="footer-modification">)/g,
      (_, start, copyright, end) => start + copyright.replace(/(?: all right reserved(?:，|&#xff0c;|&#65292;))?powered by Gitbook$/i, '') + end
    );
    const branded = withoutFooterCredit.replace(/<a href="https:\/\/www\.gitbook\.com"[^>]*class="gitbook-link"[^>]*>\s*[^<]*<\/a>/,
      '<a href="https://seenical.ai" target="_blank" rel="noopener noreferrer" class="gitbook-link">' + label + '</a>');
    if (html !== branded) fs.writeFileSync(file, branded);
  }
}

function writeSitemap() {
  const hostname = this.config.get('pluginsConfig.seenical.sitemap_hostname', '');
  if (this.output.name !== 'website' || !hostname) return;
  const urls = [];
  for (const [code, paths] of pages) {
    if (this.isLanguageBook() && code !== langCode(this)) continue;
    for (const page of paths) urls.push('/' + (code ? code + '/' : '') + page);
  }
  const map = sitemap.createSitemap({ hostname, urls });
  return this.output.writeFile('sitemap.xml', map.toString());
}

module.exports = {
  hooks: {
    init() {
      if (!this.isLanguageBook()) pages.clear();
      pages.set(langCode(this), new Set());
    },
    'page:before': addFooter,
    page: recordPage,
    'finish:before': addCredit,
    finish: writeSitemap
  }
};
