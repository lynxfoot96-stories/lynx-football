const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const root = path.join(__dirname, '../site-files');
const html = fs.readFileSync(path.join(root,'news-article.html'),'utf8');

// These digests are of the pre-optimization embedded image bytes.
const images = {
  'legal-logo.png':'997f64ee06cd2c0c8a68ce7f92d2b5d5ba3e1f93',
  'news-media/legacy-mbappe.jpg':'6e8e672c0e355f83a49e889165846f2cf699ede1',
  'news-media/legacy-alvarez.jpg':'32d10bf5e81eb38f91b8efafe18bd8ffb42e4def',
  'news-media/legacy-ballon.jpg':'4481f4f6231c02d8d8c5db1ab5976f95002604f1',
  'news-media/legacy-vini.jpg':'1fbaca8b6ed97e5e7ad12cfa52b6b65ec0526fae',
  'news-media/legacy-rodrygo.jpg':'c6cd53a4c531f3f459e4b4b60114a948c99a6a57',
  'news-media/legacy-vini2.jpg':'e4bc56718e4471be96127f7cd5ec023341b74ad5',
  'news-media/legacy-ronaldo.jpg':'8d8b74b4d6314a33662477d9ec1b3d32dcd89d81',
  'news-media/legacy-city.jpg':'21d2207297a03b77a72817fc72809dc3990a20da',
  'article-media/vt-Xip_DiSw7ww.jpg':'b266555c2fdfc7197598af61a095f48f683d2e93',
  'article-media/vt-Np7JDYQYLlo.jpg':'ed98095ddd23781235a0c7deb585e2ffd6752720',
  'article-media/vt-EzTdNWR2RU4.jpg':'b04c08b488cdd07597fa2b02a46dbe54277aa2bc',
  'article-media/vt-7T3lMV6ZDCo.jpg':'66407b6d3ad8ee697243cb4069f12dea68150299',
  'article-media/vt-jk4gxpUT1oQ.jpg':'2b70273f2d5dd37baf29d2856fac1fc8dad810cb',
  'article-media/vt-c5O6ZirRSg4.jpg':'5fd1ad6bb02876a862351f3dba6b14065892e7d7',
  'article-media/vt-sc_G7ZPVaS0.jpg':'39e2a3ce19b3015481980070b9c771e74be7e1b3',
  'article-media/vt-IbezD6FgO6U.jpg':'94ee12414eef92c92e67915f715313be7ca4fb91',
  'article-media/vt-N694m5AdeWI.jpg':'d3538d8ebe063f86d59145ddfc6197652e5336c3',
  'article-media/vt-nc6c7jM9PWo.jpg':'afe6f36e194ab5c5313c51959e82c8aa0b6e7897',
  'article-media/vt-TVsvwbfpYnI.jpg':'3b5ef80dcc5fd2981a5e42176c715140d695551f',
  'article-media/vt-08JZduXAN2k.jpg':'b4cb9f09d18aaf257ca3a6baf868a4b3cbb556a0',
  'article-media/vt-8TF8DNcUE0k.jpg':'9703fa1b2bac15d051841496766cad17a8350145'
};
test('article images are external, byte-identical and present at their local paths',()=>{
  for(const [rel,sha] of Object.entries(images)){
    assert.ok(html.includes(rel),rel);
    const bytes=fs.readFileSync(path.join(root,rel));
    assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,rel);
  }
  for(const m of html.matchAll(/\.(im-[\w-]+|vt-[\w-]+)\{background-image:url\(([^)]+)\)\}/g)){
    const expected=m[1].startsWith('im-')?'news-media/legacy-'+m[1].slice(3)+'.jpg':'article-media/'+m[1]+'.jpg';
    assert.equal(m[2],expected);
  }
});
test('news article HTML stays lightweight, and standalone offline artwork remains available',()=>{
  assert.doesNotMatch(html,/data:image\/[\w+.-]+;base64,/);
  assert.ok(Buffer.byteLength(html)<150_000);
  assert.ok(zlib.gzipSync(html).length<35_000);
  assert.match(fs.readFileSync(path.join(root,'offline.html'),'utf8'),/data:image\/png;base64,/);
});
