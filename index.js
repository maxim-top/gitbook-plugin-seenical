'use strict';

const fs = require('fs');
const path = require('path');
const sitemap = require('sitemap');

// One GitBook build visits the root followed by each language book.
const pages = new Map();

const baiduSubmitScript = [
  '<script>',
  '(function () {',
  '  var bp = document.createElement("script");',
  '  bp.src = window.location.protocol === "https:"',
  '    ? "https://zz.bdstatic.com/linksubmit/push.js"',
  '    : "http://push.zhanzhang.baidu.com/push.js";',
  '  var s = document.getElementsByTagName("script")[0];',
  '  s.parentNode.insertBefore(bp, s);',
  '})();',
  '</script>'
].join('\n');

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
  const prefixes = config.footer_note_path_list || [];
  const showFooter = !prefixes.length || prefixes.some(prefix => page.path.startsWith(prefix));
  if (showFooter && config.footer_note) additions.push('*\x60\x60\x60' + config.footer_note + '\x60\x60\x60*');
  if (showFooter && config.hook_sentence_slogan && page.content.split(/\r?\n/).length > 5) {
    additions.push('---', config.hook_sentence_slogan);
    if (config.hook_sentence_image) {
      const image = path.posix.relative(path.posix.dirname(page.path), config.hook_sentence_image);
      additions.push('![](' + image + ')');
    }
  }
  const { friendship_links, friendship_links_position = 'homepage', friendship_links_prefix = { 'zh-hant': '**友情連結：**', ja: '**関連リンク：**' }[this.config.values.language] || '**友情链接：**' } = config;
  if (friendship_links && (friendship_links_position !== 'homepage' || this.output.toURL(page.path) === './')) {
    additions.push(friendship_links_prefix + friendship_links);
  }
  if (additions.length) {
    const footer = '\n\n' + additions.join('\n\n') + '\n\n';
    const index = page.content.search(/<footer\b/i);
    page.content = index < 0 ? page.content + footer : page.content.slice(0, index) + footer + page.content.slice(index);
  }
  page.content += supportScript(config.lanying_link);
  const { baidu_link_submit = true } = config;
  if (baidu_link_submit) page.content += '\n' + baiduSubmitScript + '\n';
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

function finalizeHtml() {
  if (this.output.name !== 'website') return;
  const labels = { 'zh-hant': '本文件由 Seenical 發布', en: 'Published with Seenical', ja: 'Seenical で公開' };
  const label = labels[this.config.values.language] || '本文档由 Seenical 发布';
  const rules = this.config.get('pluginsConfig.seenical.replacements', []).map(rule => ({
    pattern: rule.regex ? new RegExp(rule.origin, 'g') : rule.origin,
    replacement: rule.replacement
  }));

  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(file);
        continue;
      }
      if (!entry.isFile() || path.extname(file) !== '.html') continue;
      const html = fs.readFileSync(file, 'utf8');
      // tbfed-pagefooter appends its credit after the site's configured copyright.
      let result = html.replace(
        /(<footer class="page-footer"><span class="copyright">)([\s\S]*?)(<\/span><span class="footer-modification">)/g,
        (_, start, copyright, end) => start + copyright.replace(/(?: all right reserved(?:，|&#xff0c;|&#65292;))?powered by Gitbook$/i, '') + end
      ).replace(/<a href="https:\/\/www\.gitbook\.com"[^>]*class="gitbook-link"[^>]*>\s*[^<]*<\/a>/,
        '<a href="https://seenical.ai" target="_blank" rel="noopener noreferrer" class="gitbook-link">' + label + '</a>'
      ).replace(/"gitbook":\{"version":"3\.2\.3","time":"[^"]*"\}/g,
        '"gitbook":{"version":"3.2.3","time":"0000-00-00T00:00:00.000Z"}'
      ).replace(/(<img\b[^>]*?\s+src=)(["'])([^"']*)@(\d+)p\2/gi, '$1$2$3$2 style="width:$4%"');
      for (const rule of rules) result = result.replace(rule.pattern, rule.replacement);
      if (html !== result) fs.writeFileSync(file, result);
    }
  }

  visit(this.output.root());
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
    'finish:before': finalizeHtml,
    finish: writeSitemap
  }
};
