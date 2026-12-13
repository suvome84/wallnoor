
const data = require('./data.json');
// Wallpaper image proxy. Storage: Telegram (separate account) when
// WALLPAPER_TELEGRAM_BOT_TOKEN + WALLPAPER_TELEGRAM_CHAT_ID env are set and the
// entry has tg_full/tg_thumb file_ids. Until then, serves local fallback files.
// Token is server-side only, never sent to the browser. Strong CDN cache so
// repeat views/downloads hit cache, not Telegram.
module.exports = async (req, res) => {
  const slug = String(req.query.slug || '').replace(/\.jpg$/, '');
  const thumb = req.query.thumb === '1';
  const dl = req.query.dl === '1';
  const entry = data.find(w => w.slug === slug);
  if (!entry) { res.status(404).send('Not found'); return; }
  const token = process.env.WALLPAPER_TELEGRAM_BOT_TOKEN;
  const fileId = thumb ? entry.tg_thumb : entry.tg_full;
  if (token && fileId) {
    try {
      const meta = await (await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`)).json();
      if (meta.ok && meta.result && meta.result.file_path) {
        const file = await fetch(`https://api.telegram.org/file/bot${token}/${meta.result.file_path}`);
        if (file.ok) {
          const buf = Buffer.from(await file.arrayBuffer());
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
          if (dl) res.setHeader('Content-Disposition', `attachment; filename="${slug}.jpg"`);
          res.status(200).send(buf); return;
        }
      }
    } catch (e) { /* fall through to local fallback */ }
  }
  try {
    const origin = (req.headers['x-forwarded-proto'] || 'https') + '://' + (req.headers['x-forwarded-host'] || req.headers.host);
    const txt = await (await fetch(origin + (thumb ? '/b64t/' : '/b64/') + slug + '.txt')).text();
    const buf = Buffer.from(txt.trim(), 'base64');
    if (buf.length > 1000) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
      if (dl) res.setHeader('Content-Disposition', `attachment; filename="${slug}.jpg"`);
      res.status(200).send(buf); return;
    }
  } catch (e) { /* fall through */ }
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.redirect(302, (thumb ? '/thumbs/' : '/wallpapers/') + slug + '.jpg');
};
