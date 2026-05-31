/**
 * Loom Indica — Blog Module
 * Blog listing (filters, search, pagination) + detail page (content, comments, related posts)
 * @version 1.0.0
 */
const LoomBlog = (() => {
  let state = { page: 1, limit: 9, total: 0, category: '', tag: '', search: '', loading: false };

  // ── LISTING PAGE ────────────────────────────────────────────────────────
  async function initListing() {
    const p = new URLSearchParams(window.location.search);
    state.category = p.get('category') || '';
    state.tag      = p.get('tag')      || '';
    state.search   = p.get('q')        || '';
    const si = document.getElementById('blog-search-input');
    if (si && state.search) si.value = state.search;
    await Promise.all([loadCategories(), loadRecentPosts(), loadTags()]);
    await loadPosts();
    bindListingEvents();
  }

  async function loadPosts() {
    if (state.loading) return;
    state.loading = true;
    const grid = document.getElementById('blog-grid');
    if (!grid) { state.loading = false; return; }
    grid.innerHTML = Array(6).fill(0).map(() => `
      <div class="col-lg-4 col-md-6">
        <div class="blog-card-skeleton">
          <div class="skeleton-img shimmer"></div>
          <div class="p-3">
            <div class="skeleton-tag shimmer mb-2" style="height:18px;width:60px;border-radius:20px"></div>
            <div class="shimmer mb-2" style="height:22px;border-radius:6px"></div>
            <div class="shimmer" style="height:14px;width:80%;border-radius:6px"></div>
          </div>
        </div>
      </div>`).join('');
    try {
      const q = { page: state.page, limit: state.limit };
      if (state.category) q.category = state.category;
      if (state.tag)      q.tag      = state.tag;
      if (state.search)   q.q        = state.search;
      const data = await LoomAPI.Blog.list(q);
      state.total = data.count || 0;
      renderPosts(grid, data.results || []);
      renderPagination(data.count);
    } catch {
      grid.innerHTML = `<div class="col-12 text-center py-5">
        <i class="ri-article-line fs-1 text-muted"></i>
        <p class="mt-2 text-muted">Could not load posts. Please try again.</p></div>`;
    }
    state.loading = false;
  }

  function renderPosts(grid, posts) {
    if (!posts.length) {
      grid.innerHTML = `<div class="col-12 text-center py-5">
        <i class="ri-newspaper-line" style="font-size:3rem;color:var(--loom-saffron)"></i>
        <h4 class="mt-3" style="font-family:var(--font-heading)">No stories found</h4>
        <a href="blog.html" class="btn btn-loom-outline mt-2">View All Stories</a></div>`;
      return;
    }
    grid.innerHTML = posts.map(post => `
      <div class="col-lg-4 col-md-6">
        <article class="loom-blog-card">
          <a href="blog-detail.html?slug=${post.slug}" class="blog-card-img-wrap">
            <img src="${post.thumbnail || 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80'}"
                 alt="${post.title}" loading="lazy">
            ${post.category ? `<span class="blog-cat-badge">${post.category}</span>` : ''}
          </a>
          <div class="blog-card-body">
            <div class="blog-meta">
              <span><i class="ri-calendar-line me-1"></i>${LoomUtils.formatDate(post.created_at)}</span>
              <span><i class="ri-time-line me-1"></i>${post.read_time || 5} min read</span>
            </div>
            <h3 class="blog-card-title"><a href="blog-detail.html?slug=${post.slug}">${post.title}</a></h3>
            <p class="blog-card-excerpt">${post.excerpt || ''}</p>
            <div class="blog-card-footer">
              <div class="blog-author">
                <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(post.author_name||'Loom')}&background=2D1B69&color=fff&size=32"
                     alt="${post.author_name}" class="author-avatar">
                <span>${post.author_name || 'Loom Indica'}</span>
              </div>
              <a href="blog-detail.html?slug=${post.slug}" class="read-more-link">
                Read Story <i class="ri-arrow-right-long-line"></i>
              </a>
            </div>
          </div>
        </article>
      </div>`).join('');
  }

  async function loadCategories() {
    try {
      const cats = await LoomAPI.Blog.categories();
      const el = document.getElementById('blog-categories');
      if (!el || !cats.length) return;
      el.innerHTML = cats.map(c => `<li><a href="blog.html?category=${c.slug}"
        class="${state.category === c.slug ? 'active' : ''}">${c.name} <span>(${c.post_count||0})</span></a></li>`).join('');
    } catch {}
  }

  async function loadRecentPosts() {
    try {
      const data = await LoomAPI.Blog.list({ limit: 4, page: 1 });
      const el = document.getElementById('blog-recent-posts');
      if (!el || !data.results?.length) return;
      el.innerHTML = data.results.map(p => `
        <li class="recent-post-item">
          <a href="blog-detail.html?slug=${p.slug}" class="recent-post-img">
            <img src="${p.thumbnail||'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=80&q=80'}"
                 alt="${p.title}" loading="lazy">
          </a>
          <div class="recent-post-info">
            <a href="blog-detail.html?slug=${p.slug}">${p.title}</a>
            <small>${LoomUtils.formatDate(p.created_at)}</small>
          </div>
        </li>`).join('');
    } catch {}
  }

  async function loadTags() {
    try {
      const tags = await LoomAPI.Blog.tags();
      const el = document.getElementById('blog-tags');
      if (!el || !tags.length) return;
      el.innerHTML = tags.map(t =>
        `<a href="blog.html?tag=${t.slug}" class="tag-pill ${state.tag===t.slug?'active':''}">${t.name}</a>`
      ).join('');
    } catch {}
  }

  function renderPagination(total) {
    const el = document.getElementById('blog-pagination');
    if (!el) return;
    const pages = Math.ceil(total / state.limit);
    if (pages <= 1) { el.innerHTML = ''; return; }
    let html = '<ul class="pagination justify-content-center gap-1">';
    html += `<li class="page-item ${state.page===1?'disabled':''}"><button class="page-link" data-page="${state.page-1}"><i class="ri-arrow-left-s-line"></i></button></li>`;
    for (let i = 1; i <= pages; i++) html += `<li class="page-item ${i===state.page?'active':''}"><button class="page-link" data-page="${i}">${i}</button></li>`;
    html += `<li class="page-item ${state.page===pages?'disabled':''}"><button class="page-link" data-page="${state.page+1}"><i class="ri-arrow-right-s-line"></i></button></li></ul>`;
    el.innerHTML = html;
    el.querySelectorAll('[data-page]').forEach(btn => btn.addEventListener('click', () => {
      const pg = parseInt(btn.dataset.page);
      if (pg < 1 || pg > pages || pg === state.page) return;
      state.page = pg; loadPosts();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  }

  function bindListingEvents() {
    const sf = document.getElementById('blog-search-form');
    if (sf) sf.addEventListener('submit', e => {
      e.preventDefault();
      state.search = document.getElementById('blog-search-input')?.value.trim() || '';
      state.page = 1; loadPosts();
    });
  }

  // ── DETAIL PAGE ────────────────────────────────────────────────────────
  async function initDetail() {
    const slug = new URLSearchParams(window.location.search).get('slug');
    if (!slug) { window.location.href = 'blog.html'; return; }
    try {
      const post = await LoomAPI.Blog.detail(slug);
      renderDetail(post);
      await Promise.all([loadRelatedPosts(post.category_slug, slug), loadComments(slug), loadCategories(), loadRecentPosts(), loadTags()]);
      bindDetailEvents(slug);
    } catch {
      const c = document.getElementById('blog-detail-content');
      if (c) c.innerHTML = `<div class="text-center py-5">
        <i class="ri-article-line" style="font-size:4rem;color:var(--loom-saffron)"></i>
        <h3 class="mt-3">Story not found</h3>
        <a href="blog.html" class="btn btn-loom mt-3">← Back to Stories</a></div>`;
    }
  }

  function renderDetail(post) {
    document.title = `${post.title} — Loom Indica Stories`;
    setEl('blog-detail-title', post.title);
    setEl('blog-detail-category', post.category || '');
    setEl('blog-detail-date', LoomUtils.formatDate(post.created_at));
    setEl('blog-detail-read-time', `${post.read_time || 5} min read`);
    setEl('blog-detail-author', post.author_name || 'Loom Indica');
    setEl('blog-breadcrumb-title', post.title);
    const hero = document.getElementById('blog-detail-hero');
    if (hero && post.featured_image) hero.src = post.featured_image;
    const avatar = document.getElementById('blog-detail-author-avatar');
    if (avatar) avatar.src = post.author_avatar ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(post.author_name||'Loom')}&background=2D1B69&color=fff&size=80`;
    const body = document.getElementById('blog-detail-body');
    if (body) body.innerHTML = post.content || '';
    const tagsEl = document.getElementById('blog-detail-tags');
    if (tagsEl && post.tags?.length)
      tagsEl.innerHTML = post.tags.map(t => `<a href="blog.html?tag=${t.slug}" class="tag-pill">${t.name}</a>`).join('');
    const pageUrl = encodeURIComponent(window.location.href);
    const pageTitle = encodeURIComponent(post.title);
    const shareMap = {
      'share-facebook': `https://facebook.com/sharer/sharer.php?u=${pageUrl}`,
      'share-twitter':  `https://twitter.com/intent/tweet?url=${pageUrl}&text=${pageTitle}`,
      'share-whatsapp': `https://wa.me/?text=${pageTitle}%20${pageUrl}`,
    };
    Object.entries(shareMap).forEach(([id, url]) => { const el = document.getElementById(id); if (el) el.href = url; });
  }

  async function loadRelatedPosts(catSlug, currentSlug) {
    try {
      const data = await LoomAPI.Blog.list({ category: catSlug, limit: 4 });
      const posts = (data.results||[]).filter(p => p.slug !== currentSlug).slice(0,3);
      const el = document.getElementById('related-posts-grid');
      if (!el || !posts.length) return;
      el.innerHTML = posts.map(p => `
        <div class="col-md-4">
          <article class="loom-blog-card loom-blog-card-sm">
            <a href="blog-detail.html?slug=${p.slug}" class="blog-card-img-wrap">
              <img src="${p.thumbnail||'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80'}" alt="${p.title}" loading="lazy">
            </a>
            <div class="blog-card-body">
              <div class="blog-meta"><span>${LoomUtils.formatDate(p.created_at)}</span></div>
              <h4 class="blog-card-title"><a href="blog-detail.html?slug=${p.slug}">${p.title}</a></h4>
            </div>
          </article>
        </div>`).join('');
    } catch {}
  }

  async function loadComments(slug) {
    try {
      const data = await LoomAPI.Blog.comments(slug);
      setEl('blog-comment-count', data.count || 0);
      const el = document.getElementById('blog-comments-list');
      if (!el) return;
      if (!data.results?.length) { el.innerHTML = `<p class="text-muted text-center py-3">Be the first to share your thoughts!</p>`; return; }
      el.innerHTML = data.results.map(c => `
        <div class="comment-item">
          <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(c.author_name)}&background=C4984A&color=fff&size=48"
               alt="${c.author_name}" class="comment-avatar">
          <div class="comment-body">
            <div class="comment-header"><strong>${c.author_name}</strong><span class="comment-date">${LoomUtils.formatDate(c.created_at)}</span></div>
            <p>${c.body}</p>
          </div>
        </div>`).join('');
    } catch {}
  }

  function bindDetailEvents(slug) {
    const form = document.getElementById('blog-comment-form');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]');
      const name    = document.getElementById('comment-name')?.value.trim();
      const email   = document.getElementById('comment-email')?.value.trim();
      const message = document.getElementById('comment-message')?.value.trim();
      if (!name || !email || !message) { LoomUtils.showToast('Please fill all fields.', 'warning'); return; }
      btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Posting...';
      try {
        await LoomAPI.Blog.addComment(slug, { name, email, body: message });
        LoomUtils.showToast('Comment posted! Awaiting moderation.', 'success');
        form.reset(); await loadComments(slug);
      } catch { LoomUtils.showToast('Could not post comment.', 'error'); }
      finally { btn.disabled = false; btn.innerHTML = '<i class="ri-send-plane-line me-2"></i>Post Comment'; }
    });
    const copyBtn = document.getElementById('share-copy-link');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(window.location.href);
      LoomUtils.showToast('Link copied!', 'success');
    });
  }

  function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

  return { initListing, initDetail };
})();

window.LoomBlog = LoomBlog;
