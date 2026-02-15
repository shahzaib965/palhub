const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function hideLoader() {
  const loader = $("#app-loader");
  if (!loader) return;
  loader.classList.add("fade-out");
  setTimeout(() => (loader.style.display = "none"), 350);
}
const seenLoader = localStorage.getItem("palhub-seen-v1");
const loaderEl = $("#app-loader");
if (loaderEl) {
  if (seenLoader) hideLoader();
  window.addEventListener("load", () => {
    hideLoader();
    localStorage.setItem("palhub-seen-v1", "1");
  });
}
window.addEventListener("load", () => {
  const imgInput = $("#imageInput");
  const vidInput = $("#videoInput");
  const imgLabel = document.querySelector('label[for="imageInput"]');
  const vidLabel = document.querySelector('label[for="videoInput"]');
  const composer = document.querySelector(".composer");
  const composerForm = $("#composerForm");
  const caption = composerForm?.querySelector('textarea[name="content"]');
  const actionsLeft = composerForm?.querySelector(".actions-left");
  const postBtn = composerForm?.querySelector(".post-btn");
  function updateComposerActive() {
    if (!composer || !composerForm) return;
    const hasText = !!(caption && caption.value.trim());
    const hasImg = (imgInput?.files?.length || 0) > 0;
    const hasVid = (vidInput?.files?.length || 0) > 0;
    const isFocus = document.activeElement === caption;
    const wasActive = composer.classList.contains("active");
    const nowActive = (hasText || hasImg || hasVid || isFocus);
    composer.classList.toggle("active", nowActive);
    if (!wasActive && nowActive) {
      if (actionsLeft) { addAnimOnce(actionsLeft, "anim-reveal", 180); }
      if (postBtn) { addAnimOnce(postBtn, "anim-shift", 180); }
      if (imgLabel) addAnimOnce(imgLabel, "anim-pop", 320);
      if (vidLabel) addAnimOnce(vidLabel, "anim-pop", 320);
    } else if (wasActive && !nowActive) {
      if (postBtn) { addAnimOnce(postBtn, "anim-shift-out", 180); }
      if (actionsLeft) {
        actionsLeft.classList.add("force-show", "anim-hide");
        actionsLeft.addEventListener("animationend", () => {
          actionsLeft.classList.remove("force-show", "anim-hide");
        }, { once: true });
      }
    }
  }
  if (caption) {
    caption.addEventListener("focus", updateComposerActive);
    caption.addEventListener("input", updateComposerActive);
    caption.addEventListener("blur", updateComposerActive);
  }
  if (imgInput) imgInput.addEventListener("change", () => {
    const files = Array.from(imgInput.files || []);
    if (imgLabel) imgLabel.classList.toggle("selected", files.length > 0);
    updateComposerPreviewRow();
    updateComposerActive();
  });
  if (vidInput) vidInput.addEventListener("change", () => {
    if (vidLabel) vidLabel.classList.toggle("selected", !!vidInput.files[0]);
    updateComposerPreviewRow();
    updateComposerActive();
  });
  if (composerForm) composerForm.addEventListener("reset", () => { setTimeout(updateComposerActive, 0); });
  updateComposerActive();
  if (postBtn) {
    postBtn.addEventListener("click", (e) => {
      const hasText = !!(caption && caption.value.trim());
      const hasImg = (imgInput?.files?.length || 0) > 0;
      const hasVid = (vidInput?.files?.length || 0) > 0;
      if (!hasText && !hasImg && !hasVid) {
        e.preventDefault();
        if (composer) composer.classList.add("active");
        if (actionsLeft) addAnimOnce(actionsLeft, "anim-reveal", 180);
        if (imgLabel) addAnimOnce(imgLabel, "anim-pop", 320);
        if (vidLabel) addAnimOnce(vidLabel, "anim-pop", 320);
        if (caption) caption.focus();
      }
    });
  }
});
function updateComposerPreviewRow() {
  const prev = $("#imagesPreview");
  if (!prev) return;
  prev.innerHTML = "";
  const imgInput = $("#imageInput");
  const vidInput = $("#videoInput");
  const imgs = Array.from(imgInput?.files || []);
  imgs.forEach((f, idx) => {
    const url = URL.createObjectURL(f);
    const wrap = document.createElement("div");
    wrap.className = "thumb-wrap";
    const img = document.createElement("img");
    img.src = url;
    img.className = "thumb";
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "thumb-remove";
    rm.setAttribute("aria-label", "Remove");
    rm.textContent = "✕";
    rm.addEventListener("click", (e) => {
      e.preventDefault();
      try { URL.revokeObjectURL(url); } catch {}
      const dt = new DataTransfer();
      imgs.forEach((g, j) => { if (j !== idx) dt.items.add(g); });
      if (imgInput) {
        imgInput.files = dt.files;
        imgInput.dispatchEvent(new Event("change"));
      }
    });
    wrap.appendChild(img);
    wrap.appendChild(rm);
    prev.appendChild(wrap);
  });
  const vid = vidInput?.files && vidInput.files[0];
  if (vid) {
    const url = URL.createObjectURL(vid);
    const wrap = document.createElement("div");
    wrap.className = "thumb-wrap";
    const v = document.createElement("video");
    v.src = url;
    v.className = "thumb";
    v.muted = true;
    v.loop = true;
    try { v.load(); } catch(e){}
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "thumb-remove";
    rm.setAttribute("aria-label", "Remove");
    rm.textContent = "✕";
    rm.addEventListener("click", (e) => {
      e.preventDefault();
      try { URL.revokeObjectURL(url); } catch {}
      if (vidInput) {
        vidInput.value = "";
        vidInput.dispatchEvent(new Event("change"));
      }
    });
    wrap.appendChild(v);
    wrap.appendChild(rm);
    prev.appendChild(wrap);
  }
}

const themeToggle = $("#themeToggle");
if (themeToggle) {
  const html = document.documentElement;
  const saved = localStorage.getItem("palhub-theme");
  if (saved) html.setAttribute("data-theme", saved);
  themeToggle.addEventListener("click", () => {
    const cur = html.getAttribute("data-theme") === "light" ? "dark" : "light";
    html.setAttribute("data-theme", cur);
    localStorage.setItem("palhub-theme", cur);
  });
}
function attachRipple(el) {
  el.addEventListener("click", function (e) {
    const rect = this.getBoundingClientRect();
    const d = Math.max(rect.width, rect.height);
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.width = ripple.style.height = d + "px";
    ripple.style.left = e.clientX - rect.left - d / 2 + "px";
    ripple.style.top = e.clientY - rect.top - d / 2 + "px";
    this.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  });
}
[".primary", ".secondary", ".danger", ".bottom-nav a", ".icon-btn", ".file-btn", ".settings .option", ".sidebar nav a"].forEach((sel) => $$(sel).forEach(attachRipple));

const openPostModal = $("#openPostModal");
const closePostModal = $("#closePostModal");
const postModal = $("#postModal");
const openPostModalInline = $("#openPostModalInline");
function showPostModal() {
  document.documentElement.classList.add("modal-open");
  postModal.classList.remove("hidden");
}
const topBell = document.querySelector(".top-nav .actions .icon-bell");
const topChat = document.querySelector(".top-nav .actions .icon-chat");
const topProfile = document.querySelector(".top-nav .actions .icon-profile");
const topGear = document.querySelector(".top-nav .actions .icon-gear");
function addAnimOnce(el, cls, dur=700) {
  if (!el) return;
  el.classList.add(cls);
  const clear = () => el.classList.remove(cls);
  el.addEventListener("animationend", clear, { once: true });
  setTimeout(clear, dur);
}
if (topBell) topBell.addEventListener("pointerdown", ()=> addAnimOnce(topBell, "anim-bell", 700));
if (topChat) topChat.addEventListener("pointerdown", ()=> addAnimOnce(topChat, "anim-bounce", 450));
if (topProfile) topProfile.addEventListener("pointerdown", ()=> addAnimOnce(topProfile, "anim-pop", 360));
if (topGear) topGear.addEventListener("pointerdown", ()=> addAnimOnce(topGear, "anim-spin", 600));

