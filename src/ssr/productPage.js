import { PrismaClient } from '@prisma/client';
import { marked } from 'marked';

const prisma = new PrismaClient();

export async function renderProductPage(req, res, next) {
  try {
    const { categorySlug, productId } = req.params;
    const category = await prisma.hostingCategory.findUnique({ where: { slug: categorySlug } });
    if (!category) return res.status(404).render('404');
    const product = await prisma.hostingProduct.findUnique({ where: { id: productId } });
    if (!product || product.categoryId !== category.id) return res.status(404).render('404');
    const html = marked.parse(product.descriptionMd || '');
    res.render('product_detail', { category, product, html });
  } catch (e) { next(e); }
}