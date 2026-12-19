import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/metadata.json',
]);

function getBaseUrl(req) {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

app.use((req, res, next) => {
  const normalized = path.posix.normalize(req.path);
  if (BLOCKED_PATHS.has(normalized) || normalized.startsWith('/node_modules')) {
    return res.status(404).send('Not Found');
  }
  next();
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.type('text/plain').send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

const PAGE_ROUTES = [
  { slug: '', route: ['/', '/index.html'], file: 'index.html' },
  { slug: 'academics', route: ['/academics/', '/academics/index.html'], file: 'academics/index.html' },
  { slug: 'research', route: ['/research/', '/research/index.html'], file: 'research/index.html' },
  { slug: 'projects', route: ['/projects/', '/projects/index.html'], file: 'projects/index.html' },
  { slug: 'leadership', route: ['/leadership/', '/leadership/index.html'], file: 'leadership/index.html' },
  { slug: 'contact', route: ['/contact/', '/contact/index.html'], file: 'contact/index.html' },
];

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const lastmod = new Date().toISOString().split('T')[0];
  const urls = [
    {
      loc: `${baseUrl}/`,
      priority: '1.0',
      changefreq: 'weekly',
      image: {
        loc: `${baseUrl}/divanshu-sharma.jpg`,
        title: 'Divanshu Sharma (MS25237) – IISER Mohali & IIT Guwahati',
      },
    },
    { loc: `${baseUrl}/academics/`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${baseUrl}/research/`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${baseUrl}/projects/`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${baseUrl}/leadership/`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${baseUrl}/contact/`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${baseUrl}/resume.pdf`, priority: '0.7', changefreq: 'monthly' },
    {
      loc: `${baseUrl}/assets/aistudio/Coastal_Groundwater_Dynamics_Research_Paper_311d3b98.pdf`,
      priority: '0.8',
      changefreq: 'monthly',
    },
    {
      loc: `${baseUrl}/assets/aistudio/Final_Report_DIvanshu__1__dce1f907.pdf`,
      priority: '0.7',
      changefreq: 'monthly',
    },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${
      u.image
        ? `
    <image:image>
      <image:loc>${u.image.loc}</image:loc>
      <image:title>${u.image.title}</image:title>
    </image:image>`
        : ''
    }
  </url>`
  )
  .join('\n')}
</urlset>
`;
  res.type('application/xml').send(xml);
});

for (const page of PAGE_ROUTES) {
  app.get(page.route, async (req, res, next) => {
    try {
      if (page.slug && req.path === `/${page.slug}`) {
        return res.redirect(301, `/${page.slug}/`);
      }
      const baseUrl = getBaseUrl(req);
      let html = await fs.readFile(path.join(__dirname, page.file), 'utf-8');
      html = html.replaceAll('https://divanshusharma999.github.io', baseUrl);
      res.type('text/html').send(html);
    } catch (err) {
      next(err);
    }
  });
}

// Serve public/ assets (including /assets/aistudio/*) and root static files
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'ignore' }));
app.use(express.static(__dirname, { dotfiles: 'ignore' }));

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
