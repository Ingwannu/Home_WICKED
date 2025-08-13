import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import authRouter from './src/routes/auth.js';
import adminRouter from './src/routes/admin.js';
import publicRouter from './src/routes/public.js';
import profileRouter from './src/routes/profile.js';
import adminPanelRouter from './src/routes/admin_panel.js';
import uploadRouter from './src/routes/upload.js';

const prisma = new PrismaClient();
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "script-src": ["'self'", "'unsafe-inline'", "https:"],
      "style-src": ["'self'", "https:", "'unsafe-inline'"],
      "img-src": ["'self'", "data:"]
    }
  }
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({ origin: CORS_ORIGINS.length ? CORS_ORIGINS : true, credentials: true }));
app.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));

app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, process.env.UPLOAD_DIR || 'uploads')));

app.get('/logo.png', (req, res) => {
  res.sendFile(path.join(__dirname, 'logo.png'));
});

// locals for templates
app.use(async (req, res, next) => {
  res.locals.user = null;
  try {
    const token = req.cookies?.access_token;
    if (token) {
      const { verifyAccessToken } = await import('./src/utils/jwt.js');
      const payload = verifyAccessToken(token);
      if (payload?.sub) {
        const user = await prisma.user.findUnique({ where: { id: payload.sub } });
        if (user) res.locals.user = user;
      }
    }
  } catch (e) {
    // ignore token errors in templates
  }
  next();
});

app.get('/', (req, res) => {
  res.render('index', { title: 'WICKED — Discord Bot & Dev Team' });
});

app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/public', publicRouter);
app.use('/profile', profileRouter);
app.use('/api/upload', uploadRouter);
app.use('/admin-panel', adminPanelRouter);

// Public SSR pages
import { renderBotPage } from './src/ssr/botPage.js';
import { renderProductPage } from './src/ssr/productPage.js';
app.get('/bots/:slug', renderBotPage);
app.get('/hosting/:categorySlug/:productId', renderProductPage);

app.get('/discord-bot', (req, res) => res.render('bots')); // placeholder view
app.get('/outsourcing', (req, res) => res.render('outsourcing'));
app.get('/hosting', (req, res) => res.render('hosting'));

app.use((req, res) => {
  res.status(404).render('404');
});

app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) {
    res.status(500).json({ error: 'Internal Server Error' });
  } else {
    res.status(500).render('500');
  }
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;