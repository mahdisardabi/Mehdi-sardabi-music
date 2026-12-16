import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const origin = 'https://mahdi-sardabi-music.netlify.app';
const api = 'https://itlmfuxdrvfjtzyvsydj.supabase.co/rest/v1';
const key = 'sb_publishable_pgWqmJHzkWK8imLtrjnNgQ_LP77UVp6';

const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const plain = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const date = value => value ? new Date(value).toLocaleDateString('fa-IR') : '';
const absolute = value => /^https?:\/\//i.test(value || '') ? value : '';

async function getPublishedSongs() {
  const url = new URL(api + '/songs');
  url.searchParams.set('select', 'id,title,slug,description,lyrics,audio_path,cover_path,release_date,credits,duration_seconds,seo_title,seo_description,is_published');
  url.searchParams.set('is_published', 'eq.true');
  url.searchParams.set('order', 'release_date.desc.nullslast,created_at.desc');
  const response = await fetch(url, { headers: { apikey: key, Authorization: 'Bearer ' + key } });
  if (!response.ok) throw new Error('Supabase songs request failed: ' + response.status);
  return response.json();
}

function page(song) {
  const title = plain(song.seo_title || (song.title + ' | مهدی سردابی'));
  const description = plain(song.seo_description || song.description || ('شنیدن و دریافت آهنگ ' + song.title + ' از مهدی سردابی.'));
  const canonical = origin + '/music/' + encodeURIComponent(song.slug) + '/';
  const cover = absolute(song.cover_path) || (song.cover_path
    ? 'https://itlmfuxdrvfjtzyvsydj.supabase.co/storage/v1/object/public/covers/' + String(song.cover_path).replace(/^\/+/, '')
    : 'https://itlmfuxdrvfjtzyvsydj.supabase.co/storage/v1/object/public/gallery/761206643_1796985569409886.jpeg');
  const audio = absolute(song.audio_path) || (song.audio_path
    ? 'https://itlmfuxdrvfjtzyvsydj.supabase.co/storage/v1/object/public/music/' + String(song.audio_path).replace(/^\/+/, '')
    : '');
  const lyrics = song.lyrics ? '<section><h2>متن ترانه</h2><p class="lyrics">' + esc(song.lyrics) + '</p></section>' : '';
  const audioHtml = audio ? '<section><h2>شنیدن آهنگ</h2><audio controls preload="none" src="' + esc(audio) + '">مرورگر شما از پخش صوت پشتیبانی نمی‌کند.</audio></section>' : '';
  const recording = {
    '@context': 'https://schema.org',
    '@type': 'MusicRecording',
    name: song.title,
    byArtist: { '@type': 'Person', name: 'مهدی سردابی', url: origin + '/' },
    inLanguage: 'fa-IR',
    ...(song.release_date ? { datePublished: song.release_date } : {}),
    ...(song.duration_seconds ? { duration: 'PT' + Math.floor(song.duration_seconds / 60) + 'M' + (song.duration_seconds % 60) + 'S' } : {}),
    ...(audio ? { audio: { '@type': 'AudioObject', contentUrl: audio, encodingFormat: 'audio/mpeg' } } : {}),
    image: cover,
    ...(song.credits ? { producer: { '@type': 'Person', name: 'مهدی سردابی' }, creditText: song.credits } : {})
  };
  return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="' + esc(canonical) + '"><meta property="og:type" content="music.song"><meta property="og:site_name" content="مهدی سردابی | وب‌سایت رسمی"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '"><meta property="og:image" content="' + esc(cover) + '"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + '"><meta name="twitter:description" content="' + esc(description) + '"><meta name="twitter:image" content="' + esc(cover) + '"><script type="application/ld+json">' + JSON.stringify(recording).replace(/</g, '\\u003c') + '<\/script><style>body{margin:0;background:#10100f;color:#eee5d5;font:18px/2 system-ui,sans-serif}main{max-width:820px;margin:8vh auto;padding:24px}img{width:min(100%,520px);aspect-ratio:1;object-fit:cover;border-radius:20px;display:block;margin:24px auto}h1,h2{color:#e6cc98}p{white-space:pre-wrap}audio{width:100%}a{color:#e6cc98}</style></head><body><main><a href="/">مهدی سردابی | صفحه اصلی</a><img src="' + esc(cover) + '" alt="جلد آهنگ ' + esc(song.title) + '"><h1>' + esc(song.title) + '</h1><p>' + esc(description) + '</p>' + (song.credits ? '<p>عوامل تولید: ' + esc(song.credits) + '</p>' : '') + (song.release_date ? '<p>تاریخ انتشار: ' + esc(date(song.release_date)) + '</p>' : '') + audioHtml + lyrics + '<p><a href="/">بازگشت به وب‌سایت رسمی مهدی سردابی</a></p></main></body></html>';
}

const songs = await getPublishedSongs();
const valid = songs.filter(song => song.slug && /^[a-zA-Z0-9\u0600-\u06FF_-]+$/.test(song.slug));
const urls = [origin + '/', ...valid.map(song => origin + '/music/' + encodeURIComponent(song.slug) + '/')];
for (const song of valid) {
  const file = join('music', song.slug, 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, page(song), 'utf8');
}
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(url => '  <url><loc>' + esc(url) + '</loc></url>').join('\n') + '\n</urlset>\n';
await writeFile('sitemap.xml', sitemap, 'utf8');
console.log('Generated ' + valid.length + ' published song pages and sitemap URLs.');