const captionSheet = $("#captionSheet");
const closeSheet = $("#closeSheet");
function showCaptionSheet(text) {
  document.documentElement.classList.add("modal-open");
  if (captionSheet) {
    captionSheet.classList.add("active");
    const cc = $("#sheetContent");
    if (cc) cc.textContent = text || "";
  }
}
if (closeSheet && captionSheet) {
  closeSheet.addEventListener("click", () => {
    document.documentElement.classList.remove("modal-open");
    captionSheet.classList.remove("active");
  });
}
const closeReelComments = $("#closeReelComments");
const reelCommentsSheet = $("#reelCommentsSheet");
if (closeReelComments && reelCommentsSheet) {
  closeReelComments.addEventListener("click", () => {
    document.documentElement.classList.remove("modal-open");
    reelCommentsSheet.classList.remove("active");
    reelCommentsSheet.removeAttribute("data-reel-id");
  });
}
// open sheet on upward swipe from caption
let startY = null;
document.addEventListener("touchstart", (e) => {
  const cap = e.target.closest(".caption");
  if (cap) startY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener("touchend", (e) => {
  const cap = e.target.closest(".caption");
  if (!cap || startY == null) return;
  const endY = (e.changedTouches && e.changedTouches[0]?.clientY) || startY;
  if (startY - endY > 20) {
    const full = cap.dataset.full || cap.textContent || "";
    showCaptionSheet(full);
  }
  startY = null;
}, { passive: true });
function hidePostModal() {
  const card = postModal && postModal.querySelector(".modal-card");
  if (card) {
    card.classList.add("closing");
    setTimeout(() => {
      card.classList.remove("closing");
      postModal.classList.add("hidden");
      document.documentElement.classList.remove("modal-open");
    }, 160);
  } else {
    postModal.classList.add("hidden");
    document.documentElement.classList.remove("modal-open");
  }
  if (postImageFile) { postImageFile.value = ""; }
  if (postVideoFile) { postVideoFile.value = ""; }
  if (postImageLabel) { postImageLabel.classList.remove("selected"); }
  if (postVideoLabel) { postVideoLabel.classList.remove("selected"); }
  if (postImagePreview) { postImagePreview.src = ""; postImagePreview.classList.add("hidden"); }
  if (postVideoPreview) { postVideoPreview.src = ""; postVideoPreview.classList.add("hidden"); }
  if (postPreview) { postPreview.classList.add("hidden"); postPreview.innerHTML = ""; }
}
if (openPostModal) openPostModal.addEventListener("click", (e)=>{ e.preventDefault(); showPostModal(); });
if (openPostModalInline) openPostModalInline.addEventListener("click", (e)=>{ e.preventDefault(); showPostModal(); });
if (closePostModal) closePostModal.addEventListener("click", hidePostModal);

// Search page micro-animations when results are present
const searchForm = document.querySelector(".search .search-form");
if (searchForm && searchForm.classList.contains("has-results")) {
  addAnimOnce(searchForm, "anim-pop", 200);
  const sBtn = searchForm.querySelector(".search-btn");
  if (sBtn) addAnimOnce(sBtn, "anim-bounce", 450);
}

const postImageFile = $("#postImageFile");
const postVideoFile = $("#postVideoFile");
const postImageLabel = $("#postImageLabel");
const postVideoLabel = $("#postVideoLabel");
const postPreview = $("#postPreview");
const postImagePreview = $("#postImagePreview");
const postVideoPreview = $("#postVideoPreview");
if (postImageFile) {
  postImageFile.addEventListener("change", () => {
    const files = Array.from(postImageFile.files || []);
    if (postImageLabel) postImageLabel.classList.toggle("selected", files.length > 0);
    updatePostPreviewRow();
  });
}
if (postVideoFile) {
  postVideoFile.addEventListener("change", () => {
    const f = postVideoFile.files && postVideoFile.files[0];
    if (postVideoLabel) postVideoLabel.classList.toggle("selected", !!f);
    updatePostPreviewRow();
  });
}

function updatePostPreviewRow() {
  const prev = postPreview;
  if (!prev) return;
  prev.innerHTML = "";
  const imgs = Array.from(postImageFile?.files || []);
  imgs.forEach((f, idx) => {
    const url = URL.createObjectURL(f);
    const wrap = document.createElement("div");
    wrap.className = "thumb-wrap";
    const img = document.createElement("img");
    img.src = url;
    img.className = "preview-media";
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "thumb-remove";
    rm.setAttribute("aria-label", "Remove");
    rm.textContent = "✕";
    rm.addEventListener("click", (e) => {
      e.preventDefault();
      try { URL.revokeObjectURL(url); } catch {}
      const dt = new DataTransfer();
      imgs.forEach((g, j) => { if (j !== idx) dt.items.add(g); });
      if (postImageFile) {
        postImageFile.files = dt.files;
        postImageFile.dispatchEvent(new Event("change"));
      }
    });
    wrap.appendChild(img);
    wrap.appendChild(rm);
    prev.appendChild(wrap);
  });
  const vid = postVideoFile?.files && postVideoFile.files[0];
  if (vid) {
    const url = URL.createObjectURL(vid);
    const wrap = document.createElement("div");
    wrap.className = "thumb-wrap";
    const v = document.createElement("video");
    v.src = url;
    v.className = "preview-media";
    v.playsInline = true;
    v.controls = true;
    try { v.load(); } catch(e){}
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "thumb-remove";
    rm.setAttribute("aria-label", "Remove");
    rm.textContent = "✕";
    rm.addEventListener("click", (e) => {
      e.preventDefault();
      try { URL.revokeObjectURL(url); } catch {}
      if (postVideoFile) {
        postVideoFile.value = "";
        postVideoFile.dispatchEvent(new Event("change"));
      }
    });
    wrap.appendChild(v);
    wrap.appendChild(rm);
    prev.appendChild(wrap);
  }
  const any = imgs.length > 0 || !!vid;
  prev.classList.toggle("hidden", !any);
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  $("#toastContainer").appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

async function api(url, method = "GET", body, isForm = false) {
  const opt = { method, headers: {} };
  if (body) {
    if (isForm) opt.body = body;
    else {
      opt.headers["Content-Type"] = "application/x-www-form-urlencoded";
      opt.body = new URLSearchParams(body);
    }
  }
  let res;
  try { res = await fetch(url, opt); } catch(e) { return { ok: false, error: "network" }; }
  try { return await res.json(); } catch(e) {
    try {
      const txt = await res.text();
      return { ok: false, error: txt || "server" };
    } catch {
      return { ok: false, error: "server" };
    }
  }
}

function linkify(text) {
  if (!text) return "";
  return text.replace(/#(\w+)/g, (m, tag) => `<a href="/search?q=${encodeURIComponent(tag)}">#${tag}</a>`);
}
// Apply saved theme early
try {
  const savedTheme = localStorage.getItem("palhub-theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.setAttribute("data-theme", savedTheme);
  }
} catch {}
function cardHTML(p) {
  const time = new Date(p.time || p.created_at).toLocaleString();
  const avatar = p.avatar ? `<img class="avatar" src="/static/${p.avatar}">` : `<div class="avatar placeholder">${p.user[0].toUpperCase()}</div>`;
  const images = Array.isArray(p.images) ? p.images : [];
  const mediaHTML = images.length > 1
    ? `<div class="carousel">${images.map((src)=>`<img src="/static/${src}" class="media">`).join("")}</div>`
    : (p.image ? `<img src="/static/${p.image}" class="media">` : "");
  return `
    <header class="post-header">
      <div class="left">${avatar}<div class="meta"><a class="user" href="/u/${p.user}">@${p.user}</a><time>${time}</time></div></div>
      <div class="right">${p.owner ? `<button class="editBtn secondary">Edit</button><button class="deleteBtn danger">Delete</button>` : `<button class="blockBtn danger">Block</button>`}</div>
    </header>
    <p class="content">${linkify(p.content || "")}</p>
    ${mediaHTML}
    ${p.video ? `<video src="/static/${p.video}" class="media" controls></video>` : ""}
    <footer class="actions">
      <button class="likeBtn icon-btn${p.liked ? " liked" : ""}" data-liked="${p.liked ? 1 : 0}">♥ <span class="count likeCount">${p.likes || 0}</span></button>
      <button class="commentBtn icon-btn">💬 <span class="count commentCount">${typeof p.comment_count === "number" ? p.comment_count : ((p.comments || []).length)}</span></button>
      <button class="saveBtn icon-btn">🔖</button>
      <button class="shareBtn icon-btn">⤴</button>
    </footer>
    <div class="comments hidden" data-loaded="0"></div>`;
}
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".likeBtn, .saveBtn, .deleteBtn, .editBtn, .shareBtn, .blockBtn, .commentDelete, .commentEdit, .commentReply, .comment-like, .comment-vote, .commentPin, .soundBtn, .caption, .cancelEdit, .rc-reply, .rc-edit, .rc-delete");
  if (!btn) return;
  const card = btn.closest("article, .reel");
  const id = card?.dataset.id;
  const isGroup = !!card && card.dataset.group === "1";
  if (btn.classList.contains("likeBtn")) {
    const res = await api(isGroup ? `/api/group_post/${id}/like` : `/api/post/${id}/like`, "POST");
    if (res && !res.error) {
      card.querySelector(".likeCount").textContent = res.count;
      toast(res.liked ? "Liked" : "Unliked");
      btn.classList.toggle("liked", !!res.liked);
      try { btn.dataset.liked = res.liked ? "1" : "0"; } catch {}
    }
  } else if (btn.classList.contains("saveBtn")) {
    const res = await api(`/api/post/${id}/save`, "POST");
    if (res && !res.error) toast(res.saved ? "Saved" : "Unsaved");
  } else if (btn.classList.contains("deleteBtn")) {
    const res = await api(isGroup ? `/group_post/${id}/delete` : `/post/${id}/delete`, "POST");
    if (res.ok) {
      card.remove();
      toast("Deleted");
    }
  } else if (btn.classList.contains("editBtn")) {
    const contentEl = card.querySelector(".content");
    const existing = card.querySelector(".edit-inline");
    if (existing) {
      const ta = existing.querySelector("textarea[name=content]");
      if (ta) ta.focus();
      return;
    }
    const editor = document.createElement("div");
    editor.className = "edit-inline show";
    const currentText = contentEl?.textContent.replace(/<[^>]+>/g,"") || "";
    editor.innerHTML = `
      <form class="editForm" autocomplete="off">
        <textarea name="content" placeholder="Edit your post…" autocomplete="off" autocapitalize="off" spellcheck="false">${currentText}</textarea>
        <div class="row edit-actions">
          <button type="submit" class="primary saveEdit">💾 Save</button>
          <button type="button" class="secondary cancelEdit">✖ Cancel</button>
        </div>
      </form>`;
    if (contentEl) contentEl.classList.add("hidden");
    if (contentEl && contentEl.nextSibling) {
      contentEl.parentElement.insertBefore(editor, contentEl.nextSibling);
    } else if (contentEl) {
      contentEl.parentElement.appendChild(editor);
    } else {
      card.appendChild(editor);
    }
    const ta = editor.querySelector("textarea[name=content]");
    if (ta) ta.focus();
  } else if (btn.classList.contains("shareBtn")) {
    const link = `${location.origin}/go/post/${id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "PalHub Post", url: link });
        toast("Shared");
      } catch {
        try {
          await navigator.clipboard.writeText(link);
          toast("Link copied");
        } catch {
          toast(link);
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(link);
        toast("Link copied");
      } catch {
        toast(link);
      }
    }
  } else if (btn.classList.contains("blockBtn")) {
    const res = await api(`/api/post/${id}/block`, "POST");
    if (res && !res.error) {
      const u = (res.user || "").trim();
      card.remove();
      toast(u ? `Blocked @${u}` : "Blocked");
    }
  } else if (btn.classList.contains("soundBtn")) {
    const v = card?.querySelector("video:not(.bg)");
    if (!v) return;
    const nowMuted = !v.muted;
    v.muted = !v.muted;
    try { if (v.paused) v.play(); } catch {}
    btn.textContent = nowMuted ? "🔇" : "🔈";
    try { sessionStorage.setItem("palhub-reels-sound", v.muted ? "off" : "on"); } catch {}
    if (!v.muted) {
      $$(".reel video:not(.bg)").forEach((other) => { if (other !== v) other.muted = true; });
    }
  } else if (btn.classList.contains("caption")) {
    const full = btn.dataset.full || btn.textContent || "";
    showCaptionSheet(full);
  } else if (btn.classList.contains("cancelEdit")) {
    const editor = btn.closest(".edit-inline");
    const contentEl = card?.querySelector(".content");
    if (editor) {
      addAnimOnce(editor, "hide", 160);
      editor.addEventListener("animationend", () => {
        editor.remove();
        if (contentEl) contentEl.classList.remove("hidden");
      }, { once: true });
    }
  } else if (btn.classList.contains("commentDelete")) {
    const item = btn.closest(".comment");
    const cid = item?.dataset.id;
    if (!cid) return;
    const res = await api(isGroup ? `/api/group_comment/${cid}/delete` : `/api/comment/${cid}/delete`, "POST");
    if (res.ok) {
      item.remove();
      const cc = card.querySelector(".commentCount");
      if (cc) cc.textContent = String(Math.max(0, parseInt(cc.textContent || "0", 10) - 1));
      toast("Comment removed");
    }
  } else if (btn.classList.contains("commentEdit")) {
    const item = btn.closest(".comment");
    const cid = item?.dataset.id;
    const cur = item.querySelector(".text")?.textContent || "";
    const next = prompt("Edit comment", cur);
    if (next != null) {
      const res = await api(`/api/comment/${cid}/edit`, "POST", { content: next });
      if (res.ok) {
        const t = item.querySelector(".text");
        if (t) t.textContent = next;
        toast("Comment updated");
      }
    }
  } else if (btn.classList.contains("commentReply")) {
    const item = btn.closest(".comment");
    const rf = item.querySelector(".replyForm");
    if (rf) {
      if (rf.classList.contains("hidden")) {
        rf.classList.remove("hidden");
        rf.classList.add("slide-right");
        setTimeout(()=>rf.classList.remove("slide-right"), 200);
      } else {
        rf.classList.add("hidden");
      }
    }
  } else if (btn.classList.contains("replyPin")) {
    const reply = btn.closest(".reply");
    const item = btn.closest(".comment");
    const rid = reply?.dataset.id;
    if (!rid || !item) return;
    const res = await api(`/api/comment_reply/${rid}/pin`, "POST");
    if (res && !res.error) {
      const pinnedId = res.pinned_id || 0;
      const container = item.querySelector(".replies");
      container.querySelectorAll(".reply.pinned").forEach((el) => el.classList.remove("pinned"));
      container.querySelectorAll(".replyPin").forEach((b) => {
        const id0 = b.closest(".reply")?.dataset.id;
        if (String(pinnedId) === String(id0)) {
          b.textContent = "📌 Unpin Reply";
        } else {
          b.textContent = "📌 Pin Reply";
        }
      });
      if (pinnedId) {
        const target = container.querySelector(`.reply[data-id="${pinnedId}"]`);
        if (target) {
          target.classList.add("pinned");
          const first = container.firstElementChild;
          if (first && first !== target) {
            container.insertBefore(target, first);
          }
        }
      }
      toast(pinnedId ? "Pinned reply" : "Unpinned reply");
    }
  } else if (btn.classList.contains("commentPin")) {
    const item = btn.closest(".comment");
    const cid = item?.dataset.id;
    if (!cid) return;
    const res = await api(isGroup ? `/api/group_comment/${cid}/pin` : `/api/comment/${cid}/pin`, "POST");
    if (res && !res.error) {
      const pinnedId = res.pinned_id || 0;
      const container = card.querySelector(".comments");
      container.querySelectorAll(".comment.pinned").forEach((el) => el.classList.remove("pinned"));
      container.querySelectorAll(".commentPin").forEach((b) => {
        const id0 = b.closest(".comment")?.dataset.id;
        if (String(pinnedId) === String(id0)) {
          b.textContent = "📌 Unpin";
        } else {
          b.textContent = "📌 Pin";
        }
      });
      // update inline pinned badge beside name
      container.querySelectorAll(".comment").forEach((el) => {
        const badge = el.querySelector(".pinned-badge");
        if (String(pinnedId) === String(el.dataset.id)) {
          if (!badge) {
            const nameEl = el.querySelector(".comment-user");
            if (nameEl) {
              const b = document.createElement("span");
              b.className = "pinned-badge";
              b.textContent = "📌 Pinned";
              nameEl.insertAdjacentElement("afterend", b);
            }
          }
        } else if (badge) {
          badge.remove();
        }
      });
      if (pinnedId) {
        const target = container.querySelector(`.comment[data-id="${pinnedId}"]`);
        if (target) {
          target.classList.add("pinned");
          const first = container.firstElementChild;
          if (first && first !== target) {
            container.insertBefore(target, first);
          }
        }
      }
      toast(pinnedId ? "Pinned comment" : "Unpinned");
    }
  } else if (btn.classList.contains("comment-like")) {
    const item = btn.closest(".comment");
    const cid = item?.dataset.id;
    if (!cid) return;
    const res = await api(`/api/comment/${cid}/like`, "POST");
    if (res && !res.error) {
      const countEl = item.querySelector(".cLikeCount");
      if (countEl) countEl.textContent = res.count;
      btn.classList.toggle("liked", !!res.liked);
      try { btn.dataset.liked = res.liked ? "1" : "0"; } catch {}
    }
  } else if (btn.classList.contains("comment-vote")) {
    const item = btn.closest(".comment");
    const cid = item?.dataset.id;
    if (!cid) return;
    const res = await api(`/api/comment/${cid}/vote`, "POST");
    if (res && !res.error) {
      const countEl = item.querySelector(".cVoteCount");
      if (countEl) countEl.textContent = res.count;
      btn.classList.toggle("voted", !!res.voted);
      const parent = item.parentElement;
      if (parent) {
        const pinned = parent.querySelector(".comment.pinned");
        if (pinned && pinned !== item) {
          parent.insertBefore(item, pinned.nextElementSibling);
        } else if (item !== parent.firstElementChild) {
          parent.insertBefore(item, parent.firstElementChild);
        }
      }
      toast(res.voted ? "Boosted to top" : "Vote removed");
    }
  } else if (btn.classList.contains("rc-reply")) {
    const item = btn.closest(".rc-item");
    const formEl = item?.querySelector(".rc-replyForm");
    if (formEl) {
      document.querySelectorAll("#reelCommentsList .rc-replyForm").forEach((f)=>{ if (f !== formEl) f.style.display = "none"; });
      formEl.style.display = formEl.style.display === "none" || !formEl.style.display ? "flex" : "none";
      const inp = formEl.querySelector('input[name="content"]');
      if (inp) inp.focus();
    }
  } else if (btn.classList.contains("rc-edit")) {
    const item = btn.closest(".rc-item");
    const cid = item?.dataset.id;
    if (!cid) return;
    const cur = item.querySelector(".rc-text")?.textContent || "";
    const next = prompt("Edit comment", cur);
    if (next != null) {
      const res = await api(`/api/comment/${cid}/edit`, "POST", { content: next });
      if (res.ok) {
        const t = item.querySelector(".rc-text");
        if (t) t.textContent = next;
        const orig = document.querySelector(`.comment[data-id="${cid}"] .text`);
        if (orig) orig.textContent = next;
        toast("Comment updated");
      }
    }
  } else if (btn.classList.contains("rc-cancel")) {
    const formEl = btn.closest(".rc-replyForm");
    if (formEl) formEl.style.display = "none";
  } else if (btn.classList.contains("rc-delete")) {
    const item = btn.closest(".rc-item");
    const cid = item?.dataset.id;
    if (!cid) return;
    const res = await api(`/api/comment/${cid}/delete`, "POST");
    if (res.ok) {
      item.remove();
      const orig = document.querySelector(`.comment[data-id="${cid}"]`);
      if (orig) {
        const card = orig.closest(".reel, article");
        orig.remove();
        const cc = card?.querySelector(".commentCount");
        if (cc) cc.textContent = String(Math.max(0, parseInt(cc.textContent || "0", 10) - 1));
        const title = document.querySelector("#reelCommentsSheet .title");
        if (title && cc) title.textContent = `Comments (${cc.textContent})`;
      }
      toast("Comment removed");
    }
  } else if (btn.classList.contains("replyDelete")) {
    const item = btn.closest(".reply");
    const rid = item?.dataset.id;
    if (!rid) return;
    const res = await api(`/api/comment_reply/${rid}/delete`, "POST");
    if (res.ok) {
      item.remove();
      toast("Reply removed");
    }
  }
});
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (form.classList.contains("editForm")) {
    e.preventDefault();
    const card = form.closest("article");
    const id = card?.dataset.id;
    if (!id) return;
    const content = form.querySelector("[name=content]")?.value || "";
    const words = (content.trim().match(/\S+/g) || []).length;
    if (words === 0) { toast("Write something"); return; }
    if (words > 100) { toast("Max 100 words"); return; }
    const isGroup = !!card && card.dataset.group === "1";
    const res = await api(isGroup ? `/group_post/${id}/edit` : `/post/${id}/edit`, "POST", { content });
    if (res && res.ok) {
      const contentEl = card.querySelector(".content");
      if (contentEl) contentEl.innerHTML = linkify(content);
      const editor = form.closest(".edit-inline");
      if (editor) {
        addAnimOnce(editor, "hide", 160);
        editor.addEventListener("animationend", () => {
          editor.remove();
          if (contentEl) contentEl.classList.remove("hidden");
        }, { once: true });
      }
      toast("Updated");
    } else {
      toast("Update failed");
    }
    return;
  }
  const action = form.getAttribute("action") || "";
  if (form.classList.contains("group-post-form")) {
    const c = form.querySelector("[name=content]")?.value || "";
    const words0 = (c.trim().match(/\S+/g) || []).length;
    const hasImg0 = (form.querySelector("#groupPostImage")?.files?.length || 0) > 0;
    const hasVid0 = (form.querySelector("#groupPostVideo")?.files?.length || 0) > 0;
    if (words0 === 0 && !hasImg0 && !hasVid0) { e.preventDefault(); toast("Write something or add a photo/video"); return; }
  }
  if (action.includes("/post/create")) {
    const c2 = form.querySelector("[name=content]")?.value || "";
    const words2 = (c2.trim().match(/\S+/g) || []).length;
    const hasImg2 = (form.querySelector("#postImageFile")?.files?.length || 0) > 0;
    const hasVid2 = (form.querySelector("#postVideoFile")?.files?.length || 0) > 0;
    if (words2 === 0 && !hasImg2 && !hasVid2) { e.preventDefault(); toast("Write something or add a photo/video"); return; }
  }
  if (form.id === "composerForm") {
    e.preventDefault();
    const content = form.querySelector("[name=content]")?.value || "";
    const words = (content.trim().match(/\S+/g) || []).length;
    const hasImg = (form.querySelector("#imageInput")?.files?.length || 0) > 0;
    const hasVid = (form.querySelector("#videoInput")?.files?.length || 0) > 0;
    if (words === 0 && !hasImg && !hasVid) { toast("Write something or add a photo/video"); return; }
    if (words > 100) { toast("Max 100 words"); return; }
    const fd = new FormData(form);
    const bar = $("#uploadBar");
    const fill = $("#uploadFill");
    const pct = $("#uploadPct");
    if (bar) { bar.classList.remove("hidden"); fill.style.width = "0%"; if (pct) pct.textContent = "0%"; }
    const res = await uploadWithProgress("/api/post/create", fd, (p) => {
      if (!bar) return;
      fill.style.width = p + "%";
      if (pct) pct.textContent = p + "%";
    });
    if (res.ok) {
      const p = res.post;
      const el = document.createElement("article");
      el.className = "card glass";
      el.dataset.id = p.id;
      el.dataset.owner = "1";
      el.innerHTML = cardHTML(Object.assign({}, p, { owner: true }));
      $("#feedList").prepend(el);
      try { attachSeenObserver(el); } catch {}
      const empty = document.querySelector(".empty-feed");
      if (empty) empty.remove();
      form.reset();
      if (bar) { setTimeout(()=>{ bar.classList.add("hidden"); }, 300); }
      toast("Posted");
    } else {
      toast("Post failed");
      if (bar) bar.classList.add("hidden");
    }
  } else if (form.classList.contains("commentForm")) {
    e.preventDefault();
    let card = form.closest("article, .reel");
    if (!card && form.id === "reelCommentForm") {
      const sheet = $("#reelCommentsSheet");
      const rid = sheet?.dataset.reelId;
      card = rid ? document.querySelector(`.reel[data-id="${rid}"]`) : null;
    }
    if (!card) return;
    const id = card.dataset.id;
    const content = form.querySelector("[name=content]").value;
    const isGroup = !!card && card.dataset.group === "1";
    const res = await api(isGroup ? `/api/group_post/${id}/comment` : `/api/post/${id}/comment`, "POST", { content });
    if (res.ok) {
      const div = document.createElement("div");
      div.className = "comment";
      div.dataset.id = res.id;
      if (isGroup) {
        div.innerHTML = `${(card && card.dataset.owner === "1") ? `<button class="commentPin pin-btn" type="button">📌 Pin</button>` : ""}<a class="comment-user" href="/u/${res.user}">@${res.user}</a> <span class="text">${linkifyMentionsHTML(res.content)}</span>`;
      } else {
        div.innerHTML = `${(card && card.dataset.owner === "1") ? `<button class="commentPin pin-btn" type="button">📌 Pin</button>` : ""}<a class="comment-user" href="/u/${res.user}">@${res.user}</a> <span class="text">${linkifyMentionsHTML(res.content)}</span>
          <div class="comment-actions">
            <button class="comment-like icon-btn">♥ <span class="count cLikeCount">0</span></button>
            <button class="comment-vote icon-btn">⬆ <span class="count cVoteCount">0</span></button>
            <button class="commentEdit secondary">Edit</button>
            <button class="commentDelete danger">Delete</button>
            <button class="commentReply icon-btn">↩ Reply</button>
          </div>
          <form class="replyForm hidden" autocomplete="off"><input name="content" placeholder="Reply" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Send</button></form>
          <div class="replies"></div>`;
      }
      const root = card.querySelector(".comments");
      if (root) root.prepend(div);
      const sheetList = $("#reelCommentsList");
      const sheet = $("#reelCommentsSheet");
      if (sheet && sheet.classList.contains("active") && sheetList) {
        const copy = div.cloneNode(true);
        sheetList.prepend(copy);
      }
      const cc = card.querySelector(".commentCount");
      if (cc) cc.textContent = String(parseInt(cc.textContent || "0", 10) + 1);
      form.reset();
      toast("Commented");
    }
  } else if (form.classList.contains("rc-replyForm")) {
    e.preventDefault();
    const item = form.closest(".rc-item");
    const cid = item?.dataset.id;
    const content = form.querySelector("[name=content]")?.value || "";
    if (!cid || !content.trim()) return;
    const res = await api(`/api/comment/${cid}/reply`, "POST", { content });
    if (res.ok) {
      const r = document.createElement("div");
      r.className = "rc-reply";
      r.innerHTML = `<b>@${res.user}</b> ${escapeHTML(res.content || "")}`;
      const box = item.querySelector(".rc-replies");
      if (box) box.appendChild(r);
      form.reset();
      form.style.display = "none";
      const orig = document.querySelector(`.comment[data-id="${cid}"] .replies`);
      if (orig) {
        const r2 = document.createElement("div");
        r2.className = "reply";
        r2.innerHTML = `<b>@${res.user}</b> ${escapeHTML(res.content || "")}`;
        orig.appendChild(r2);
      }
      toast("Replied");
    }
  } else if (form.classList.contains("group-post-form")) {
    const content = form.querySelector("[name=content]")?.value || "";
    const words = (content.trim().match(/\\S+/g) || []).length;
    if (words > 100) { e.preventDefault(); toast("Max 100 words"); return; }
  } else if ((form.getAttribute("action") || "").includes("/post/create")) {
    const content = form.querySelector("[name=content]")?.value || "";
    const words = (content.trim().match(/\\S+/g) || []).length;
    if (words > 100) { e.preventDefault(); toast("Max 100 words"); return; }
  }
});
function escapeHTML(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
function fmtDur(s) {
  const n = Math.max(0, Number(s) || 0);
  const mm = String(Math.floor(n/60));
  const ss = String(Math.floor(n%60)).padStart(2, "0");
  return `${mm}:${ss}`;
}
function linkifyMentionsHTML(s) {
  const safe = escapeHTML(s);
  return safe.replace(/@([A-Za-z0-9_.-]{1,16})/g, (_, u) => `<a class="mention" href="/u/${u}">@${u}</a>`);
}
document.addEventListener("DOMContentLoaded", () => {
  // Auth password toggle
  document.querySelectorAll(".toggle-pass").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-for");
      const inp = id ? document.getElementById(id) : btn.closest(".field")?.querySelector("input[type=password], input");
      if (!inp) return;
      const was = inp.getAttribute("type") === "password";
      inp.setAttribute("type", was ? "text" : "password");
      addAnimOnce(btn, "anim-pop", 280);
    });
  });
  $$(".comments .text").forEach((el) => {
    el.innerHTML = linkifyMentionsHTML(el.textContent || "");
  });
  const gl = document.getElementById("groupLogo");
  if (gl) {
    const row = gl.closest(".row");
    let pv = document.getElementById("groupLogoPreview");
    if (!pv && row && row.parentNode) {
      pv = document.createElement("div");
      pv.className = "preview-row";
      pv.id = "groupLogoPreview";
      row.parentNode.insertBefore(pv, row.nextSibling);
    }
    gl.addEventListener("change", () => {
      if (!pv) return;
      pv.innerHTML = "";
      const f = gl.files && gl.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const wrap = document.createElement("div");
      wrap.className = "thumb-wrap";
      const img = document.createElement("img");
      img.src = url;
      img.className = "thumb";
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "thumb-remove";
      rm.setAttribute("aria-label", "Remove");
      rm.textContent = "✕";
      rm.addEventListener("click", (e) => {
        e.preventDefault();
        try { URL.revokeObjectURL(url); } catch {}
        gl.value = "";
        pv.innerHTML = "";
        const headerImg = document.querySelector(".group-detail .group-header img.avatar");
        if (headerImg) {
          if (!headerImg.dataset.origSrc) headerImg.dataset.origSrc = headerImg.src;
          headerImg.src = headerImg.dataset.origSrc;
        }
      });
      wrap.appendChild(img);
      wrap.appendChild(rm);
      pv.appendChild(wrap);
      const headerImg = document.querySelector(".group-detail .group-header img.avatar");
      if (headerImg) {
        if (!headerImg.dataset.origSrc) headerImg.dataset.origSrc = headerImg.src;
        headerImg.src = url;
      }
    });
  }
  const cl = document.getElementById("createLogo");
  if (cl) {
    const row = cl.closest(".row");
    let pv = document.getElementById("createLogoPreview");
    if (!pv && row && row.parentNode) {
      pv = document.createElement("div");
      pv.className = "preview-row";
      pv.id = "createLogoPreview";
      row.parentNode.insertBefore(pv, row.nextSibling);
    }
    cl.addEventListener("change", () => {
      if (!pv) return;
      pv.innerHTML = "";
      const f = cl.files && cl.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const wrap = document.createElement("div");
      wrap.className = "thumb-wrap";
      const img = document.createElement("img");
      img.src = url;
      img.className = "thumb";
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "thumb-remove";
      rm.setAttribute("aria-label", "Remove");
      rm.textContent = "✕";
      rm.addEventListener("click", (e) => {
        e.preventDefault();
        try { URL.revokeObjectURL(url); } catch {}
        cl.value = "";
        pv.innerHTML = "";
      });
      wrap.appendChild(img);
      wrap.appendChild(rm);
      pv.appendChild(wrap);
    });
  }
  document.querySelectorAll(".profile .edit-form input[type=file]").forEach((inp) => {
    inp.addEventListener("change", () => {
      if (inp.id === "avatarInput") {
        const f = inp.files && inp.files[0];
        const url = f ? URL.createObjectURL(f) : "";
        const avatarImg = document.querySelector(".profile .avatar img");
        if (avatarImg && url) avatarImg.src = url;
      } else if (inp.id === "coverInput") {
        const f = inp.files && inp.files[0];
        const url = f ? URL.createObjectURL(f) : "";
        const cover = document.querySelector(".profile .cover");
        if (cover && url) cover.style.backgroundImage = `url('${url}')`;
      }
    });
  });
  document.querySelectorAll(".profile .edit-form .choose").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-for");
      const inp = id ? document.getElementById(id) : btn.closest(".field")?.querySelector("input[type=file]");
      if (inp) inp.click();
    });
  });
});
// Group post image/video preview
document.addEventListener("DOMContentLoaded", () => {
  const gi = $("#groupPostImage");
  const gv = $("#groupPostVideo");
  const prev = $("#groupPostPreview");
  const updateGroupPreview = () => {
    if (!prev) return;
    prev.innerHTML = "";
    const fi = gi?.files && Array.from(gi.files) || [];
    fi.forEach((f, idx) => {
      const url = URL.createObjectURL(f);
      const wrap = document.createElement("div");
      wrap.className = "thumb-wrap";
      const img = document.createElement("img");
      img.src = url;
      img.className = "thumb";
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "thumb-remove";
      rm.setAttribute("aria-label", "Remove");
      rm.textContent = "✕";
      rm.addEventListener("click", (e) => {
        e.preventDefault();
        try { URL.revokeObjectURL(url); } catch {}
        const dt = new DataTransfer();
        fi.forEach((g, j) => { if (j !== idx) dt.items.add(g); });
        if (gi) {
          gi.files = dt.files;
          gi.dispatchEvent(new Event("change"));
        }
      });
      wrap.appendChild(img);
      wrap.appendChild(rm);
      prev.appendChild(wrap);
    });
    const fv = gv?.files && gv.files[0];
    if (fv) {
      const url = URL.createObjectURL(fv);
      const wrap = document.createElement("div");
      wrap.className = "thumb-wrap";
      const v = document.createElement("video");
      v.src = url;
      v.className = "thumb";
      v.muted = true;
      v.loop = true;
      try { v.load(); } catch(e){}
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "thumb-remove";
      rm.setAttribute("aria-label", "Remove");
      rm.textContent = "✕";
      rm.addEventListener("click", (e) => {
        e.preventDefault();
        try { URL.revokeObjectURL(url); } catch {}
        if (gv) {
          gv.value = "";
          gv.dispatchEvent(new Event("change"));
        }
      });
      wrap.appendChild(v);
      wrap.appendChild(rm);
      prev.appendChild(wrap);
    }
  };
  if (gi) gi.addEventListener("change", updateGroupPreview);
  if (gv) gv.addEventListener("change", updateGroupPreview);
});
// @mention suggestions
document.addEventListener("input", async (e) => {
  const input = e.target;
  if (!(input.tagName === "INPUT" && input.closest(".commentForm"))) return;
  const val = input.value;
  const atIndex = val.lastIndexOf("@");
  if (atIndex === -1) { hideSuggest(input); return; }
  const after = val.slice(atIndex + 1);
  if (!after || /\s/.test(after)) { hideSuggest(input); return; }
  const res = await api(`/api/users/suggest?q=${encodeURIComponent(after)}`);
  const users = (res && Array.isArray(res.users)) ? res.users : [];
  showSuggest(input, users.map((u)=>({ label: u })));
});
function hideSuggest(input) {
  const form = input.closest(".commentForm");
  if (!form) return;
  const box = form.querySelector(".mention-suggest");
  if (box) box.style.display = "none";
}
function showSuggest(input, items) {
  const form = input.closest(".commentForm");
  if (!form) return;
  let box = form.querySelector(".mention-suggest");
  if (!box) {
    box = document.createElement("div");
    box.className = "mention-suggest";
    form.appendChild(box);
  }
  box.innerHTML = items.map((it)=>`<div class="item" data-u="${it.label}">@${it.label}</div>`).join("");
  box.style.left = (input.offsetLeft) + "px";
  box.style.top = (input.offsetTop + input.offsetHeight + 4) + "px";
  box.style.display = items.length ? "block" : "none";
}
document.addEventListener("click", (e) => {
  const item = e.target.closest(".mention-suggest .item");
  if (!item) return;
  const form = item.closest(".commentForm");
  const input = form?.querySelector("input[name=content]");
  if (!input) return;
  const val = input.value;
  const atIndex = val.lastIndexOf("@");
  if (atIndex === -1) return;
  const before = val.slice(0, atIndex + 1);
  const after = val.slice(atIndex + 1);
  const end = after.search(/\s|$/);
  const newVal = before + item.dataset.u + after.slice(end);
  input.value = newVal;
  hideSuggest(input);
  input.focus();
});
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (!form.classList.contains("replyForm")) return;
  e.preventDefault();
  const comment = form.closest(".comment");
  const cid = comment?.dataset.id;
  const content = form.querySelector("[name=content]").value;
  const res = await api(`/api/comment/${cid}/reply`, "POST", { content });
  if (res.ok) {
    const r = document.createElement("div");
    r.className = "reply";
    r.innerHTML = `<b>@${res.user}</b> ${res.content}`;
    const box = comment.querySelector(".replies");
    if (box) box.appendChild(r);
    const commentsRoot = comment.closest(".comments");
    if (commentsRoot && commentsRoot.classList.contains("hidden")) {
      commentsRoot.classList.remove("hidden");
      void commentsRoot.offsetWidth;
      commentsRoot.classList.add("open");
    }
    form.reset();
    form.classList.add("hidden");
    toast("Replied");
  }
});

const followBtn = $("#followBtn");
const unfollowBtn = $("#unfollowBtn");
if (followBtn) followBtn.addEventListener("click", async () => {
  const u = followBtn.dataset.username;
  const res = await api(`/follow/${u}`, "POST");
  if (res.ok) location.reload();
});
if (unfollowBtn) unfollowBtn.addEventListener("click", async () => {
  const u = unfollowBtn.dataset.username;
  const res = await api(`/unfollow/${u}`, "POST");
  if (res.ok) location.reload();
});

async function refreshNotif() {
  try {
    const el = $("#notifDot");
    if (!el) return;
    const res = await api("/api/notifications/unread_count");
    const count = res.count || 0;
    el.style.display = count > 0 ? "block" : "none";
  } catch {}
}
function uploadWithProgress(url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.onload = () => {
      try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(e); }
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const p = Math.round((e.loaded / e.total) * 100);
      if (typeof onProgress === "function") onProgress(p);
    };
    xhr.send(formData);
  });
}
setInterval(refreshNotif, 3000);
refreshNotif();
async function refreshMsgNotif() {
  try {
    const el = $("#msgDot");
    if (!el) return;
    const res = await api("/api/messages/unread_senders_count");
    const count = res.count || 0;
    el.style.display = count > 0 ? "block" : "none";
  } catch {}
}
setInterval(refreshMsgNotif, 3000);
refreshMsgNotif();

async function refreshChatPeers() {
  try {
    const list = await api("/api/messages/unread_senders");
    const senders = Array.isArray(list.senders) ? list.senders.map((s)=> (s||"").toLowerCase()) : [];
    const all = $("#peersAll");
    if (all) {
      const peers = Array.from(all.querySelectorAll(".peer"));
      const map = new Map(peers.map((el)=> [el.dataset.username.toLowerCase(), el]));
      peers.forEach((el) => {
        const dot = el.querySelector(".meta .dot");
        if (dot) dot.style.display = senders.includes(el.dataset.username.toLowerCase()) ? "inline-block" : "none";
      });
      if (senders.length > 0) {
        const order = [];
        senders.forEach((u) => { const el = map.get(u); if (el) order.push(el); });
        peers.filter((el)=> !senders.includes(el.dataset.username.toLowerCase())).forEach((el)=> order.push(el));
        order.forEach((el)=> all.appendChild(el));
      }
    }
    const friends = $("#peersFriends");
    if (friends) {
      const peers = Array.from(friends.querySelectorAll(".peer"));
      peers.forEach((el) => {
        const dot = el.querySelector(".meta .dot");
        if (dot) dot.style.display = senders.includes(el.dataset.username.toLowerCase()) ? "inline-block" : "none";
      });
      if (senders.length > 0) {
        const order = [];
        const map = new Map(peers.map((el)=> [el.dataset.username.toLowerCase(), el]));
        senders.forEach((u) => { const el = map.get(u); if (el) order.push(el); });
        peers.filter((el)=> !senders.includes(el.dataset.username.toLowerCase())).forEach((el)=> order.push(el));
        order.forEach((el)=> friends.appendChild(el));
      }
    }
  } catch {}
}
setInterval(refreshChatPeers, 3000);

let feedOffset = document.querySelectorAll("#feedList article").length;
let feedLoading = false;
let feedExhausted = false;
let feedObserver = null;
const seenIds = new Set(Array.from(document.querySelectorAll("#feedList article")).map(a => parseInt(a.dataset.id, 10)));
const seenMarked = new Set();
function attachSeenObserver(el) {
  const pid = parseInt(el.dataset.id || "0", 10);
  if (!pid || seenMarked.has(pid)) return;
  try {
    const ioSeen = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.55) {
          seenMarked.add(pid);
          api(`/api/post/${pid}/seen`, "POST");
          obs.disconnect();
        }
      });
    }, { threshold: [0.0, 0.55, 1.0] });
    ioSeen.observe(el);
  } catch {}
}
document.querySelectorAll("#feedList article").forEach(attachSeenObserver);
async function fetchMore() {
  if (feedLoading || feedExhausted) return;
  feedLoading = true;
  $("#skeleton").style.display = "block";
  const res = await api(`/api/feed?offset=${feedOffset}`);
  $("#skeleton").style.display = "none";
  const items = res.items || [];
  let added = 0;
  items.forEach((p) => {
    if (seenIds.has(p.id)) return;
    seenIds.add(p.id);
    const el = document.createElement("article");
    el.className = "card glass";
    el.dataset.id = p.id;
    el.dataset.owner = p.owner ? "1" : "0";
    el.id = `post-${p.id}`;
    el.innerHTML = cardHTML({
      id: p.id,
      user: p.user,
      time: p.created_at,
      content: p.content,
      image: p.image,
      images: p.images,
      video: p.video,
      likes: p.likes,
      liked: !!p.liked,
      comment_count: p.comment_count,
      owner: !!p.owner,
      avatar: p.avatar
    });
    $("#feedList").appendChild(el);
    const ef = document.querySelector("#feedList .empty-feed");
    if (ef) ef.remove();
    try {
      attachSeenObserver(el);
    } catch {}
    added++;
  });
  if (items.length === 0 || added === 0) {
    feedLoading = false;
    feedExhausted = true;
    const sentinelEl = $("#feedEndSentinel");
    if (sentinelEl) sentinelEl.style.display = "none";
    if (feedObserver) feedObserver.disconnect();
    return;
  }
  feedOffset += (res.items || []).length;
  feedLoading = false;
}
const sentinel = $("#feedEndSentinel");
if (sentinel) {
  feedObserver = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting) && !feedLoading && !feedExhausted) fetchMore();
  });
  feedObserver.observe(sentinel);
  window.addEventListener("load", () => {
    if (feedOffset === 0) fetchMore();
  });
}

const markAll = $("#markAll");
if (markAll) {
  markAll.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await api(markAll.action, "POST");
    if (res.ok) {
      toast("Marked read");
      $$(".notif-list li").forEach((li) => li.classList.remove("unread"));
    }
  });
}
const notifPage = document.querySelector(".notifications");
if (notifPage) {
  api("/api/notifications/mark_all_read", "POST").then((res) => {
    if (res && res.ok) {
      $$(".notif-list li").forEach((li) => li.classList.remove("unread"));
      $$(".inline-dot").forEach((d) => d.style.display = "none");
      const nd = $("#notifDot"); if (nd) nd.style.display = "none";
    }
  }).catch(()=>{});
}
// Notifications tabs
const nTabAll = $("#notifTabAll");
const nTabMentions = $("#notifTabMentions");
const nTabRequests = $("#notifTabRequests");
const nPanelAll = $("#notifAll");
const nPanelMentions = $("#notifMentions");
const nPanelRequests = $("#notifRequests");
function setNotifActive(btn) {
  [nTabAll, nTabMentions, nTabRequests].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showNotifPanel(panel) {
  [nPanelAll, nPanelMentions, nPanelRequests].forEach((p)=>{ if (p) p.classList.add("hidden"); });
  if (panel) panel.classList.remove("hidden");
}
if (nTabAll && nPanelAll) nTabAll.addEventListener("click", ()=>{ setNotifActive(nTabAll); showNotifPanel(nPanelAll); });
if (nTabMentions && nPanelMentions) nTabMentions.addEventListener("click", ()=>{ setNotifActive(nTabMentions); showNotifPanel(nPanelMentions); });
if (nTabRequests && nPanelRequests) nTabRequests.addEventListener("click", ()=>{ setNotifActive(nTabRequests); showNotifPanel(nPanelRequests); });
// Approve/Reject request inline
$$(".requestForm").forEach((f) => {
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await api(f.action, "POST");
    if (res.ok) {
      const li = f.closest("li");
      if (li) li.remove();
      toast("Updated");
    }
  });
});

const peerButtons = $$(".peer");
const messageForm = $("#messageForm");
const messagesBox = $("#messages");
let userAtBottom = true;
const typing = $("#typing");
let chatWith = null;
let typingTimeout = null;
// Desktop keyboard scrolling for chat thread
if (window.matchMedia("(min-width: 1024px)").matches) {
  document.addEventListener("keydown", (e) => {
    // skip when typing in fields
    const ae = document.activeElement;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
    if (!messagesBox || messagesBox.classList.contains("hidden")) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const step = e.shiftKey ? 160 : 80;
      messagesBox.scrollTop += (e.key === "ArrowDown" ? step : -step);
      e.preventDefault();
    }
  }, { passive: false });
}
// Desktop scroll lock: disable wheel/gesture scrolling and hide page scrollbar
function setDesktopScrollLock(on) {
  if (!window.matchMedia("(min-width: 1024px)").matches) return;
  const handler = (e) => {
    const ae = document.activeElement;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
    if (!messagesBox || messagesBox.classList.contains("hidden")) return;
    e.preventDefault();
  };
  if (on) {
    document.body.classList.add("desktop-chat");
    document.documentElement.classList.add("desktop-chat");
    document.addEventListener("wheel", handler, { passive: false });
    setDesktopScrollLock._h = handler;
  } else {
    document.body.classList.remove("desktop-chat");
    document.documentElement.classList.remove("desktop-chat");
    if (setDesktopScrollLock._h) {
      document.removeEventListener("wheel", setDesktopScrollLock._h);
      setDesktopScrollLock._h = null;
    }
  }
}
peerButtons.forEach((b) =>
  b.addEventListener("click", async (e) => {
    try {
      const rect = b.getBoundingClientRect();
      const x = (e.clientX ?? rect.width / 2) - rect.left;
      const y = (e.clientY ?? rect.height / 2) - rect.top;
      const ripple = document.createElement("span");
      ripple.className = "ripple";
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      ripple.style.width = ripple.style.height = `${Math.max(rect.width, rect.height)}px`;
      b.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    } catch {}
    chatWith = b.dataset.username;
    toast(`Chat with @${chatWith}`);
    const chatRoot = document.querySelector(".chat");
    const thread = document.querySelector(".card.glass.thread");
    if (thread) thread.classList.remove("hidden");
    const head = $("#chatWithHeader");
    if (head) {
      const link = $("#threadUserLink");
      if (link) { link.textContent = `@${chatWith}`; link.href = `/u/${chatWith}`; }
      else head.textContent = `@${chatWith}`;
    }
    const av = $("#threadAvatar");
    if (av) {
      const a = b.dataset.avatar || "";
      if (a) {
        av.innerHTML = `<img class="avatar" src="/static/${a}" alt="${chatWith} avatar">`;
      } else {
        av.textContent = (chatWith[0] || "?").toUpperCase();
      }
    }
    const sub = $("#threadSubline");
    if (sub) sub.textContent = "Direct chat";
    const prof = $("#threadProfileLink");
    if (prof) { try { prof.remove(); } catch {} }
    const nameLink = $("#threadUserLink");
    if (nameLink) {
      try {
        nameLink.addEventListener("click", (e) => {
          e.preventDefault();
          const rect = nameLink.getBoundingClientRect();
          const x = rect.width / 2;
          const y = rect.height / 2;
          const ripple = document.createElement("span");
          ripple.className = "ripple";
          ripple.style.left = `${x}px`;
          ripple.style.top = `${y}px`;
          ripple.style.width = ripple.style.height = `${Math.max(rect.width, rect.height)}px`;
          nameLink.appendChild(ripple);
          ripple.addEventListener("animationend", () => {
            try { ripple.remove(); } catch {}
            try { window.location.href = `/u/${chatWith}`; } catch {}
          }, { once: true });
        }, { once: true });
      } catch {}
    }
    const day = $("#daySentinel"); if (day) day.classList.remove("hidden");
    if (messagesBox) messagesBox.classList.remove("hidden");
    if (messageForm) messageForm.classList.remove("hidden");
    if (typing) typing.classList.remove("hidden");
    if (chatRoot && window.matchMedia("(max-width: 920px)").matches) {
      chatRoot.classList.add("mobile-on-thread");
    }
    setDesktopScrollLock(true);
    renderedMsgIds = new Set();
  msgEls = new Map();
  dayLabels = new Set();
  messagesBox.innerHTML = "";
    fetchMessages();
    isCaller = false;
    try { /* RTC disabled */ } catch {}
    try { await api("/api/notifications/mark_messages_read", "POST", { with: chatWith }); refreshMsgNotif(); } catch {}
  })
);
async function openThreadDirect(u) {
  chatWith = (u || "").trim().toLowerCase();
  if (!chatWith) return;
  const chatRoot = document.querySelector(".chat");
  const thread = document.querySelector(".card.glass.thread");
  if (thread) thread.classList.remove("hidden");
  const head = $("#chatWithHeader");
  if (head) {
    const link = $("#threadUserLink");
    if (link) { link.textContent = `@${chatWith}`; link.href = `/u/${chatWith}`; }
    else head.textContent = `@${chatWith}`;
  }
  const av = $("#threadAvatar");
  if (av) {
    av.textContent = (chatWith[0] || "?").toUpperCase();
  }
  const sub = $("#threadSubline");
  if (sub) sub.textContent = "Direct chat";
  const prof = $("#threadProfileLink");
  if (prof) { try { prof.remove(); } catch {} }
  const day = $("#daySentinel"); if (day) day.classList.remove("hidden");
  if (messagesBox) messagesBox.classList.remove("hidden");
  if (messageForm) messageForm.classList.remove("hidden");
  if (typing) typing.classList.remove("hidden");
  if (chatRoot && window.matchMedia("(max-width: 920px)").matches) {
    chatRoot.classList.add("mobile-on-thread");
  }
  setDesktopScrollLock(true);
  renderedMsgIds = new Set();
  msgEls = new Map();
  dayLabels = new Set();
  messagesBox.innerHTML = "";
  fetchMessages();
  isCaller = false;
  try { await api("/api/notifications/mark_messages_read", "POST", { with: chatWith }); refreshMsgNotif(); } catch {}
}
let renderedMsgIds = new Set();
let msgEls = new Map();
let dayLabels = new Set();
let openMenuId = null;
let lastMessages = [];
const voiceCallBtn = $("#voiceCallBtn");
const voiceBtn = $("#voiceBtn");
const voiceTimer = $("#voiceTimer");
const callBar = $("#callBar");
const callStatus = $("#callStatus");
const callAccept = $("#callAccept");
const callDecline = $("#callDecline");
const callHang = $("#callHang");
const remoteAudio = $("#remoteAudio");
const localAudio = $("#localAudio");
const callOverlay = $("#callOverlay");
const overlayMute = $("#overlayMute");
const overlayCamera = $("#overlayCamera");
const overlayHang = $("#overlayHang");
const localVideoEl = $("#localVideo");
const remoteVideoEl = $("#remoteVideo");
const overlayUser = $("#overlayUser");
const overlayState = $("#overlayState");
const overlayAvatar = $("#overlayAvatar");
const globalCallSheet = $("#globalCallSheet");
const globalCallUser = $("#globalCallUser");
const globalCallAvatar = $("#globalCallAvatar");
const globalCallState = $("#globalCallState");
const globalCallAccept = $("#globalCallAccept");
const globalCallDecline = $("#globalCallDecline");
const gcsMute = $("#gcsMute");
const gcsCamera = $("#gcsCamera");
const gcsHang = $("#gcsHang");
let globalRemoteAudio = null;
let connectingWatch = null;
let inCall = false;
let hasAccepted = false;
let pc = null;
let localStream = null;
let localVideoTrack = null;
let callId = null;
let rtcPollTimer = null;
let isCaller = false;
let pollBusy = false;
let callTimeout = null;
let ringInterval = null;
let ringCtx = null;
let ringActive = false;
let voiceJoinRequested = false;
let rtcTarget = null;
let recorder = null;
let recordChunks = [];
let recordStream = null;
let recordTimer = null;
let recordStart = 0;
let recordMaxTimeout = null;
function startRingtone(mode) {
  try { stopRingtone(); } catch {}
}
function playHangTone() { }
function stopRingtone() {
  ringActive = false;
  if (ringInterval) { clearInterval(ringInterval); ringInterval = null; }
  try { ringCtx && ringCtx.close?.(); } catch {}
  ringCtx = null;
}
let ringAudioEl = null;
function playRingAudio(mode) {
  try {} catch {}
}
function stopRingAudio() {
  try { if (ringAudioEl) { try { ringAudioEl.pause(); } catch {} try { ringAudioEl.src = ""; } catch {} try { ringAudioEl.remove(); } catch {} } } catch {}
  ringAudioEl = null;
}
function playHangAudio() {
  try {} catch {}
}
function showCallBar(status, mode) {
  if (callBar) callBar.classList.remove("hidden");
  if (callStatus) callStatus.textContent = status || "";
  if (callAccept) callAccept.classList.toggle("hidden", mode !== "incoming");
  if (callDecline) callDecline.classList.toggle("hidden", mode !== "incoming");
  if (callHang) callHang.classList.toggle("hidden", mode === "incoming");
}
async function setupPeer() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch(e) {
    try { toast("Microphone blocked. Allow mic and try again."); } catch {}
    try { localStream = new MediaStream(); } catch { localStream = null; }
  }
  if (localAudio) localAudio.srcObject = localStream;
  try {
    const at = localStream.getAudioTracks()[0];
    if (overlayMute) overlayMute.textContent = at && at.enabled ? "🔇" : "🔊";
    if (gcsMute) gcsMute.textContent = at && at.enabled ? "🔇" : "🔊";
  } catch {}
  let iceServers = [];
  try {
    const ice = await api("/api/rtc/ice");
    iceServers = Array.isArray(ice.iceServers) ? ice.iceServers : [];
  } catch {}
  pc = new RTCPeerConnection({ iceServers });
  try { pc.addTransceiver("video", { direction: "sendrecv" }); } catch {}
  localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
  pc.onicecandidate = async (e) => {
    const target = rtcTarget || chatWith;
    if (e.candidate && callId && target) {
      const f = new FormData();
      f.append("call_id", callId);
      f.append("to", target);
      f.append("type", "candidate");
      f.append("payload", JSON.stringify(e.candidate.toJSON()));
      await api("/api/rtc/send", "POST", f, true);
    }
  };
  pc.ontrack = (ev) => {
    const stream = ev.streams[0];
    if (remoteVideoEl) { remoteVideoEl.srcObject = stream; remoteVideoEl.play?.().catch(()=>{}); }
    if (remoteAudio) { remoteAudio.srcObject = stream; try { remoteAudio.muted = false; } catch {} remoteAudio.play?.().catch(()=>{}); }
    if (!remoteVideoEl && !remoteAudio) {
      if (!globalRemoteAudio) { globalRemoteAudio = document.createElement("audio"); globalRemoteAudio.autoplay = true; document.body.appendChild(globalRemoteAudio); }
      globalRemoteAudio.srcObject = stream;
      globalRemoteAudio.play?.().catch(()=>{});
    }
    showCallBar("Connected", "active");
    const stateLabel = $("#globalCallState");
    if (stateLabel) stateLabel.textContent = "Connected";
    overlayState && (overlayState.textContent = "Connected");
  };
  pc.onnegotiationneeded = async () => {
    if (!inCall) return;
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      const f = new FormData();
      f.append("call_id", callId || "");
      f.append("to", (rtcTarget || chatWith) || "");
      f.append("type", "offer");
      f.append("payload", JSON.stringify({ sdp: offer.sdp, type: offer.type }));
      await api("/api/rtc/send", "POST", f, true);
    } catch {}
  };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === "connected") {
      try { stopRingtone(); } catch {}
      try { stopRingAudio(); } catch {}
      if (callTimeout) { clearTimeout(callTimeout); callTimeout = null; }
      if (connectingWatch) { clearTimeout(connectingWatch); connectingWatch = null; }
      inCall = true;
      hasAccepted = true;
      try { if (voiceCallBtn) voiceCallBtn.textContent = "Leave Voice"; } catch {}
      try { if (remoteAudio) remoteAudio.muted = false; } catch {}
      try { if (globalRemoteAudio) globalRemoteAudio.muted = false; } catch {}
      try { remoteAudio && remoteAudio.play?.(); } catch {}
      showCallBar("Connected", "active");
      const controls = document.querySelector("#globalCallSheet .gcs-controls");
      const actions = document.querySelector("#globalCallSheet .gcs-actions");
      if (callOverlay) {
        if (actions) actions.classList.add("hidden");
        if (controls) controls.classList.remove("hidden");
        if (globalCallSheet) globalCallSheet.classList.remove("active");
      } else {
        if (actions) actions.classList.add("hidden");
        if (controls) controls.classList.remove("hidden");
        if (globalCallSheet) globalCallSheet.classList.add("active");
      }
      const stateLabel = $("#globalCallState");
      if (stateLabel) stateLabel.textContent = "Connected";
      if (callHang) callHang.classList.remove("hidden");
      if (overlayUser) overlayUser.textContent = `@${rtcTarget || chatWith || ""}`;
      if (overlayAvatar) overlayAvatar.textContent = ((rtcTarget || chatWith || "?")[0] || "?").toUpperCase();
      if (callOverlay) {
        callOverlay.classList.remove("hidden");
        callOverlay.classList.add("active");
      }
    } else if (st === "failed" || st === "disconnected" || st === "closed") {
      endCall();
    }
  };
  pc.oniceconnectionstatechange = () => {
    const st = pc.iceConnectionState;
    if (st === "connected" || st === "completed") {
      try { stopRingAudio(); } catch {}
      showCallBar("Connected", "active");
      const stateLabel = $("#globalCallState");
      if (stateLabel) stateLabel.textContent = "Connected";
      overlayState && (overlayState.textContent = "Connected");
      try { if (voiceCallBtn) voiceCallBtn.textContent = "Leave Voice"; } catch {}
    }
    if (st === "failed" || st === "disconnected") {
      endCall();
    }
  };
}
async function startCall() { return; }
async function pollSignals() { return; }
async function endCall() {
  if (rtcPollTimer) { clearTimeout(rtcPollTimer); rtcPollTimer = null; }
  if (callTimeout) { clearTimeout(callTimeout); callTimeout = null; }
  try { stopRingtone(); } catch {}
  try { stopRingAudio(); } catch {}
  try { playHangAudio(); } catch {}
  if (connectingWatch) { clearTimeout(connectingWatch); connectingWatch = null; }
  if (pc) { try { pc.close(); } catch {} pc = null; }
  if (localStream) { localStream.getTracks().forEach((t)=>t.stop()); localStream = null; }
  if (localVideoTrack) { try { localVideoTrack.stop(); } catch {} localVideoTrack = null; }
  callId = null; isCaller = false; inCall = false; hasAccepted = false; rtcTarget = null;
  if (callBar) callBar.classList.add("hidden");
  if (globalCallSheet) globalCallSheet.classList.remove("active");
  try { document.body.classList.remove("call-mode"); } catch {}
  if (callOverlay) callOverlay.classList.remove("active");
  if (remoteVideoEl) remoteVideoEl.srcObject = null;
  if (localVideoEl) localVideoEl.srcObject = null;
  if (remoteAudio) { try { remoteAudio.pause(); } catch {} try { remoteAudio.srcObject = null; } catch {} }
  if (localAudio) { try { localAudio.pause(); } catch {} try { localAudio.srcObject = null; } catch {} }
  try { if (remoteAudio) remoteAudio.muted = true; } catch {}
  if (globalRemoteAudio) { try { globalRemoteAudio.pause(); } catch {} try { globalRemoteAudio.remove(); } catch {} globalRemoteAudio = null; }
  rtcPollTimer = null;
  voiceJoinRequested = false;
  try { if (voiceCallBtn) voiceCallBtn.textContent = "Join Voice"; } catch {}
}
function ensureSilentIfNoCall() {
  if (inCall || hasAccepted) return;
  try { stopRingtone(); } catch {}
  try { stopRingAudio(); } catch {}
  if (remoteAudio) { try { remoteAudio.pause(); } catch {} try { remoteAudio.srcObject = null; } catch {} try { remoteAudio.muted = true; } catch {} }
  if (localAudio) { try { localAudio.pause(); } catch {} try { localAudio.srcObject = null; } catch {} }
  if (globalRemoteAudio) { try { globalRemoteAudio.pause(); } catch {} try { globalRemoteAudio.remove(); } catch {} globalRemoteAudio = null; }
}
document.addEventListener("visibilitychange", () => { if (document.hidden) ensureSilentIfNoCall(); });
window.addEventListener("focus", ensureSilentIfNoCall);
if (voiceCallBtn) voiceCallBtn.addEventListener("click", async () => {
  if (inCall || voiceJoinRequested) {
    await endCall();
    voiceJoinRequested = false;
    try { voiceCallBtn.textContent = "Join Voice"; } catch {}
  } else {
    await startCall();
    try { voiceCallBtn.textContent = "Leave Voice"; } catch {}
  }
});
if (voiceCallBtn) { try { voiceCallBtn.textContent = "Join Voice"; } catch {} }
if (callHang) callHang.addEventListener("click", endCall);
if (overlayHang) overlayHang.addEventListener("click", endCall);
if (overlayMute) overlayMute.addEventListener("click", () => {
  if (!localStream) return;
  const at = localStream.getAudioTracks()[0];
  if (!at) return;
  at.enabled = !at.enabled;
  overlayMute.textContent = at.enabled ? "🔇" : "🔊";
});
async function toggleCamera() {
  if (!pc) return;
  let sender = pc.getSenders().find((s)=> s.track && s.track.kind === "video");
  if (!sender) {
    const tx = (pc.getTransceivers?.() || []).find((t)=> t.sender && t.sender.track && t.sender.track.kind === "video");
    if (tx && tx.sender) sender = tx.sender;
  }
  let didReplace = false;
  if (localVideoTrack) {
    try { await sender?.replaceTrack(null); } catch {}
    localVideoTrack.stop();
    localVideoTrack = null;
    if (localVideoEl) localVideoEl.srcObject = null;
    didReplace = !!sender;
  } else {
    let vs = null;
    try { vs = await navigator.mediaDevices.getUserMedia({ video: true }); } catch(e) { try { toast("Camera blocked. Allow camera and try again."); } catch{} return; }
    localVideoTrack = vs.getVideoTracks()[0];
    if (localVideoEl) localVideoEl.srcObject = vs;
    try { localVideoEl && localVideoEl.play?.(); } catch {}
    if (sender) {
      try { await sender.replaceTrack(localVideoTrack); } catch {}
      didReplace = true;
    } else {
      try { pc.addTransceiver(localVideoTrack, { direction: "sendonly" }); } catch { pc.addTrack(localVideoTrack, vs); }
    }
  }
  if (inCall && !didReplace) {
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      const f = new FormData();
      f.append("call_id", callId || "");
      f.append("to", (rtcTarget || chatWith) || "");
      f.append("type", "offer");
      f.append("payload", JSON.stringify({ sdp: offer.sdp, type: offer.type }));
      await api("/api/rtc/send", "POST", f, true);
    } catch {}
  }
  if (overlayCamera) overlayCamera.textContent = localVideoTrack ? "📷" : "📷";
  if (gcsCamera) gcsCamera.textContent = localVideoTrack ? "📷" : "📷";
  if (callOverlay && localVideoTrack) { callOverlay.classList.add("active"); }
  if (globalCallSheet && localVideoTrack && callOverlay) { globalCallSheet.classList.remove("active"); }
}
if (overlayCamera) overlayCamera.addEventListener("click", () => { toggleCamera(); });
if (gcsHang) gcsHang.addEventListener("click", endCall);
if (gcsMute) gcsMute.addEventListener("click", () => {
  if (!localStream) return;
  const at = localStream.getAudioTracks()[0];
  if (!at) return;
  at.enabled = !at.enabled;
  gcsMute.textContent = at.enabled ? "🔇" : "🔊";
});
if (gcsCamera) gcsCamera.addEventListener("click", () => { toggleCamera(); });
const threadCard = document.querySelector(".card.glass.thread");
if (threadCard) {
  threadCard.addEventListener("click", (e) => {
    const inControls = e.target.closest("#callOverlay");
    if (inControls) return;
    if (callId) {
      callOverlay && callOverlay.classList.toggle("active");
    }
  });
}
/* calls removed */
async function fetchMessages() {
  if (!chatWith) return;
  const res = await api(`/api/messages/fetch?with=${encodeURIComponent(chatWith)}`);
  lastMessages = Array.isArray(res.messages) ? res.messages : [];
  res.messages.forEach((m) => {
    if (!m.deleted && !m.image && !m.audio && (!m.content || m.content.trim() === "") && !m.reply) {
      return;
    }
    const d = new Date(m.time);
    const dayKey = d.toDateString();
    if (!dayLabels.has(dayKey)) {
      const label = (() => {
        const today = new Date(); today.setHours(0,0,0,0);
        const msgDay = new Date(d); msgDay.setHours(0,0,0,0);
        const diff = (today - msgDay) / (1000*60*60*24);
        if (diff === 0) return "Today";
        if (diff === 1) return "Yesterday";
        return msgDay.toLocaleDateString();
      })();
      const sep = document.createElement("div");
      sep.className = "day-divider";
      sep.textContent = label;
      messagesBox.appendChild(sep);
      dayLabels.add(dayKey);
    }
    let el = msgEls.get(m.id);
    const fp = `${m.deleted ? 1 : 0}|${m.edited ? 1 : 0}|${m.content || ""}|${m.image || ""}|${m.audio || ""}|${m.audio_dur || 0}|${m.reply ? (m.reply.id || 0) : 0}`;
    const htmlFor = () => {
      const rawReply = m.reply ? (m.reply.content || "") : "";
      const truncated = m.reply ? (() => { const w = rawReply.trim().split(/\s+/); const half = Math.ceil(w.length/2); return escapeHTML(w.slice(0, half).join(" ")); })() : "";
      const quotePart = m.reply ? `<div class="reply-quote"><span class="reply-author">${m.reply.from ? "You" : `@${chatWith}`}</span> · <span class="reply-text">${truncated}${m.reply.image ? " [image]" : ""}</span></div>` : "";
      const textPart = m.deleted
        ? `<span class="deleted-label">This message was deleted</span>`
        : `${escapeHTML(m.content || "")}${m.image ? `<br><img src="/static/${m.image}" style="max-width:180px;border-radius:10px">` : ""}${m.audio ? `<br><audio controls preload="auto" src="/static/${m.audio}" style="max-width:240px"></audio>${m.audio_dur ? ` <span class="audio-len">${fmtDur(m.audio_dur)}</span>` : ""}` : ""}`;
      const editedLabel = m.edited && !m.deleted ? `<span class="edited">Edited</span>` : "";
      const t = (() => { try { const d2 = new Date(m.time); return d2.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { return ""; } })();
      const timeLabel = !m.deleted ? `<span class="time">${t}</span>` : "";
      const moreBtn = !m.deleted ? `<button class="msg-more icon-btn tiny">⋮</button>` : "";
      const actionsOpen = openMenuId === m.id;
      const actions = !m.deleted ? `<div class="msg-actions ${actionsOpen ? "" : "hidden"}">${m.from ? `<button class="msg-edit secondary">Edit</button><button class="msg-delete danger">Delete</button>` : ""}<button class="msg-reply icon-btn">Reply</button></div>` : "";
      return `<div class="bubble">${quotePart}${textPart}${editedLabel}${timeLabel}${moreBtn}</div>${actions}`;
    };
    if (!el) {
      el = document.createElement("div");
      el.className = `item ${m.from ? "from" : "to"}${m.deleted ? " deleted" : ""}`;
      el.dataset.id = m.id;
      el.innerHTML = htmlFor();
      el.dataset.fp = fp;
      const a = el.querySelector("audio");
      if (a) {
        const updateDur = () => {
          const span = el.querySelector(".audio-len");
          if (span && a.duration && isFinite(a.duration)) span.textContent = fmtDur(a.duration);
        };
        a.addEventListener("loadedmetadata", updateDur, { once: true });
        a.addEventListener("canplaythrough", updateDur, { once: true });
      }
      el.classList.add("bubble-in");
      messagesBox.appendChild(el);
      msgEls.set(m.id, el);
      renderedMsgIds.add(m.id);
    } else {
      el.className = `item ${m.from ? "from" : "to"}${m.deleted ? " deleted" : ""}`;
      const aPrev = el.querySelector("audio");
      const playing = aPrev ? !aPrev.paused : false;
      const needUpdate = m.deleted || m.edited || (el.dataset.fp !== fp);
      if (needUpdate && !playing) {
        el.innerHTML = htmlFor();
        el.dataset.fp = fp;
        const a = el.querySelector("audio");
        if (a) {
          const updateDur = () => {
            const span = el.querySelector(".audio-len");
            if (span && a.duration && isFinite(a.duration)) span.textContent = fmtDur(a.duration);
          };
          a.addEventListener("loadedmetadata", updateDur, { once: true });
          a.addEventListener("canplaythrough", updateDur, { once: true });
        }
        openMenuId = openMenuId === m.id ? null : openMenuId;
      } else {
        const menu = el.querySelector(".msg-actions");
        if (menu) menu.classList.toggle("hidden", openMenuId !== m.id);
      }
    }
  });
  if (userAtBottom) messagesBox.scrollTop = messagesBox.scrollHeight;
  const mp = $("#mediaPanel");
  if (mp && !mp.classList.contains("hidden")) renderMediaGrid();
}
setInterval(fetchMessages, 2000);
if (voiceBtn) voiceBtn.addEventListener("click", () => {
  if (!recorder || (recorder && recorder.state === "inactive")) startVoiceRecord();
  else stopVoiceRecord();
});
async function startVoiceRecord() {
  if (!chatWith) { toast("Select a user first"); return; }
  let stream = null;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch(e) { toast("Microphone blocked. Allow mic and try again."); return; }
  recordStream = stream;
  recordChunks = [];
  try {
    const preferred = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm", "audio/ogg"];
    const chosen = (window.MediaRecorder && typeof MediaRecorder.isTypeSupported === "function")
      ? preferred.find((m) => MediaRecorder.isTypeSupported(m))
      : null;
    recorder = chosen ? new MediaRecorder(stream, { mimeType: chosen }) : new MediaRecorder(stream);
  } catch {
    recorder = new MediaRecorder(stream);
  }
  recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recordChunks.push(ev.data); };
  recorder.onstop = async () => {
    try {
      if (!recordChunks || recordChunks.length === 0) { toast("No audio captured"); return; }
      const mtGuess = (() => {
        try { return recorder && recorder.mimeType ? recorder.mimeType : ""; } catch { return ""; }
      })();
      const blobType = mtGuess || (recordChunks[0] && recordChunks[0].type) || "audio/webm";
      const blob = new Blob(recordChunks, { type: blobType });
      if (!blob || !blob.size) { toast("No audio captured"); return; }
      const mt = String(blob.type || "").toLowerCase();
      const ext = (mt.includes("ogg") && "ogg") || (mt.includes("mp4") && "mp4") || "webm";
      const form = new FormData();
      form.append("to", chatWith);
      if (replyTargetId) form.append("reply_to", String(replyTargetId));
      form.append("audio", blob, `voice_${Date.now()}.${ext}`);
      const dur = Math.max(1, Math.min(30, Math.round((Date.now() - recordStart) / 1000)));
      form.append("audio_duration", String(dur));
      try {
        const reader = new FileReader();
        const p = new Promise((resolve, reject) => { reader.onload = () => resolve(reader.result); reader.onerror = reject; });
        reader.readAsDataURL(blob);
        const dataUrl = await p;
        if (typeof dataUrl === "string" && dataUrl.length > 32) {
          form.append("audio_b64", dataUrl);
          form.append("audio_ext", ext);
        }
      } catch {}
      const temp = document.createElement("div");
      temp.className = "item from bubble-in";
      temp.dataset.temp = "1";
      temp.innerHTML = `<div class="bubble">Sending voice note…</div>`;
      messagesBox.appendChild(temp);
      userAtBottom = true;
      messagesBox.scrollTop = messagesBox.scrollHeight;
      const res = await api("/api/messages/send", "POST", form, true);
      if (res && res.ok) {
        document.querySelectorAll("#messages .item[data-temp='1']").forEach((el)=>el.remove());
        replyTargetId = null;
        fetchMessages();
      } else {
        toast((res && res.error) ? String(res.error) : "Failed to send voice note");
      }
    } catch(e) { toast("Failed to send voice note"); }
    try { recordStream.getTracks().forEach((t)=>t.stop()); } catch {}
    recordStream = null;
    recorder = null;
    if (recordMaxTimeout) { try { clearTimeout(recordMaxTimeout); } catch {} recordMaxTimeout = null; }
    if (voiceTimer) { voiceTimer.style.display = "none"; voiceTimer.textContent = "0:00"; }
    if (voiceBtn) voiceBtn.classList.remove("recording");
  };
  recorder.start();
  recordStart = Date.now();
  if (voiceTimer) { voiceTimer.style.display = "inline-block"; voiceTimer.textContent = "0:00"; }
  if (recordTimer) clearInterval(recordTimer);
  recordTimer = setInterval(() => {
    const s = Math.floor((Date.now() - recordStart) / 1000);
    const mm = String(Math.floor(s/60));
    const ss = String(s%60).padStart(2, "0");
    voiceTimer.textContent = `${mm}:${ss}`;
  }, 250);
  if (recordMaxTimeout) { try { clearTimeout(recordMaxTimeout); } catch {} }
  recordMaxTimeout = setTimeout(() => { try { stopVoiceRecord(); } catch {} }, 30000);
  if (voiceBtn) voiceBtn.classList.add("recording");
}
function stopVoiceRecord() {
  try { if (recordTimer) clearInterval(recordTimer); } catch {}
  recordTimer = null;
  if (recordMaxTimeout) { try { clearTimeout(recordMaxTimeout); } catch {} recordMaxTimeout = null; }
  if (recorder && recorder.state !== "inactive") {
    try { recorder.stop(); } catch {}
  }
}
if (messageForm) {
  messageForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!chatWith) return;
    if (recorder && recorder.state !== "inactive") {
      stopVoiceRecord();
      return;
    }
    const text = messageForm.querySelector("[name=content]")?.value || "";
    const words = (text.trim().match(/\S+/g) || []).length;
    if (words > 80) { toast("Max 80 words"); return; }
    const fileInput = $("#chatImage");
    const hasImage = fileInput && fileInput.files && fileInput.files.length > 0;
    if (words === 0 && !hasImage) { toast("Type a message, attach an image, or record audio"); return; }
    const temp = document.createElement("div");
    temp.className = "item from bubble-in";
    temp.dataset.temp = "1";
    temp.innerHTML = `<div class="bubble">${escapeHTML(text)}</div>`;
    messagesBox.appendChild(temp);
    userAtBottom = true;
    messagesBox.scrollTop = messagesBox.scrollHeight;
    const form = new FormData(messageForm);
    form.append("to", chatWith);
    if (replyTargetId) form.append("reply_to", String(replyTargetId));
    const res = await api("/api/messages/send", "POST", form, true);
    if (res.ok) {
      messageForm.reset();
      const prev = $("#imagePreview");
      const imgLabel = document.querySelector('label[for="chatImage"]');
      if (prev) prev.classList.add("hidden");
      if (imgLabel) imgLabel.classList.remove("selected");
    const preview = $("#replyPreview");
      replyTargetId = null;
      if (preview) preview.classList.add("hidden");
    const chatRoot = document.querySelector(".chat");
    if (chatRoot) {
      chatRoot.classList.remove("replying");
      chatRoot.classList.remove("attaching");
    }
      document.querySelectorAll("#messages .item[data-temp='1']").forEach((el)=>el.remove());
      fetchMessages();
    }
  });
  messageForm.querySelector("[name=content]").addEventListener("input", () => {
    typing.style.opacity = 1;
    if (typingTimeout) clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => (typing.style.opacity = 0), 600);
  });
  const chatImage = $("#chatImage");
  if (chatImage) {
    chatImage.addEventListener("change", () => {
      const files = Array.from(chatImage.files || []);
      const prev = $("#imagePreview");
      const imgLabel = document.querySelector('label[for="chatImage"]');
      if (imgLabel) imgLabel.classList.toggle("selected", files.length > 0);
      if (!prev) return;
      prev.innerHTML = "";
      if (files.length) {
        files.forEach((f) => {
          const url = URL.createObjectURL(f);
          const wrap = document.createElement("div");
          wrap.className = "thumb-wrap";
          const img = document.createElement("img");
          img.src = url;
          img.className = "thumb";
          const rm = document.createElement("button");
          rm.type = "button";
          rm.className = "thumb-remove";
          rm.setAttribute("aria-label", "Remove");
          rm.textContent = "✕";
          rm.addEventListener("click", (e) => {
            e.preventDefault();
            try { URL.revokeObjectURL(url); } catch {}
            chatImage.value = "";
            prev.innerHTML = "";
            prev.classList.add("hidden");
            const imgLabel2 = document.querySelector('label[for="chatImage"]');
            if (imgLabel2) imgLabel2.classList.remove("selected");
            const chatRoot = document.querySelector(".chat");
            if (chatRoot) chatRoot.classList.remove("attaching");
          });
          wrap.appendChild(img);
          wrap.appendChild(rm);
          prev.appendChild(wrap);
        });
        prev.classList.remove("hidden");
        const chatRoot = document.querySelector(".chat");
        if (chatRoot) chatRoot.classList.add("attaching");
      } else {
        prev.classList.add("hidden");
        const chatRoot = document.querySelector(".chat");
        if (chatRoot) chatRoot.classList.remove("attaching");
      }
    });
  }
  const contentInput = messageForm.querySelector("[name=content]");
  if (contentInput) {
    contentInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        messageForm.dispatchEvent(new Event("submit", { bubbles: true }));
      }
    });
  }
}
// Edit/Delete handlers
if (messagesBox) {
  messagesBox.addEventListener("click", async (e) => {
    const more = e.target.closest(".msg-more");
    if (more) {
      const wrapper = more.closest(".item");
      const menu = wrapper?.querySelector(".msg-actions");
      if (menu) {
        const id = Number(wrapper?.dataset?.id);
        if (menu.classList.contains("hidden")) {
          menu.classList.remove("hidden");
          menu.classList.remove("closing");
          openMenuId = id;
        } else {
          menu.classList.add("closing");
          menu.addEventListener("animationend", () => {
            menu.classList.add("hidden");
            menu.classList.remove("closing");
          }, { once: true });
          openMenuId = null;
        }
      }
      return;
    }
    // click outside closes any open menus
    if (!e.target.closest(".msg-actions")) {
      $$(".msg-actions").forEach((m) => {
        if (!m.classList.contains("hidden")) {
          m.classList.add("closing");
          m.addEventListener("animationend", () => {
            m.classList.add("hidden");
            m.classList.remove("closing");
          }, { once: true });
        }
      });
      openMenuId = null;
    }
    const btn = e.target.closest(".msg-edit, .msg-delete, .msg-reply");
    if (!btn) return;
    const wrapper = btn.closest(".item");
    const id = wrapper?.dataset?.id;
    if (!id) return;
    if (btn.classList.contains("msg-edit")) {
      const currentTextEl = wrapper.querySelector(".deleted-label") ? null : wrapper;
      const currentText = currentTextEl ? currentTextEl.childNodes[0]?.textContent || "" : "";
      const next = prompt("Edit message", currentText);
      if (next == null) return;
      const words = (next.trim().match(/\S+/g) || []).length;
      if (words > 80) { toast("Max 80 words"); return; }
      const res = await api(`/api/messages/${id}/edit`, "POST", { content: next });
      if (res.ok) { renderedMsgIds.delete(Number(id)); fetchMessages(); }
    } else if (btn.classList.contains("msg-delete")) {
      if (!confirm("Delete this message?")) return;
      const res = await api(`/api/messages/${id}/delete`, "POST");
      if (res.ok) {
        // immediate UI update
        wrapper.classList.add("deleted");
        const menu = wrapper.querySelector(".msg-actions");
        if (menu && !menu.classList.contains("hidden")) {
          menu.classList.add("closing");
          menu.addEventListener("animationend", () => {
            menu.classList.add("hidden");
            menu.classList.remove("closing");
          }, { once: true });
        }
        openMenuId = null;
        wrapper.innerHTML = `<div class="bubble"><span class="deleted-label">This message was deleted</span></div>`;
        // refresh to sync any additional data (e.g., server timestamps)
        renderedMsgIds.delete(Number(id));
        fetchMessages();
      }
    } else if (btn.classList.contains("msg-reply")) {
      replyTargetId = Number(id);
      const preview = $("#replyPreview");
      const textEl = $("#replyText");
      const source = wrapper.querySelector(".deleted-label") ? "Deleted message" : (wrapper.childNodes[0]?.textContent || "");
      const halfLen = Math.max(1, Math.ceil(source.length / 2));
      const trimmed = source.slice(0, Math.min(halfLen, 140));
      if (textEl) textEl.textContent = trimmed;
      if (preview) preview.classList.remove("hidden");
      const chatRoot = document.querySelector(".chat");
      if (chatRoot) chatRoot.classList.add("replying");
      const menu = wrapper.querySelector(".msg-actions");
      if (menu && !menu.classList.contains("hidden")) {
        menu.classList.add("closing");
        menu.addEventListener("animationend", () => {
          menu.classList.add("hidden");
          menu.classList.remove("closing");
        }, { once: true });
      }
      openMenuId = null;
    }
  });
  // long-press to open menu (mobile)
  let lpTimer = null;
  messagesBox.addEventListener("touchstart", (e) => {
    const item = e.target.closest(".item.from");
    if (!item) return;
    lpTimer = setTimeout(() => {
      const menu = item.querySelector(".msg-actions");
      if (menu) {
        $$(".msg-actions").forEach((m) => m.classList.add("hidden"));
        menu.classList.remove("hidden");
        openMenuId = Number(item?.dataset?.id);
      }
    }, 400);
  }, { passive: true });
  messagesBox.addEventListener("touchend", () => { if (lpTimer) clearTimeout(lpTimer); }, { passive: true });
  messagesBox.addEventListener("touchmove", () => { if (lpTimer) clearTimeout(lpTimer); }, { passive: true });
  messagesBox.addEventListener("scroll", () => {
    if (lpTimer) clearTimeout(lpTimer);
    if (messagesBox) {
      const nearBottom = messagesBox.scrollTop + messagesBox.clientHeight >= messagesBox.scrollHeight - 24;
      userAtBottom = nearBottom;
    }
  });
}
// Media panel
const threadTabMessages = $("#threadTabMessages");
const threadTabMedia = $("#threadTabMedia");
const mediaPanel = $("#mediaPanel");
const mediaGrid = $("#mediaGrid");
function setThreadTabs(activeBtn) {
  [threadTabMessages, threadTabMedia].forEach((b)=>{ if (b) b.classList.toggle("active", b === activeBtn); });
}
function showMessagesPanel() {
  setThreadTabs(threadTabMessages);
  if (mediaPanel) mediaPanel.classList.add("hidden");
  if (messagesBox) messagesBox.classList.remove("hidden");
  const day = $("#daySentinel"); if (day) day.classList.remove("hidden");
  const form = $("#messageForm"); if (form) form.classList.remove("hidden");
  const typingEl = $("#typing"); if (typingEl) typingEl.classList.remove("hidden");
}
function showMediaPanel() {
  setThreadTabs(threadTabMedia);
  if (messagesBox) messagesBox.classList.add("hidden");
  const day = $("#daySentinel"); if (day) day.classList.add("hidden");
  const form = $("#messageForm"); if (form) form.classList.add("hidden");
  const typingEl = $("#typing"); if (typingEl) typingEl.classList.add("hidden");
  if (mediaPanel) { mediaPanel.classList.remove("hidden"); renderMediaGrid(); }
}
function renderMediaGrid() {
  if (!mediaGrid) return;
  mediaGrid.innerHTML = "";
  const imgs = lastMessages.filter((m)=>!!m.image && !m.deleted).map((m)=>({ id: m.id, url: `/static/${m.image}` }));
  if (imgs.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No media in this chat";
    mediaGrid.appendChild(empty);
    return;
  }
  imgs.forEach((im)=> {
    const img = document.createElement("img");
    img.src = im.url;
    img.className = "thumb";
    img.alt = "media";
    img.addEventListener("click", ()=> showImageSheet(im.url));
    mediaGrid.appendChild(img);
  });
}
function showImageSheet(url) {
  document.documentElement.classList.add("modal-open");
  const sheet = $("#captionSheet");
  if (sheet) {
    sheet.classList.add("active");
    const cc = $("#sheetContent");
    if (cc) cc.innerHTML = `<img src="${url}" style="width:100%;border-radius:12px">`;
  }
}
if (threadTabMessages && threadTabMedia) {
  threadTabMessages.addEventListener("click", showMessagesPanel);
  threadTabMedia.addEventListener("click", showMediaPanel);
}
let replyTargetId = null;
const replyCancel = $("#replyCancel");
if (replyCancel) {
  replyCancel.addEventListener("click", ()=> {
    replyTargetId = null;
    const preview = $("#replyPreview");
    if (preview) preview.classList.add("hidden");
    const chatRoot = document.querySelector(".chat");
    if (chatRoot) chatRoot.classList.remove("replying");
  });
}
const backBtn = document.querySelector(".backBtn");
if (backBtn) {
  backBtn.addEventListener("click", () => {
    if (callId) { toast("End call to exit call page"); return; }
    const chatRoot = document.querySelector(".chat");
    if (chatRoot) chatRoot.classList.remove("mobile-on-thread");
    const thread = document.querySelector(".card.glass.thread");
    if (thread) thread.classList.add("hidden");
    const day = $("#daySentinel"); if (day) day.classList.add("hidden");
    if (messagesBox) { messagesBox.classList.add("hidden"); messagesBox.innerHTML = ""; }
    if (messageForm) messageForm.classList.add("hidden");
    if (typing) typing.classList.add("hidden");
    const prof = $("#threadProfileLink"); if (prof) prof.style.visibility = "hidden";
    $$(".peer").forEach((el)=> el.classList.remove("active"));
    renderedMsgIds = new Set();
    msgEls = new Map();
    dayLabels = new Set();
    lastMessages = [];
    chatWith = null;
    setDesktopScrollLock(false);
    const head = $("#chatWithHeader");
    if (head) head.textContent = "Select a user to chat";
    const sub = $("#threadSubline");
    if (sub) sub.textContent = "";
  });
}

// Chat search filter
const chatSearch = $("#chatSearch");
if (chatSearch) {
  chatSearch.addEventListener("input", () => {
    const q = chatSearch.value.toLowerCase().trim();
    const visibleList = document.querySelector(".peer-list:not(.hidden)") || document.querySelector(".peer-list");
    if (!visibleList) return;
    visibleList.querySelectorAll(".peer").forEach((el) => {
      const u = el.dataset.username.toLowerCase();
      el.style.display = !q || u.includes(q) ? "" : "none";
    });
  });
}

const pageTransition = $("#pageTransition");
$$('a[href]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");
    if (!href || href.startsWith("http") || href.startsWith("#") || a.target === "_blank") return;
    if (callId) { e.preventDefault(); toast("End call to leave"); return; }
    e.preventDefault();
    if (pageTransition) {
      pageTransition.classList.add("active");
      setTimeout(() => (window.location.href = href), 180);
    } else {
      window.location.href = href;
    }
  });
});

$$(".card.glass").forEach((c, i) => setTimeout(() => c.classList.add("reveal"), i * 60));
$$(".content").forEach((p)=>{ p.innerHTML = linkify(p.textContent); });
$$(".comments .text").forEach((t)=>{ t.innerHTML = linkifyMentionsHTML(t.textContent); });
$$(".likeBtn").forEach((b)=>{ const dl = b.dataset?.liked || ""; if (dl) b.classList.toggle("liked", dl === "1"); });
$$(".comment-like").forEach((b)=>{ const dl = b.dataset?.liked || ""; if (dl) b.classList.toggle("liked", dl === "1"); });
$$(".comment-vote").forEach((b)=>{ const dv = b.dataset?.voted || ""; if (dv) b.classList.toggle("voted", dv === "1"); });
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".commentBtn");
  if (!btn) return;
  const card = btn.closest("article, .reel");
  if (card && card.classList.contains("reel")) {
    const sheet = $("#reelCommentsSheet");
    const list = $("#reelCommentsList");
    const form = $("#reelCommentForm");
    if (!sheet || !list || !form) return;
    document.documentElement.classList.add("modal-open");
    sheet.classList.add("active");
    sheet.dataset.reelId = card.dataset.id;
    list.innerHTML = "";
    const src = card.querySelector(".comments");
    const pinnedId = card.dataset.pinned || "0";
    src?.querySelectorAll(".comment").forEach((c) => {
      const item = document.createElement("div");
      item.className = "rc-item";
      item.dataset.id = c.dataset.id || "";
      const nameEl = c.querySelector(".comment-user") || c.querySelector("b");
      const nameTxt = (nameEl?.textContent || "").trim();
      const atUser = nameTxt.startsWith("@") ? nameTxt.slice(1) : nameTxt;
      const avatar = document.createElement("div");
      avatar.className = "rc-avatar";
      avatar.textContent = (atUser[0] || "?").toUpperCase();
      const body = document.createElement("div");
      body.className = "rc-body";
      const meta = document.createElement("div");
      meta.className = "rc-meta";
      const nameLink = document.createElement("a");
      nameLink.className = "name";
      nameLink.href = `/u/${atUser}`;
      nameLink.textContent = `@${atUser}`;
      meta.appendChild(nameLink);
      if (pinnedId && pinnedId !== "0" && String(item.dataset.id) === String(pinnedId)) {
        const pb = document.createElement("span");
        pb.className = "rc-pinned";
        pb.textContent = "📌 Pinned";
        meta.appendChild(pb);
      }
      const txt = document.createElement("div");
      txt.className = "rc-text";
      const textEl = c.querySelector(".text");
      txt.innerHTML = linkifyMentionsHTML(textEl?.textContent || "");
      const actions = document.createElement("div");
      actions.className = "rc-actions";
      const replyBtn = document.createElement("button");
      replyBtn.className = "btn rc-reply";
      replyBtn.textContent = "↩ Reply";
      actions.appendChild(replyBtn);
      const isOwner = !!c.querySelector(".commentEdit");
      const canDelete = isOwner || !!c.querySelector(".commentDelete");
      if (isOwner) {
        const editBtn = document.createElement("button");
        editBtn.className = "btn rc-edit";
        editBtn.textContent = "✎ Edit";
        actions.appendChild(editBtn);
      }
      if (canDelete) {
        const delBtn = document.createElement("button");
        delBtn.className = "btn rc-delete";
        delBtn.textContent = "🗑 Remove";
        actions.appendChild(delBtn);
      }
      const rform = document.createElement("form");
      rform.className = "rc-replyForm";
      rform.setAttribute("autocomplete", "off");
      const rin = document.createElement("input");
      rin.setAttribute("name", "content");
      rin.setAttribute("placeholder", `Reply to @${atUser}`);
      rin.setAttribute("autocomplete", "off");
      rin.setAttribute("autocapitalize", "off");
      rin.setAttribute("spellcheck", "false");
      const rbtn = document.createElement("button");
      rbtn.setAttribute("type", "submit");
      rbtn.textContent = "Send";
      const rcancel = document.createElement("button");
      rcancel.setAttribute("type", "button");
      rcancel.className = "rc-cancel";
      rcancel.textContent = "Cancel";
      rform.appendChild(rin);
      rform.appendChild(rbtn);
      rform.appendChild(rcancel);
      const rbox = document.createElement("div");
      rbox.className = "rc-replies";
      body.appendChild(meta);
      body.appendChild(txt);
      body.appendChild(actions);
      body.appendChild(rform);
      body.appendChild(rbox);
      item.appendChild(avatar);
      item.appendChild(body);
      list.appendChild(item);
      const origReplies = Array.from(c.querySelectorAll(".replies .reply"));
      origReplies.forEach((r) => {
        const rr = document.createElement("div");
        rr.className = "rc-reply";
        const nameEl = r.querySelector("b");
        const rt = (nameEl?.textContent || "").trim();
        const ru = rt.startsWith("@") ? rt.slice(1) : rt;
        const text = r.textContent.replace(rt, "").trim();
        rr.innerHTML = `<span class="name">@${escapeHTML(ru)}</span><span class="text">${linkifyMentionsHTML(text)}</span>`;
        rbox.appendChild(rr);
      });
    });
    if (pinnedId && pinnedId !== "0") {
      const pinnedItem = Array.from(list.querySelectorAll(".rc-item")).find(el => String(el.dataset.id) === String(pinnedId));
      if (pinnedItem && pinnedItem !== list.firstElementChild) {
        list.insertBefore(pinnedItem, list.firstElementChild);
      }
    }
    const cc = card.querySelector(".commentCount");
    const title = document.querySelector("#reelCommentsSheet .title");
    if (title && cc) title.textContent = `Comments (${cc.textContent})`;
  } else {
    const box = card.querySelector(".comments");
    if (!box) return;
    if (box.classList.contains("open")) {
      box.classList.remove("open");
      box.classList.add("closing");
      box.addEventListener("animationend", function handler() {
        box.classList.remove("closing");
        box.classList.add("hidden");
        box.removeEventListener("animationend", handler);
      }, { once: true });
    } else {
      box.classList.remove("hidden");
      void box.offsetWidth;
      box.classList.add("open");
      if (!box.querySelector(".comment")) {
        api(`/api/post/${card.dataset.id}/comments`).then((res) => {
          const pid = String(res.pinned_comment_id || "0");
          const frag = document.createDocumentFragment();
          (res.comments || []).forEach((c) => {
            const item = document.createElement("div");
            item.className = "comment" + (String(pid) === String(c.id) ? " pinned" : "");
            item.dataset.id = c.id;
            const canPin = card.dataset.owner === "1";
            const pinBtnHTML = canPin ? `<button class="commentPin pin-btn" type="button">${String(pid) === String(c.id) ? "📌 Unpin" : "📌 Pin"}</button>` : "";
            const editBtnHTML = c.can_edit ? `<button class="commentEdit secondary">Edit</button>` : "";
            const delBtnHTML = c.can_delete ? `<button class="commentDelete danger">Delete</button>` : "";
            item.innerHTML = `
              ${pinBtnHTML}
              <a class="comment-user" href="/u/${c.user}">@${c.user}</a>${String(pid) === String(c.id) ? `<span class="pinned-badge">📌 Pinned</span>` : ""} <span class="text">${linkifyMentionsHTML(c.content)}</span>
              <div class="comment-actions">
                <button class="comment-like icon-btn${c.liked ? " liked" : ""}" data-liked="${c.liked ? 1 : 0}">♥ <span class="count cLikeCount">${c.likes}</span></button>
                <button class="comment-vote icon-btn${c.voted ? " voted" : ""}" data-voted="${c.voted ? 1 : 0}">⬆ <span class="count cVoteCount">${c.votes}</span></button>
                ${editBtnHTML}
                ${delBtnHTML}
                <button class="commentReply icon-btn">↩ Reply</button>
              </div>
              <form class="replyForm hidden" autocomplete="off"><input name="content" placeholder="Reply" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Send</button></form>
              <div class="replies">
                ${c.pinned_reply_id ? c.replies.filter(r => String(r.id) === String(c.pinned_reply_id)).map(r => `
                  <div class="reply pinned" data-id="${r.id}"><b>@${r.user}</b> ${linkifyMentionsHTML(r.content)}${canPin ? ` <button class="replyPin pin-btn" type="button">📌 Unpin Reply</button>` : ``}</div>
                `).join("") : ""}
                ${c.replies.filter(r => String(r.id) !== String(c.pinned_reply_id || 0)).map(r => `
                  <div class="reply" data-id="${r.id}"><b>@${r.user}</b> ${linkifyMentionsHTML(r.content)}${r.can_delete ? ` <button class="replyDelete text-btn" type="button">Delete</button>` : ``}${canPin ? ` <button class="replyPin pin-btn" type="button">📌 Pin Reply</button>` : ``}</div>
                `).join("")}
              </div>
            `;
            frag.appendChild(item);
          });
          box.appendChild(frag);
          if (document.body.dataset.auth === "1" && !box.querySelector(".commentForm")) {
            const form = document.createElement("form");
            form.className = "commentForm";
            form.setAttribute("autocomplete", "off");
            form.innerHTML = `<input name="content" placeholder="Write a comment" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Send</button>`;
            box.appendChild(form);
          }
          box.dataset.loaded = "1";
        }).catch(()=>{});
      }
    }
  }
});

window.addEventListener("load", () => {
  const vids = $$(".reel video:not(.bg)");
  if (!vids.length) return;
  let soundPref = "on";
  try {
    const stored = sessionStorage.getItem("palhub-reels-sound");
    if (stored === "on" || stored === "off") {
      soundPref = stored;
    } else {
      sessionStorage.setItem("palhub-reels-sound", "on");
      soundPref = "on";
    }
  } catch {}
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const v = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
        try { v.play(); } catch {}
        try {
          const bg = v.closest(".reel")?.querySelector("video.bg");
          if (bg) bg.play();
        } catch {}
        $$(".reel video:not(.bg)").forEach((other) => { if (other !== v) other.muted = true; });
        v.muted = (soundPref !== "on");
        const sb = v.closest(".reel")?.querySelector(".soundBtn");
        if (sb) sb.textContent = v.muted ? "🔇" : "🔈";
        try {
          const card = v.closest(".reel");
          const pid = parseInt(card?.dataset.id || "0", 10);
          if (pid && !seenMarked.has(pid)) {
            seenMarked.add(pid);
            api(`/api/post/${pid}/seen`, "POST");
          }
        } catch {}
      } else {
        try { v.pause(); } catch {}
        try {
          const bg = v.closest(".reel")?.querySelector("video.bg");
          if (bg) bg.pause();
        } catch {}
        v.muted = true;
        const sb = v.closest(".reel")?.querySelector(".soundBtn");
        if (sb) sb.textContent = "🔇";
      }
    });
  }, { threshold: [0.0, 0.6, 1.0] });
  vids.forEach((v) => {
    v.muted = (soundPref !== "on") ? true : false;
    v.setAttribute("playsinline", "");
    v.setAttribute("autoplay", "");
    io.observe(v);
    v.addEventListener("loadedmetadata", () => {
      try { v.play(); } catch {}
    }, { once: true });
    const isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
    if (!isTouch) v.addEventListener("click", () => {
      const card = v.closest(".reel");
      if (card && card.dataset.justDbl === "1") { card.dataset.justDbl = "0"; return; }
      if (v.paused) v.play(); else v.pause();
      if (v.muted) {
        v.muted = false;
        const sb = card?.querySelector(".soundBtn");
        if (sb) sb.textContent = "🔈";
        try { sessionStorage.setItem("palhub-reels-sound", "on"); } catch {}
        $$(".reel video:not(.bg)").forEach((other) => { if (other !== v) other.muted = true; });
      }
      const bg = card?.querySelector("video.bg");
      try {
        if (v.paused) { if (bg) bg.pause(); } else { if (bg) bg.play(); }
      } catch {}
    });
    const card = v.closest(".reel");
    const sb = card?.querySelector(".soundBtn");
    if (sb) sb.textContent = (soundPref === "on" && !v.muted) ? "🔈" : "🔇";
    if (isTouch) {
      let lastTap = 0;
      let singleTimer = null;
      v.addEventListener("touchend", async () => {
        const now = Date.now();
        if (now - lastTap < 300) {
          lastTap = 0;
           if (singleTimer) { clearTimeout(singleTimer); singleTimer = null; }
          const b = card?.querySelector(".likeBtn");
          if (!b) return;
          const likedAlready = (b.dataset?.liked === "1");
          card.dataset.justDbl = "1";
          setTimeout(()=>{ card.dataset.justDbl = "0"; }, 320);
          if (likedAlready) return;
          const pid = card?.dataset.id;
          if (!pid) return;
          const res = await api(`/api/post/${pid}/like`, "POST");
          if (res && !res.error) {
            const lc = card.querySelector(".likeCount");
            if (lc) lc.textContent = res.count;
            b.classList.toggle("liked", !!res.liked);
            try { b.dataset.liked = res.liked ? "1" : "0"; } catch {}
            toast(res.liked ? "Liked" : "Unliked");
          }
        } else {
          lastTap = now;
          if (singleTimer) { clearTimeout(singleTimer); }
          singleTimer = setTimeout(() => {
            if (v.paused) v.play(); else v.pause();
            const bg = card?.querySelector("video.bg");
            try {
              if (v.paused) { if (bg) bg.pause(); } else { if (bg) bg.play(); }
            } catch {}
          }, 300);
        }
      }, { passive: true });
    }
    v.addEventListener("play", () => {
      const bg = v.closest(".reel")?.querySelector("video.bg");
      try { if (bg) bg.play(); } catch {}
    });
    v.addEventListener("pause", () => {
      const bg = v.closest(".reel")?.querySelector("video.bg");
      try { if (bg) bg.pause(); } catch {}
    });
  });
});

window.addEventListener("load", () => {
  const list = document.querySelector(".reels .reel-list");
  if (!list) return;
  let snapTimer = null;
  const snapToNearest = () => {
    const items = Array.from(list.querySelectorAll(".reel"));
    if (!items.length) return;
    let best = items[0];
    let bestDist = Infinity;
    items.forEach((it) => {
      const rect = it.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      const dist = Math.abs(center - (window.innerHeight / 2));
      if (dist < bestDist) { bestDist = dist; best = it; }
    });
    best.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scheduleSnap = () => {
    if (snapTimer) clearTimeout(snapTimer);
    const scheduleSnapDelay = isTouch ? 260 : 140;
    snapTimer = setTimeout(snapToNearest, scheduleSnapDelay);
  };
  const isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  const reelsRoot = document.querySelector("section.reels");
  if (reelsRoot) {
    if (isTouch) reelsRoot.classList.add("touch"); else reelsRoot.classList.remove("touch");
  }
  if (isTouch) {
    list.addEventListener("scroll", scheduleSnap, { passive: true });
    list.addEventListener("touchend", scheduleSnap, { passive: true });
  }
  // initial snap when page loads
  scheduleSnap();
  // Desktop arrow-key navigation for reels
  if (window.matchMedia("(min-width: 1024px)").matches) {
    let kbdScrolling = false;
    const currentIndex = () => {
      const items = Array.from(list.querySelectorAll(".reel"));
      if (!items.length) return 0;
      let bestIdx = 0;
      let bestDist = Infinity;
      items.forEach((it, idx) => {
        const rect = it.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const dist = Math.abs(center - (window.innerHeight / 2));
        if (dist < bestDist) { bestDist = dist; bestIdx = idx; }
      });
      return bestIdx;
    };
    const scrollToIndex = (i) => {
      const items = Array.from(list.querySelectorAll(".reel"));
      if (!items.length) return;
      const clamped = Math.max(0, Math.min(items.length - 1, i));
      const target = items[clamped];
      if (!target) return;
      const top = target.offsetTop;
      list.scrollTo({ top, behavior: "smooth" });
    };
    document.addEventListener("keydown", (e) => {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
      if (!document.querySelector("section.reels")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        kbdScrolling = true;
        const idx = currentIndex();
        scrollToIndex(idx + 1);
        e.preventDefault();
        setTimeout(() => { kbdScrolling = false; scheduleSnap(); }, 180);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        kbdScrolling = true;
        const idx = currentIndex();
        scrollToIndex(idx - 1);
        e.preventDefault();
        setTimeout(() => { kbdScrolling = false; scheduleSnap(); }, 180);
      }
    }, { passive: false });
  }
});
const peers = $$(".peer");
peers.forEach((p)=>p.addEventListener("click", ()=>{
  peers.forEach(el=>el.classList.remove("active"));
  p.classList.add("active");
}));

// Profile tabs (supports grid or feed containers)
const tabAll = $("#tabAll");
const tabMedia = $("#tabMedia");
const tabSaved = $("#tabSaved");
const grid = $("#profileGrid") || $("#profileFeed");
const savedGrid = $("#savedGrid") || $("#savedFeed");
function setActiveTab(btn) {
  [tabAll, tabMedia, tabSaved].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showAll() {
  if (!grid) return;
  grid.classList.remove("hidden");
  if (savedGrid) savedGrid.classList.add("hidden");
  const items = grid.querySelectorAll("[data-has-media]");
  items.forEach((el)=>{ el.style.display = ""; });
}
function showMediaOnly() {
  if (!grid) return;
  grid.classList.remove("hidden");
  if (savedGrid) savedGrid.classList.add("hidden");
  const items = grid.querySelectorAll("[data-has-media]");
  items.forEach((el)=>{
    const has = el.getAttribute("data-has-media") === "1";
    el.style.display = has ? "" : "none";
  });
}
function showSaved() {
  if (!savedGrid || !grid) return;
  grid.classList.add("hidden");
  savedGrid.classList.remove("hidden");
}
if (tabAll && grid) tabAll.addEventListener("click", ()=>{ setActiveTab(tabAll); showAll(); });
if (tabMedia && grid) tabMedia.addEventListener("click", ()=>{ setActiveTab(tabMedia); showMediaOnly(); });
if (tabSaved && grid && savedGrid) tabSaved.addEventListener("click", ()=>{ setActiveTab(tabSaved); showSaved(); });

// Chat tabs: All / Friends
const tabChatsAll = $("#tabChatsAll");
const tabChatsFriends = $("#tabChatsFriends");
const peersAll = $("#peersAll");
const peersFriends = $("#peersFriends");
function setChatTab(btn) {
  [tabChatsAll, tabChatsFriends].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showPeersAll() {
  if (peersAll) peersAll.classList.remove("hidden");
  if (peersFriends) peersFriends.classList.add("hidden");
}
function showPeersFriends() {
  if (peersFriends) peersFriends.classList.remove("hidden");
  if (peersAll) peersAll.classList.add("hidden");
}
if (tabChatsAll && peersAll) tabChatsAll.addEventListener("click", ()=>{ setChatTab(tabChatsAll); showPeersAll(); });
if (tabChatsFriends && peersFriends) tabChatsFriends.addEventListener("click", ()=>{ setChatTab(tabChatsFriends); showPeersFriends(); });

try {
  const qs = new URLSearchParams(window.location.search);
  const target = (qs.get("with") || qs.get("peer") || "").trim().toLowerCase();
  if (target) {
    const btn = Array.from(peerButtons).find((b)=>String(b.dataset.username || "").toLowerCase() === target);
    if (btn) btn.click();
    else openThreadDirect(target);
  }
} catch {}
const sTabUsers = $("#searchTabUsers");
const sTabPosts = $("#searchTabPosts");
const sTabGroups = $("#searchTabGroups");
const sPanelUsers = $("#searchUsers");
const sPanelPosts = $("#searchPosts");
const sPanelGroups = $("#searchGroups");
let sIndex = 0;
function setSearchActive(btn) {
  [sTabUsers, sTabPosts, sTabGroups].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showSearchPanel(panel, newIndex) {
  [sPanelUsers, sPanelPosts, sPanelGroups].forEach((p)=>{ if (p) p.classList.add("hidden"); p?.classList.remove("slide-left","slide-right"); });
  if (panel) {
    const dir = newIndex > sIndex ? "slide-right" : "slide-left";
    panel.classList.remove("hidden");
    void panel.offsetWidth;
    panel.classList.add(dir);
    sIndex = newIndex;
  }
}
if (sTabUsers && sPanelUsers) sTabUsers.addEventListener("click", ()=>{ setSearchActive(sTabUsers); showSearchPanel(sPanelUsers, 0); });
if (sTabPosts && sPanelPosts) sTabPosts.addEventListener("click", ()=>{ setSearchActive(sTabPosts); showSearchPanel(sPanelPosts, 1); });
if (sTabGroups && sPanelGroups) sTabGroups.addEventListener("click", ()=>{ setSearchActive(sTabGroups); showSearchPanel(sPanelGroups, 2); });

// Settings: theme selection
window.addEventListener("load", () => {
  const sel = $("#themeSelect");
  const btn = $("#applyThemeBtn");
  if (sel) {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    sel.value = cur;
  }
  if (sel && btn) {
    btn.addEventListener("click", () => {
      const val = sel.value;
      if (val === "light" || val === "dark") {
        document.documentElement.setAttribute("data-theme", val);
        try { localStorage.setItem("palhub-theme", val); } catch {}
        toast(`Theme: ${val}`);
      }
    });
  }
});
// Settings tabs: Liked / Saved
const settingsTabLikes = $("#settingsTabLikes");
const settingsTabSaved = $("#settingsTabSaved");
const settingsLikes = $("#settingsLikes");
const settingsSaved = $("#settingsSaved");
function setSettingsActive(btn) {
  [settingsTabLikes, settingsTabSaved].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showSettingsPanel(panel) {
  [settingsLikes, settingsSaved].forEach((p)=>{ if (p) p.classList.add("hidden"); });
  if (panel) {
    panel.classList.remove("hidden");
    panel.classList.add("anim-pop");
    setTimeout(()=> panel.classList.remove("anim-pop"), 220);
  }
}
if (settingsTabLikes && settingsLikes) settingsTabLikes.addEventListener("click", ()=>{ setSettingsActive(settingsTabLikes); showSettingsPanel(settingsLikes); });
if (settingsTabSaved && settingsSaved) settingsTabSaved.addEventListener("click", ()=>{ setSettingsActive(settingsTabSaved); showSettingsPanel(settingsSaved); });
// Settings dashboard: option cards -> panels
const settingsOptionsGrid = document.querySelector(".settings .options-grid");
const settingsPanels = $$(".settings .panel");
function settingsShowSection(section) {
  const panel = document.querySelector(`#panel-${section}`);
  if (!panel || !settingsOptionsGrid) return;
  const pt = $("#pageTransition");
  if (pt) pt.classList.remove("active");
  document.documentElement.classList.remove("modal-open");
  settingsOptionsGrid.classList.add("hidden");
  settingsPanels.forEach((p)=> p.classList.add("hidden"));
  panel.classList.remove("hidden");
  addAnimOnce(panel, "anim-pop", 220);
  const empty = panel.querySelector(".empty-feed.card.glass");
  if (empty) addAnimOnce(empty, "anim-pop", 220);
  const items = Array.from(panel.querySelectorAll(".grid-item"));
  items.forEach((el, i) => {
    el.style.animationDelay = `${i * 40}ms`;
    el.classList.add("reveal");
    setTimeout(() => {
      el.style.animationDelay = "";
    }, 600);
  });
  if (section === "liked" || section === "saved") {
    generateSettingsVideoThumbs(panel);
  }
  const url = new URL(window.location.href);
  url.searchParams.set("section", section);
  history.replaceState(null, "", url.toString());
}
function settingsShowGrid() {
  if (!settingsOptionsGrid) return;
  document.documentElement.classList.remove("modal-open");
  const pt = $("#pageTransition");
  if (pt) pt.classList.remove("active");
  const pm = $("#postModal");
  if (pm && !pm.classList.contains("hidden")) {
    hidePostModal();
  }
  const cs = $("#captionSheet");
  if (cs && cs.classList.contains("active")) {
    cs.classList.remove("active");
  }
  const rc = $("#reelCommentsSheet");
  if (rc && rc.classList.contains("active")) {
    rc.classList.remove("active");
    rc.removeAttribute("data-reel-id");
  }
  settingsOptionsGrid.classList.remove("hidden");
  settingsPanels.forEach((p)=> p.classList.add("hidden"));
  const url = new URL(window.location.href);
  url.searchParams.delete("section");
  history.replaceState(null, "", url.toString());
}
$$(".settings .option").forEach((btn) => {
  btn.addEventListener("click", () => {
    const section = btn.getAttribute("data-section");
    if (section) settingsShowSection(section);
  });
});
$$(".settings .panel .back").forEach((b) => b.addEventListener("click", (e)=>{ e.preventDefault(); e.stopPropagation(); settingsShowGrid(); }));
// Deep-link support: ?section=<name>
window.addEventListener("DOMContentLoaded", () => {
  const section = new URLSearchParams(location.search).get("section");
  if (section) settingsShowSection(section);
  window.addEventListener("popstate", () => {
    const sec = new URLSearchParams(location.search).get("section");
    const pt = $("#pageTransition");
    if (pt) pt.classList.remove("active");
    if (sec) settingsShowSection(sec); else settingsShowGrid();
  });
});
// Settings option icon animations
$$(".settings .option").forEach((btn) => {
  const icon = btn.querySelector(".icon");
  if (!icon) return;
  btn.addEventListener("pointerdown", () => addAnimOnce(icon, "anim-pop", 220));
});
function clearOverlays() {
  document.documentElement.classList.remove("modal-open");
  const pt = $("#pageTransition"); if (pt) pt.classList.remove("active");
  const pm = $("#postModal"); if (pm && !pm.classList.contains("hidden")) hidePostModal();
  const cs = $("#captionSheet"); if (cs) cs.classList.remove("active");
  const rc = $("#reelCommentsSheet"); if (rc) { rc.classList.remove("active"); rc.removeAttribute("data-reel-id"); }
  const gcs = $("#globalCallSheet"); if (gcs) gcs.classList.remove("active");
  const co = $("#callOverlay"); if (co) co.classList.remove("active");
  try { document.body.classList.remove("call-mode"); } catch {}
  const chatRoot = document.querySelector(".chat");
  if (chatRoot) chatRoot.classList.remove("mobile-on-thread");
  try { setDesktopScrollLock(false); } catch {}
}
window.addEventListener("pageshow", () => { clearOverlays(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") clearOverlays(); });
// Scroll reveal for cards
window.addEventListener("DOMContentLoaded", () => {
  const targets = $$("#content .card.glass");
  if (!("IntersectionObserver" in window)) {
    targets.forEach((el)=> el.classList.add("reveal"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("reveal");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -10% 0px" });
  targets.forEach((el)=> io.observe(el));
});
function generateSettingsVideoThumbs(scope) {
  const items = Array.from(scope.querySelectorAll(".video-thumb"));
  if (!items.length) return;
  const limit = Math.min(30, items.length);
  items.slice(0, limit).forEach((el) => {
    const src = el.getAttribute("data-src");
    if (!src) return;
    try {
      const v = document.createElement("video");
      v.src = src;
      v.muted = true;
      v.preload = "metadata";
      v.addEventListener("loadedmetadata", () => {
        const w0 = v.videoWidth || 320;
        const h0 = v.videoHeight || 180;
        const ratio = h0 / Math.max(1, w0);
        const w = 320;
        const h = Math.max(180, Math.round(w * ratio));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        const seekTo = Math.min(0.2, (v.duration || 1) * 0.05);
        const onSeeked = () => {
          try {
            ctx.drawImage(v, 0, 0, w, h);
            const url = c.toDataURL("image/jpeg", 0.7);
            el.style.backgroundImage = `url(${url})`;
            el.style.backgroundSize = "cover";
            el.style.backgroundPosition = "center";
          } catch {}
          v.removeEventListener("seeked", onSeeked);
        };
        v.addEventListener("seeked", onSeeked);
        try { v.currentTime = seekTo; } catch { onSeeked(); }
      });
      v.addEventListener("error", () => {
        el.classList.add("no-thumb");
      });
    } catch {
      el.classList.add("no-thumb");
    }
  });
}

// Group detail tabs
const gTabOverview = $("#groupTabOverview");
const gTabPosts = $("#groupTabPosts");
const gTabMembers = $("#groupTabMembers");
const gTabManage = $("#groupTabManage");
const gPanelOverview = $("#groupOverview");
const gPanelPosts = $("#groupPosts");
const gPanelMembers = $("#groupMembers");
const gPanelManage = $("#groupManage");
let gIndex = 0;
function setGroupActive(btn) {
  [gTabOverview, gTabPosts, gTabMembers, gTabManage].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showGroupPanel(panel, newIndex) {
  [gPanelOverview, gPanelPosts, gPanelMembers, gPanelManage].forEach((p)=>{ if (p) p.classList.add("hidden"); p?.classList.remove("slide-left","slide-right"); });
  if (panel) {
    const dir = newIndex > gIndex ? "slide-right" : "slide-left";
    panel.classList.remove("hidden");
    void panel.offsetWidth;
    panel.classList.add(dir);
    gIndex = newIndex;
  }
}
// Initialize default active tab based on visible panel (Posts by template)
if (gPanelPosts && !gPanelPosts.classList.contains("hidden")) {
  setGroupActive(gTabPosts);
  gIndex = 1;
} else if (gPanelOverview && !gPanelOverview.classList.contains("hidden")) {
  setGroupActive(gTabOverview);
  gIndex = 0;
}
if (gTabOverview && gPanelOverview) gTabOverview.addEventListener("click", ()=>{ setGroupActive(gTabOverview); showGroupPanel(gPanelOverview, 0); });
if (gTabPosts && gPanelPosts) gTabPosts.addEventListener("click", ()=>{ setGroupActive(gTabPosts); showGroupPanel(gPanelPosts, 1); });
if (gTabMembers && gPanelMembers) gTabMembers.addEventListener("click", ()=>{ setGroupActive(gTabMembers); showGroupPanel(gPanelMembers, 2); });
if (gTabManage && gPanelManage) gTabManage.addEventListener("click", ()=>{ setGroupActive(gTabManage); showGroupPanel(gPanelManage, 3); });

// Auto-save member permission toggles
window.addEventListener("load", () => {
  const forms = Array.from(document.querySelectorAll("#groupMembers form.inline"));
  forms.forEach((f) => {
    f.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        if (f.requestSubmit) f.requestSubmit();
        else f.submit();
        toast("Saved");
      });
    });
  });
});

// Groups page tabs: All / Joined / Create
const gpAll = $("#groupsTabAll");
const gpJoined = $("#groupsTabJoined");
const gpCreate = $("#groupsTabCreate");
const gpPanelAll = $("#groupsPanelAll");
const gpPanelJoined = $("#groupsPanelJoined");
const gpPanelCreate = $("#groupsPanelCreate");
let gpIndex = 0;
function setGroupsTab(btn) {
  [gpAll, gpJoined, gpCreate].forEach((b)=>{ if (b) b.classList.toggle("active", b === btn); });
}
function showGroupsPanel(panel, newIndex) {
  [gpPanelAll, gpPanelJoined, gpPanelCreate].forEach((p)=>{ if (p) p.classList.add("hidden"); p?.classList.remove("slide-left","slide-right"); });
  if (panel) {
    const dir = newIndex > gpIndex ? "slide-right" : "slide-left";
    panel.classList.remove("hidden");
    void panel.offsetWidth;
    panel.classList.add(dir);
    gpIndex = newIndex;
  }
}
if (gpAll && gpPanelAll) gpAll.addEventListener("click", ()=>{ setGroupsTab(gpAll); showGroupsPanel(gpPanelAll, 0); });
if (gpJoined && gpPanelJoined) gpJoined.addEventListener("click", ()=>{ setGroupsTab(gpJoined); showGroupsPanel(gpPanelJoined, 1); });
if (gpCreate && gpPanelCreate) gpCreate.addEventListener("click", ()=>{ setGroupsTab(gpCreate); showGroupsPanel(gpPanelCreate, 2); });

// File input custom label (supports multiple pickers)
window.addEventListener("load", () => {
  document.querySelectorAll(".file-picker").forEach((picker) => {
    const input = picker.querySelector('input[type="file"]');
    const nameEl = picker.querySelector(".file-name");
    const update = () => {
      const f = input.files && input.files[0];
      const def = nameEl?.getAttribute("data-default") || nameEl?.textContent || "update group profile";
      nameEl.textContent = f ? f.name : def;
    };
    input.addEventListener("change", update);
    picker.querySelector(".file-btn")?.addEventListener("click", () => input.click());
    update();
  });
});

(function(){
  const isEditable = (el) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  const blockKeys = (e) => {
    const ae = document.activeElement;
    if (isEditable(ae)) return;
    const k = e.key || "";
    const up = k.toUpperCase();
    const code = e.keyCode || e.which || 0;
    if (code === 123 || k === "F12" || (e.ctrlKey && e.shiftKey && (up === "I" || up === "J" || up === "C")) || (e.ctrlKey && up === "U")) {
      e.preventDefault();
      e.stopPropagation();
      toast("Action disabled");
    }
  };
  window.addEventListener("keydown", blockKeys, { capture: true });
  document.addEventListener("contextmenu", (e) => {
    const ae = document.activeElement;
    if (!isEditable(ae)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, { capture: true });
  let dOpen = false;
  function devtoolsCheck() {
    const w = Math.abs(window.outerWidth - window.innerWidth) > 160;
    const h = Math.abs(window.outerHeight - window.innerHeight) > 160;
    const open = w || h;
    if (open && !dOpen) {
      dOpen = true;
      toast("Action disabled");
    } else if (!open && dOpen) {
      dOpen = false;
    }
  }
  setInterval(devtoolsCheck, 1400);
})();
