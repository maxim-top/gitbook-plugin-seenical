'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { hooks } = require('../index');

function book(root, language, settings) {
  return {
    config: {
      values: { language },
      get(key, fallback) {
        if (key === 'pluginsConfig.seenical') return settings;
        const value = settings[key.split('.').pop()];
        return value === undefined ? fallback : value;
      }
    },
    output: {
      name: 'website',
      root: () => root,
      toURL: source => source === 'README.md' ? './' : source.replace(/\.md$/, '.html')
    }
  };
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seenical-plugin-test-'));
try {
  for (const language of ['zh-hans', 'zh-hant', 'en', 'ja']) {
    const directory = path.join(root, language);
    fs.mkdirSync(directory);
    const settings = {
      footer_note_path_list: ['wiki/'], footer_note: 'Page note', hook_sentence_slogan: 'Read more',
      hook_sentence_image: 'assets/contact.png', friendship_links: '[Partner](https://example.org)',
      replacements: [{ origin: 'WORD', replacement: 'local' }, { origin: 'A([12])', regex: true, replacement: 'B$1' }]
    };
    if (language === 'en') Object.assign(settings, {
      friendship_links_position: 'all_page', friendship_links_prefix: 'Partners: ', baidu_link_submit: false
    });
    const context = book(directory, language, settings);
    const content = 'one\ntwo\nthree\nfour\nfive\nsix\n<footer></footer>';
    for (const source of ['README.md', 'wiki/article.md']) {
      const article = source.startsWith('wiki/');
      const output = hooks['page:before'].call(context, { path: source, content }).content;
      assert.strictEqual(output.includes('Page note'), article);
      assert.strictEqual(output.includes('Read more'), article);
      assert.strictEqual(output.includes('![](../assets/contact.png)'), article);
      const prefix = { en: 'Partners: ', 'zh-hant': '**友情連結：**', ja: '**関連リンク：**' }[language] || '**友情链接：**';
      assert.strictEqual(output.includes(prefix + settings.friendship_links), !article || language === 'en');
      assert.strictEqual(output.includes('zz.bdstatic.com/linksubmit/push.js'), language !== 'en');
      if (article) assert(output.indexOf('Page note') < output.indexOf('<footer>'));
    }
    assert(!hooks['page:before'].call(context, { path: 'wiki/short.md', content: 'Short' }).content.includes('Read more'));

    const creditFile = path.join(directory, 'credit.html');
    fs.writeFileSync(creditFile, '<a href="https://www.gitbook.com" class="gitbook-link">GitBook</a>');
    hooks['finish:before'].call(context);
    const credit = { en: 'Published with Seenical', ja: 'Seenical で公開', 'zh-hant': '本文件由 Seenical 發布', 'zh-hans': '本文档由 Seenical 发布' };
    assert(fs.readFileSync(creditFile, 'utf8').includes(credit[language]));
    fs.unlinkSync(creditFile);
    const file = path.join(directory, 'extra.html');
    const input = '<img src="pic.png@50p" alt="chart"> WORD WORD A1 A2 ' +
      '"gitbook":{"version":"3.2.3","time":"2026-11-27T12:34:56.000Z"}';
    fs.writeFileSync(file, input);
    hooks['finish:before'].call(context);
    assert.strictEqual(fs.readFileSync(file, 'utf8'), '<img src="pic.png" style="width:50%" alt="chart"> local WORD B1 B2 ' +
      '"gitbook":{"version":"3.2.3","time":"0000-00-00T00:00:00.000Z"}');
  }

  hooks['finish:before'].call(book(root, 'zh-hans', { replacements: [{ origin: 'WORD', replacement: 'root' }] }));
  for (const language of ['zh-hans', 'zh-hant', 'en', 'ja']) {
    assert(fs.readFileSync(path.join(root, language, 'extra.html'), 'utf8').includes('local root B1 B2'));
  }
} finally {
  for (const language of ['zh-hans', 'zh-hant', 'en', 'ja']) {
    const directory = path.join(root, language);
    const file = path.join(directory, 'extra.html');
    if (fs.existsSync(file)) fs.unlinkSync(file);
    if (fs.existsSync(directory)) fs.rmdirSync(directory);
  }
  fs.rmdirSync(root);
}
