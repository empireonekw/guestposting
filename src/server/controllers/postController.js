import Post from '../models/Post';
import { json, readBody, serverError, queryParams, getPaging, pageInfo, escapeRegex } from '../http';
import { str, objectId, oneOf, ValidationError } from '../validate';
import { cleanArticle, wordCount } from '../articleHtml';
import logActivity from '../logger';

// Module 12: blog posts and simple pages, written in Admin → Blog / Pages.
// Public pages read them straight from the database (src/app/blog, pages).

export const KINDS = ['post', 'page'];
// Paths already used by the site, so a page can't hide one of them.
const RESERVED = new Set(['admin', 'api', 'new', 'edit', 'blog', 'pages', 'sites', 'login', 'register']);

export const slugify = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

const readTags = (value) => {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(list.map((t) => String(t).trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 8);
};

const readPost = (body, kind) => {
  const title = str(body.title, 'title', 'Title', { max: 160 });
  const slug = slugify(body.slug || title);
  if (!slug) throw new ValidationError('Add a web address (letters and numbers)', 'slug');
  if (RESERVED.has(slug)) throw new ValidationError('That web address is already used by the site. Pick another.', 'slug');
  const status = oneOf(body.status, 'status', 'Status', ['draft', 'published'], { required: false }) || 'draft';
  const bodyHtml = cleanArticle(body.bodyHtml, { field: 'bodyHtml', required: status === 'published', minWords: status === 'published' ? 20 : 1 }) || '';
  return {
    kind,
    title,
    slug,
    excerpt: str(body.excerpt, 'excerpt', 'Summary', { required: false, max: 400 }),
    bodyHtml,
    words: wordCount(bodyHtml),
    tags: kind === 'post' ? readTags(body.tags) : [],
    status,
    seoTitle: str(body.seoTitle, 'seoTitle', 'Search title', { required: false, max: 70 }),
    seoDescription: str(body.seoDescription, 'seoDescription', 'Search description', { required: false, max: 170 }),
  };
};

const kindOf = (request) => {
  const k = queryParams(request).kind;
  return KINDS.includes(k) ? k : 'post';
};

// GET /api/admin/posts?kind=post|page&q=&status=
export const adminListPosts = async (request) => {
  try {
    const q = queryParams(request);
    const kind = kindOf(request);
    const query = { kind };
    if (['draft', 'published'].includes(q.status)) query.status = q.status;
    if (q.q) query.title = { $regex: escapeRegex(String(q.q).slice(0, 80)), $options: 'i' };
    const paging = getPaging(request);
    const [posts, total] = await Promise.all([
      Post.find(query).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit)
        .select('-bodyHtml').populate('author', 'name').lean(),
      Post.countDocuments(query),
    ]);
    return json({ posts, ...pageInfo(total, paging) });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/posts/:id
export const adminGetPost = async (request, params) => {
  try {
    const post = await Post.findById(objectId(params.id, 'id', 'Post')).lean();
    if (!post) return json({ message: 'Not found' }, 404);
    return json(post);
  } catch (error) {
    return serverError(error);
  }
};

const saveError = (error) => {
  if (error?.code === 11000) return json({ message: 'Another one already uses this web address. Pick another.', field: 'slug' }, 409);
  return serverError(error);
};

// POST /api/admin/posts?kind=
export const adminCreatePost = async (request, params, user) => {
  try {
    const kind = kindOf(request);
    const fields = readPost(await readBody(request), kind);
    const post = await Post.create({
      ...fields, author: user._id, updatedBy: user._id, ...(fields.status === 'published' ? { publishedAt: new Date() } : {}),
    });
    await logActivity(user._id, kind === 'page' ? 'PAGE_CREATED' : 'POST_CREATED', post._id, fields.title);
    return json(post, 201);
  } catch (error) {
    return saveError(error);
  }
};

// PUT /api/admin/posts/:id
export const adminUpdatePost = async (request, params, user) => {
  try {
    const post = await Post.findById(objectId(params.id, 'id', 'Post'));
    if (!post) return json({ message: 'Not found' }, 404);
    const fields = readPost(await readBody(request), post.kind);
    const publishing = fields.status === 'published' && !post.publishedAt;
    Object.assign(post, fields, { updatedBy: user._id, ...(publishing ? { publishedAt: new Date() } : {}) });
    await post.save();
    await logActivity(user._id, post.kind === 'page' ? 'PAGE_UPDATED' : 'POST_UPDATED', post._id, fields.title);
    return json(post);
  } catch (error) {
    return saveError(error);
  }
};

// DELETE /api/admin/posts/:id
export const adminDeletePost = async (request, params, user) => {
  try {
    const post = await Post.findByIdAndDelete(objectId(params.id, 'id', 'Post'));
    if (!post) return json({ message: 'Not found' }, 404);
    await logActivity(user._id, post.kind === 'page' ? 'PAGE_DELETED' : 'POST_DELETED', post._id, post.title);
    return json({ message: 'Deleted.' });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- for the public pages (server components) ----------

export const PER_PAGE = 12;

export const publishedPosts = async ({ page = 1, tag } = {}) => {
  const query = { kind: 'post', status: 'published', ...(tag ? { tags: tag } : {}) };
  const [posts, total] = await Promise.all([
    Post.find(query).sort({ publishedAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE)
      .select('title slug excerpt tags publishedAt words').populate('author', 'name').lean(),
    Post.countDocuments(query),
  ]);
  return { posts, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
};

export const publishedOne = (kind, slug) => Post.findOne({ kind, slug: String(slug || '').toLowerCase(), status: 'published' })
  .populate('author', 'name').lean();

export const allPublished = () => Post.find({ status: 'published' }).select('kind slug updatedAt').lean();
