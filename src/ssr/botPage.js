import { PrismaClient } from '@prisma/client';
import { marked } from 'marked';

const prisma = new PrismaClient();

export async function renderBotPage(req, res, next) {
  try {
    const bot = await prisma.bot.findUnique({ where: { slug: req.params.slug } });
    if (!bot) return res.status(404).render('404');
    const html = marked.parse(bot.contentMd || '');
    res.render('bot_detail', { bot, html });
  } catch (e) { next(e); }
}