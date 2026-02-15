from flask import Flask, render_template, request, redirect, url_for, flash, jsonify, send_from_directory, session
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, login_user, logout_user, login_required, current_user, UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from datetime import datetime, timedelta
from sqlalchemy import or_, and_
import os
import base64
import re
import secrets

def load_secret():
    env = os.environ.get("PALHUB_SECRET")
    if env:
        return env
    p = os.path.join(os.path.dirname(__file__), ".palhub_secret")
    try:
        with open(p, "r") as f:
            s = f.read().strip()
            if s:
                return s
    except Exception:
        pass
    s = secrets.token_hex(32)
    try:
        with open(p, "w") as f:
            f.write(s)
    except Exception:
        pass
    return s

app = Flask(__name__, static_folder="static", template_folder="templates")
db_path = os.environ.get("PALHUB_DB_PATH", "palhub.db")
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{db_path}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = load_secret()
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Strict"
app.config["SESSION_COOKIE_SECURE"] = bool(os.environ.get("PALHUB_SECURE_COOKIES"))
app.config["REMEMBER_COOKIE_HTTPONLY"] = True
app.config["REMEMBER_COOKIE_SAMESITE"] = "Strict"
app.config["REMEMBER_COOKIE_SECURE"] = app.config["SESSION_COOKIE_SECURE"]
app.config["UPLOAD_FOLDER"] = os.environ.get("PALHUB_UPLOADS_DIR", os.path.join(app.static_folder, "uploads"))
os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
app.config["DEFAULT_COVER_PATH"] = "uploads/default-cover.jpg"
app.config["DEFAULT_AVATAR_PATH"] = "uploads/default-avatar.jpg"
rtc_sessions = {}

db = SQLAlchemy(app)
login_manager = LoginManager(app)
login_manager.login_view = "login"
login_manager.remember_cookie_duration = timedelta(days=30)

@app.context_processor
def inject_asset_version():
    try:
        return {
            "asset_v": int(datetime.utcnow().timestamp()),
            "default_cover": app.config.get("DEFAULT_COVER_PATH", ""),
            "default_avatar": app.config.get("DEFAULT_AVATAR_PATH", ""),
        }
    except Exception:
        return {
            "asset_v": 1,
            "default_cover": app.config.get("DEFAULT_COVER_PATH", ""),
            "default_avatar": app.config.get("DEFAULT_AVATAR_PATH", ""),
        }

# superuser feature removed; standard permissions apply

followers = db.Table(
    "followers",
    db.Column("follower_id", db.Integer, db.ForeignKey("user.id")),
    db.Column("following_id", db.Integer, db.ForeignKey("user.id")),
    db.Column("created_at", db.DateTime, default=datetime.utcnow),
)

post_hashtags = db.Table(
    "post_hashtags",
    db.Column("post_id", db.Integer, db.ForeignKey("post.id")),
    db.Column("hashtag_id", db.Integer, db.ForeignKey("hashtag.id")),
)

class User(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(32), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    bio = db.Column(db.String(280), default="")
    avatar_path = db.Column(db.String(255), default="")
    cover_path = db.Column(db.String(255), default="")
    links = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_seen = db.Column(db.DateTime, default=datetime.utcnow)
    is_admin = db.Column(db.Boolean, default=False)
    blocked = db.Column(db.Boolean, default=False)
    email_verified = db.Column(db.Boolean, default=False)
    posts = db.relationship("Post", backref="author", lazy=True)
    reels = db.relationship("Reel", backref="author", lazy=True)
    notifications = db.relationship("Notification", backref="owner", lazy=True, cascade="all, delete-orphan")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Post(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.Text, default="")
    image_path = db.Column(db.String(255), default="")
    video_path = db.Column(db.String(255), default="")
    category = db.Column(db.String(64), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow)
    comments = db.relationship("Comment", backref="post", lazy=True, cascade="all,delete")
    likes = db.relationship("Like", backref="post", lazy=True, cascade="all,delete")
    saved_by = db.relationship("SavedPost", backref="post", lazy=True, cascade="all,delete")
    hashtags = db.relationship("Hashtag", secondary=post_hashtags, backref="posts")
    images = db.relationship("PostImage", backref="post", lazy=True, cascade="all,delete")
    pinned_comment_id = db.Column(db.Integer, nullable=True)

class PostImage(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey("post.id"), nullable=False)
    path = db.Column(db.String(255), nullable=False)

class Comment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey("post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.String(300), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship("User", lazy=True)
    replies = db.relationship("CommentReply", backref="comment", lazy=True, cascade="all,delete")
    likes = db.relationship("CommentLike", backref="comment", lazy=True, cascade="all,delete")
    votes = db.relationship("CommentVote", backref="comment", lazy=True, cascade="all,delete")
    pinned_reply_id = db.Column(db.Integer, nullable=True)

    @property
    def likes_count(self):
        return len(self.likes)

    @property
    def votes_count(self):
        return len(self.votes)
class CommentReply(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    comment_id = db.Column(db.Integer, db.ForeignKey("comment.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.String(300), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship("User", lazy=True)

class CommentLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    comment_id = db.Column(db.Integer, db.ForeignKey("comment.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class CommentVote(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    comment_id = db.Column(db.Integer, db.ForeignKey("comment.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
class Like(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey("post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class SavedPost(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey("post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Block(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    blocker_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    blocked_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Reel(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    video_path = db.Column(db.String(255), nullable=False)
    caption = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    likes = db.relationship("ReelLike", backref="reel", lazy=True, cascade="all,delete")

class ReelLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    reel_id = db.Column(db.Integer, db.ForeignKey("reel.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Message(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    sender_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    receiver_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.String(500), default="")
    image_path = db.Column(db.String(255), default="")
    audio_path = db.Column(db.String(255), default="")
    audio_duration = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_read = db.Column(db.Boolean, default=False)
    is_deleted = db.Column(db.Boolean, default=False)
    updated_at = db.Column(db.DateTime)
    reply_to = db.Column(db.Integer, db.ForeignKey("message.id"), nullable=True)

class Group(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    name = db.Column(db.String(64), unique=True, nullable=False)
    description = db.Column(db.String(255), default="")
    is_private = db.Column(db.Boolean, default=False)
    logo_path = db.Column(db.String(255), default="")
    default_can_view = db.Column(db.Boolean, default=True)
    default_can_post = db.Column(db.Boolean, default=True)
    default_can_comment = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    members = db.relationship("GroupMember", backref="group", lazy=True, cascade="all,delete")
    posts = db.relationship("GroupPost", backref="group", lazy=True, cascade="all,delete")

class GroupMember(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.Integer, db.ForeignKey("group.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    status = db.Column(db.String(16), default="pending")
    can_view = db.Column(db.Boolean, default=True)
    can_post = db.Column(db.Boolean, default=True)
    can_comment = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class GroupPost(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.Integer, db.ForeignKey("group.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.Text, default="")
    image_path = db.Column(db.String(255), default="")
    video_path = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    author = db.relationship("User")
    likes = db.relationship("GroupPostLike", backref="group_post", lazy=True, cascade="all,delete")
    comments = db.relationship("GroupPostComment", backref="group_post", lazy=True, cascade="all,delete")
    pinned_comment_id = db.Column(db.Integer, nullable=True)

class GroupPostLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    group_post_id = db.Column(db.Integer, db.ForeignKey("group_post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class GroupPostComment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    group_post_id = db.Column(db.Integer, db.ForeignKey("group_post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    content = db.Column(db.String(300), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship("User", lazy=True)

class Notification(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    type = db.Column(db.String(32), nullable=False)
    data = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_read = db.Column(db.Boolean, default=False)

class Hashtag(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    tag = db.Column(db.String(64), unique=True, nullable=False)

class PostSeen(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey("post.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

def extract_hashtags(text):
    return set(re.findall(r"#(\\w+)", text or ""))
def extract_mentions(text):
    return set(re.findall(r"@([A-Za-z0-9_\.\\-]{1,16})", text or ""))
def word_count(text):
    return len([w for w in re.split(r"\\s+", (text or "").strip()) if w])

def save_file(field_name):
    file = request.files.get(field_name)
    if not file:
        return ""
    filename = secure_filename(file.filename)
    if not filename:
        return ""
    ext = os.path.splitext(filename)[1].lower()
    img_exts = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
    vid_exts = {".mp4", ".webm", ".mov", ".m4v"}
    aud_exts = {".webm", ".ogg", ".mp4", ".wav", ".m4a"}
    if field_name in {"image", "images", "logo", "avatar", "cover"} and ext not in img_exts:
        return ""
    if field_name == "video" and ext not in vid_exts:
        return ""
    if field_name == "audio" and ext not in aud_exts:
        return ""
    path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
    file.save(path)
    return f"uploads/{filename}"

def delete_upload(rel_path):
    if not rel_path:
        return
    try:
        if rel_path in (app.config.get("DEFAULT_AVATAR_PATH", ""), app.config.get("DEFAULT_COVER_PATH", "")):
            return
        abs_path = os.path.join(app.static_folder, rel_path)
        base = app.config["UPLOAD_FOLDER"]
        if os.path.commonpath([abs_path, base]) == base and os.path.exists(abs_path):
            os.remove(abs_path)
    except Exception:
        pass
def ensure_schema():
    try:
        pcols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('post')")).fetchall()}
        if "pinned_comment_id" not in pcols:
            db.session.execute(db.text("ALTER TABLE post ADD COLUMN pinned_comment_id INTEGER"))
        db.session.execute(db.text("CREATE INDEX IF NOT EXISTS idx_post_created ON post(created_at)"))
        ccols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('comment')")).fetchall()}
        if "pinned_reply_id" not in ccols:
            db.session.execute(db.text("ALTER TABLE comment ADD COLUMN pinned_reply_id INTEGER"))
        db.session.execute(db.text("CREATE INDEX IF NOT EXISTS idx_comment_post ON comment(post_id)"))
        db.session.execute(db.text("CREATE INDEX IF NOT EXISTS idx_comment_user ON comment(user_id)"))
        cols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('group')")).fetchall()}
        if "logo_path" not in cols:
            db.session.execute(db.text('ALTER TABLE "group" ADD COLUMN logo_path VARCHAR(255) DEFAULT ""'))
        if "default_can_view" not in cols:
            db.session.execute(db.text('ALTER TABLE "group" ADD COLUMN default_can_view INTEGER DEFAULT 1'))
        if "default_can_post" not in cols:
            db.session.execute(db.text('ALTER TABLE "group" ADD COLUMN default_can_post INTEGER DEFAULT 1'))
        if "default_can_comment" not in cols:
            db.session.execute(db.text('ALTER TABLE "group" ADD COLUMN default_can_comment INTEGER DEFAULT 1'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_group_post_created ON "group_post"(created_at)'))
        mcols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('group_member')")).fetchall()}
        if "can_view" not in mcols:
            db.session.execute(db.text("ALTER TABLE group_member ADD COLUMN can_view INTEGER DEFAULT 1"))
        if "can_post" not in mcols:
            db.session.execute(db.text("ALTER TABLE group_member ADD COLUMN can_post INTEGER DEFAULT 1"))
        if "can_comment" not in mcols:
            db.session.execute(db.text("ALTER TABLE group_member ADD COLUMN can_comment INTEGER DEFAULT 1"))
        db.session.execute(db.text("CREATE INDEX IF NOT EXISTS idx_group_member_gid_uid ON group_member(group_id, user_id)"))
        db.session.execute(db.text("CREATE INDEX IF NOT EXISTS idx_group_member_gid_status ON group_member(group_id, status)"))
        gpcols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('group_post')")).fetchall()}
        if "pinned_comment_id" not in gpcols:
            db.session.execute(db.text("ALTER TABLE group_post ADD COLUMN pinned_comment_id INTEGER"))
        msgcols = {row[1] for row in db.session.execute(db.text("PRAGMA table_info('message')")).fetchall()}
        if "is_deleted" not in msgcols:
            db.session.execute(db.text("ALTER TABLE message ADD COLUMN is_deleted INTEGER DEFAULT 0"))
        if "updated_at" not in msgcols:
            db.session.execute(db.text("ALTER TABLE message ADD COLUMN updated_at DATETIME"))
        if "reply_to" not in msgcols:
            db.session.execute(db.text("ALTER TABLE message ADD COLUMN reply_to INTEGER"))
        if "audio_path" not in msgcols:
            db.session.execute(db.text("ALTER TABLE message ADD COLUMN audio_path VARCHAR(255) DEFAULT ''"))
        if "audio_duration" not in msgcols:
            db.session.execute(db.text("ALTER TABLE message ADD COLUMN audio_duration INTEGER DEFAULT 0"))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_like_post ON "like"(post_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_like_post_user ON "like"(post_id, user_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_comment_like_cu ON "comment_like"(comment_id, user_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_comment_vote_cu ON "comment_vote"(comment_id, user_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_post_seen_up ON "post_seen"(user_id, post_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_group_post_like_gid ON "group_post_like"(group_post_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_group_post_comment_gid ON "group_post_comment"(group_post_id)'))
        db.session.execute(db.text('CREATE INDEX IF NOT EXISTS idx_block_bi ON "block"(blocker_id, blocked_id)'))
        db.session.commit()
    except Exception:
        db.session.rollback()
@app.before_request
def update_last_seen():
    if current_user.is_authenticated:
        current_user.last_seen = datetime.utcnow()
        db.session.commit()

@app.route("/")
def index():
    q = request.args.get("q", "")
    last_ids = session.get("last_index_ids", [])
    recent_ids = session.get("recent_index_ids", [])
    if current_user.is_authenticated:
        base = db.session.query(Post)
        blocked_ids = [row.blocked_id for row in Block.query.filter_by(blocker_id=current_user.id).all()]
        if blocked_ids:
            base = base.filter(~Post.user_id.in_(blocked_ids))
        unseen_q = (
            base.outerjoin(PostSeen, (PostSeen.post_id == Post.id) & (PostSeen.user_id == current_user.id))
            .filter(PostSeen.id.is_(None))
        )
        if last_ids:
            unseen_q = unseen_q.filter(~Post.id.in_(last_ids))
        unseen_q = unseen_q.filter(~Post.id.in_(recent_ids))
        unseen = unseen_q.order_by(db.func.random()).limit(12).all()
        exclude_ids = {p.id for p in unseen} | set(last_ids) | set(recent_ids)
        random_q = base.filter(~Post.id.in_(exclude_ids))
        random_fill = random_q.order_by(db.func.random()).limit(8).all()
        posts = unseen + random_fill
        if len(posts) == 0:
            posts = base.filter(~Post.id.in_(exclude_ids)).order_by(db.func.random()).limit(20).all()
    else:
        base = db.session.query(Post)
        random_q = base.filter(~Post.id.in_(last_ids)).filter(~Post.id.in_(recent_ids))
        posts = random_q.order_by(db.func.random()).limit(20).all()
        if len(posts) == 0:
            posts = base.filter(~Post.id.in_(set(last_ids) | set(recent_ids))).order_by(db.func.random()).limit(20).all()
    try:
        session["last_index_ids"] = [p.id for p in posts]
        merged_recent = list(dict.fromkeys(recent_ids + session["last_index_ids"]))
        if len(merged_recent) > 250:
            merged_recent = merged_recent[-250:]
        session["recent_index_ids"] = merged_recent
    except Exception:
        pass
    trending_query = db.session.query(Post).outerjoin(Like).group_by(Post.id)
    if current_user.is_authenticated:
        b_ids = [row.blocked_id for row in Block.query.filter_by(blocker_id=current_user.id).all()]
        if b_ids:
            trending_query = trending_query.filter(~Post.user_id.in_(b_ids))
    trending = trending_query.order_by(db.func.count(Like.id).desc()).limit(5).all()
    return render_template("index.html", posts=posts, trending=trending, q=q)

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        username = request.form.get("username", "").strip().lower()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not username or not email or not password:
            flash("All fields are required")
            return redirect(url_for("register"))
        if len(username) < 1 or len(username) > 16:
            flash("Username must be 1–16 characters")
            return redirect(url_for("register"))
        if len(password) < 6 or len(password) > 11:
            flash("Password must be 6–11 characters")
            return redirect(url_for("register"))
        if User.query.filter((User.username == username) | (User.email == email)).first():
            flash("Username or email already exists")
            return redirect(url_for("register"))
        user = User(username=username, email=email)
        user.set_password(password)
        user.cover_path = app.config.get("DEFAULT_COVER_PATH", "")
        user.avatar_path = app.config.get("DEFAULT_AVATAR_PATH", "")
        db.session.add(user)
        db.session.commit()
        login_user(user, remember=True)
        flash("Registered")
        return redirect(url_for("index"))
    return render_template("register.html", auth_page=True)

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form.get("username", "").strip().lower()
        password = request.form.get("password", "")
        user = User.query.filter_by(username=username).first()
        if not user or not user.check_password(password) or user.blocked:
            flash("Invalid credentials")
            return redirect(url_for("login"))
        login_user(user, remember=True)
        flash("Logged in")
        return redirect(url_for("index"))
    return render_template("login.html", auth_page=True)

@app.route("/logout")
@login_required
def logout():
    logout_user()
    flash("Logged out")
    return redirect(url_for("login"))

@app.route("/verify")
@login_required
def verify():
    current_user.email_verified = True
    db.session.commit()
    flash("Email verified")
    return redirect(url_for("index"))

@app.route("/u/<username>", methods=["GET", "POST"])
def profile(username):
    user = User.query.filter_by(username=username.lower()).first_or_404()
    if request.method == "POST" and current_user.is_authenticated and current_user.id == user.id:
        user.bio = request.form.get("bio", user.bio)
        user.links = request.form.get("links", user.links)
        avatar = save_file("avatar")
        cover = save_file("cover")
        if avatar:
            user.avatar_path = avatar
        if cover:
            user.cover_path = cover
        db.session.commit()
        flash("Profile updated")
        return redirect(url_for("profile", username=user.username))
    posts = Post.query.filter_by(user_id=user.id).order_by(Post.created_at.desc()).all()
    followers_count = db.session.query(followers).filter_by(following_id=user.id).count()
    following_count = db.session.query(followers).filter_by(follower_id=user.id).count()
    followers_users = (
        db.session.query(User)
        .join(followers, followers.c.follower_id == User.id)
        .filter(followers.c.following_id == user.id)
        .order_by(User.username.asc())
        .limit(50)
        .all()
    )
    following_users = (
        db.session.query(User)
        .join(followers, followers.c.following_id == User.id)
        .filter(followers.c.follower_id == user.id)
        .order_by(User.username.asc())
        .limit(50)
        .all()
    )
    is_following = False
    if current_user.is_authenticated:
        is_following = db.session.query(followers).filter_by(follower_id=current_user.id, following_id=user.id).first() is not None
    saved = SavedPost.query.filter_by(user_id=user.id).all()
    saved_posts = []
    if saved:
        ids = [s.post_id for s in saved]
        saved_posts = Post.query.filter(Post.id.in_(ids)).order_by(Post.created_at.desc()).all()
    return render_template(
        "profile.html",
        user=user,
        posts=posts,
        saved_posts=saved_posts,
        followers_count=followers_count,
        following_count=following_count,
        followers_users=followers_users,
        following_users=following_users,
        is_following=is_following,
        saved=saved,
    )

@app.route("/u/<username>/followers")
def followers_page(username):
    user = User.query.filter_by(username=username.lower()).first_or_404()
    q = request.args.get("q", "").strip().lower()
    query = (
        db.session.query(User)
        .join(followers, followers.c.follower_id == User.id)
        .filter(followers.c.following_id == user.id)
    )
    if q:
        query = query.filter(User.username.like(f"%{q}%"))
    users = query.order_by(User.username.asc()).limit(250).all()
    return render_template("follows.html", user=user, users=users, mode="followers", q=q)

@app.route("/u/<username>/following")
def following_page(username):
    user = User.query.filter_by(username=username.lower()).first_or_404()
    q = request.args.get("q", "").strip().lower()
    query = (
        db.session.query(User)
        .join(followers, followers.c.following_id == User.id)
        .filter(followers.c.follower_id == user.id)
    )
    if q:
        query = query.filter(User.username.like(f"%{q}%"))
    users = query.order_by(User.username.asc()).limit(250).all()
    return render_template("follows.html", user=user, users=users, mode="following", q=q)
@app.route("/post/create", methods=["POST"])
@login_required
def post_create():
    content = (request.form.get("content", "") or "").strip()
    if word_count(content) > 100:
        flash("Max 100 words")
        return redirect(url_for("index"))
    category = request.form.get("category", "")
    image_path = ""
    images = request.files.getlist("images")
    has_images = any(bool(f and f.filename) for f in images)
    has_video = bool(request.files.get("video") and request.files.get("video").filename)
    if not content and not has_images and not has_video:
        flash("Write something or add a photo/video")
        return redirect(url_for("index"))
    if images:
        first = images[0]
        if first and first.filename:
            filename = secure_filename(first.filename)
            path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
            first.save(path)
            image_path = f"uploads/{filename}"
    video_path = save_file("video")
    post = Post(user_id=current_user.id, content=content, image_path=image_path, video_path=video_path, category=category)
    db.session.add(post)
    db.session.commit()
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{post.id}"))
    db.session.commit()
    for f in images[1:] if images else []:
        if not f or not f.filename:
            continue
        filename = secure_filename(f.filename)
        path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        f.save(path)
        db.session.add(PostImage(post_id=post.id, path=f"uploads/{filename}"))
    db.session.commit()
    tags = extract_hashtags(content)
    for t in tags:
        h = Hashtag.query.filter_by(tag=t.lower()).first()
        if not h:
            h = Hashtag(tag=t.lower())
            db.session.add(h)
            db.session.commit()
        post.hashtags.append(h)
    db.session.commit()
    flash("Posted")
    return redirect(url_for("index"))

@app.route("/api/post/create", methods=["POST"])
@login_required
def api_post_create():
    content = request.form.get("content", "").strip()
    if word_count(content) > 100:
        return jsonify({"error": "words"}), 400
    if not content and not request.files.getlist("images") and not request.files.get("video"):
        return jsonify({"error": "empty"}), 400
    category = request.form.get("category", "")
    image_path = ""
    images = request.files.getlist("images")
    saved_images = []
    if images:
        for i, f in enumerate(images):
            if not f or not f.filename:
                continue
            filename = secure_filename(f.filename)
            path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
            f.save(path)
            rel = f"uploads/{filename}"
            if i == 0:
                image_path = rel
            saved_images.append(rel)
    video_path = save_file("video")
    post = Post(user_id=current_user.id, content=content, image_path=image_path, video_path=video_path, category=category)
    db.session.add(post)
    db.session.commit()
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{post.id}"))
    db.session.commit()
    for pth in saved_images:
        db.session.add(PostImage(post_id=post.id, path=pth))
    db.session.commit()
    tags = extract_hashtags(content)
    for t in tags:
        h = Hashtag.query.filter_by(tag=t.lower()).first()
        if not h:
            h = Hashtag(tag=t.lower())
            db.session.add(h)
            db.session.commit()
        post.hashtags.append(h)
    db.session.commit()
    return jsonify({
        "ok": True,
        "post": {
            "id": post.id,
            "user": current_user.username,
            "avatar": current_user.avatar_path,
            "time": post.created_at.isoformat(),
            "content": post.content,
            "image": post.image_path,
            "images": saved_images,
            "video": post.video_path,
            "likes": 0,
            "comments": []
        }
    })

@app.route("/api/post/<int:post_id>/like", methods=["POST"])
@login_required
def like_post(post_id):
    post = Post.query.get_or_404(post_id)
    existing = Like.query.filter_by(post_id=post_id, user_id=current_user.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        liked = False
    else:
        like = Like(post_id=post_id, user_id=current_user.id)
        db.session.add(like)
        if post.user_id != current_user.id:
            db.session.add(Notification(user_id=post.user_id, type="like", data=f"{current_user.username}:{post_id}"))
        db.session.commit()
        liked = True
    count = Like.query.filter_by(post_id=post_id).count()
    return jsonify({"liked": liked, "count": count})

@app.route("/api/post/<int:post_id>/comment", methods=["POST"])
@login_required
def comment_post(post_id):
    content = request.form.get("content", "").strip()
    if not content:
        return jsonify({"error": "empty"}), 400
    c = Comment(post_id=post_id, user_id=current_user.id, content=content)
    db.session.add(c)
    p = Post.query.get_or_404(post_id)
    if p.user_id != current_user.id:
        db.session.add(Notification(user_id=p.user_id, type="comment", data=f"{current_user.username}:{post_id}"))
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{post_id}"))
    db.session.commit()
    return jsonify({"ok": True, "id": c.id, "content": c.content, "user": current_user.username})

@app.route("/api/comment/<int:comment_id>/delete", methods=["POST"])
@login_required
def comment_delete(comment_id):
    c = Comment.query.get_or_404(comment_id)
    p = Post.query.get_or_404(c.post_id)
    if c.user_id != current_user.id and p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    db.session.delete(c)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/comment/<int:comment_id>/edit", methods=["POST"])
@login_required
def comment_edit(comment_id):
    c = Comment.query.get_or_404(comment_id)
    if c.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    content = request.form.get("content", "").strip()
    if not content:
        return jsonify({"error": "empty"}), 400
    c.content = content
    c.created_at = datetime.utcnow()
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{c.post_id}"))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/comment/<int:comment_id>/pin", methods=["POST"])
@login_required
def comment_pin(comment_id):
    c = Comment.query.get_or_404(comment_id)
    p = Post.query.get_or_404(c.post_id)
    if p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    if p.pinned_comment_id == c.id:
        p.pinned_comment_id = None
    else:
        p.pinned_comment_id = c.id
    db.session.commit()
    return jsonify({"ok": True, "pinned_id": p.pinned_comment_id or 0})

@app.route("/api/comment/<int:comment_id>/reply", methods=["POST"])
@login_required
def comment_reply(comment_id):
    c = Comment.query.get_or_404(comment_id)
    content = request.form.get("content", "").strip()
    if not content:
        return jsonify({"error": "empty"}), 400
    r = CommentReply(comment_id=comment_id, user_id=current_user.id, content=content)
    db.session.add(r)
    db.session.commit()
    return jsonify({"ok": True, "id": r.id, "content": r.content, "user": current_user.username})

@app.route("/api/comment_reply/<int:reply_id>/pin", methods=["POST"])
@login_required
def comment_reply_pin(reply_id):
    r = CommentReply.query.get_or_404(reply_id)
    c = Comment.query.get_or_404(r.comment_id)
    p = Post.query.get_or_404(c.post_id)
    if p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    if getattr(c, "pinned_reply_id", None) == r.id:
        c.pinned_reply_id = None
    else:
        c.pinned_reply_id = r.id
    db.session.commit()
    return jsonify({"ok": True, "pinned_id": c.pinned_reply_id or 0})
@app.route("/api/comment_reply/<int:reply_id>/delete", methods=["POST"])
@login_required
def comment_reply_delete(reply_id):
    r = CommentReply.query.get_or_404(reply_id)
    c = Comment.query.get_or_404(r.comment_id)
    p = Post.query.get_or_404(c.post_id)
    if r.user_id != current_user.id and p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    db.session.delete(r)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/comment/<int:comment_id>/like", methods=["POST"])
@login_required
def comment_like(comment_id):
    c = Comment.query.get_or_404(comment_id)
    existing = CommentLike.query.filter_by(comment_id=comment_id, user_id=current_user.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        liked = False
    else:
        db.session.add(CommentLike(comment_id=comment_id, user_id=current_user.id))
        if c.user_id != current_user.id:
            db.session.add(Notification(user_id=c.user_id, type="comment_like", data=f"{current_user.username}:{c.post_id}"))
        db.session.commit()
        liked = True
    count = CommentLike.query.filter_by(comment_id=comment_id).count()
    return jsonify({"liked": liked, "count": count})

@app.route("/api/group_post/<int:post_id>/like", methods=["POST"])
@login_required
def group_like_post(post_id):
    gp = GroupPost.query.get_or_404(post_id)
    g = Group.query.get_or_404(gp.group_id)
    if g.is_private and current_user.id != g.owner_id:
        m = GroupMember.query.filter_by(group_id=g.id, user_id=current_user.id, status="accepted").first()
        if not m or not getattr(m, "can_view", True):
            return jsonify({"error": "forbidden"}), 403
    existing = GroupPostLike.query.filter_by(group_post_id=post_id, user_id=current_user.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        liked = False
    else:
        db.session.add(GroupPostLike(group_post_id=post_id, user_id=current_user.id))
        db.session.commit()
        liked = True
    count = GroupPostLike.query.filter_by(group_post_id=post_id).count()
    return jsonify({"liked": liked, "count": count})

@app.route("/api/group_post/<int:post_id>/comment", methods=["POST"])
@login_required
def group_comment_post(post_id):
    gp = GroupPost.query.get_or_404(post_id)
    g = Group.query.get_or_404(gp.group_id)
    if current_user.id != g.owner_id:
        m = GroupMember.query.filter_by(group_id=g.id, user_id=current_user.id, status="accepted").first()
        if not m or not getattr(m, "can_comment", True):
            return jsonify({"error": "forbidden"}), 403
    content = request.form.get("content", "").strip()
    if not content:
        return jsonify({"error": "empty"}), 400
    c = GroupPostComment(group_post_id=post_id, user_id=current_user.id, content=content[:300])
    db.session.add(c)
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{post_id}"))
    db.session.commit()
    return jsonify({"ok": True, "id": c.id, "content": c.content, "user": current_user.username})

@app.route("/api/group_comment/<int:comment_id>/delete", methods=["POST"])
@login_required
def group_comment_delete(comment_id):
    c = GroupPostComment.query.get_or_404(comment_id)
    gp = GroupPost.query.get_or_404(c.group_post_id)
    g = Group.query.get_or_404(gp.group_id)
    if c.user_id != current_user.id and gp.user_id != current_user.id and g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    db.session.delete(c)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/users/suggest")
@login_required
def users_suggest():
    q = request.args.get("q", "").strip().lower()
    if not q:
        return jsonify({"users": []})
    users = User.query.filter(User.username.like(f"%{q}%")).order_by(User.username.asc()).limit(8).all()
    return jsonify({"users": [u.username for u in users]})

@app.route("/group_post/<int:post_id>/edit", methods=["POST"])
@login_required
def group_edit_post(post_id):
    p = GroupPost.query.get_or_404(post_id)
    g = Group.query.get_or_404(p.group_id)
    if p.user_id != current_user.id and g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    content = request.form.get("content", "").strip()
    if not content:
        return jsonify({"error": "empty"}), 400
    if word_count(content) > 100:
        return jsonify({"error": "words"}), 400
    p.content = content
    for uname in extract_mentions(content):
        u = User.query.filter_by(username=uname.lower()).first()
        if u and u.id != current_user.id:
            db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{p.id}"))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/group_comment/<int:comment_id>/pin", methods=["POST"])
@login_required
def group_comment_pin(comment_id):
    c = GroupPostComment.query.get_or_404(comment_id)
    gp = GroupPost.query.get_or_404(c.group_post_id)
    g = Group.query.get_or_404(gp.group_id)
    if gp.user_id != current_user.id and g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    if gp.pinned_comment_id == c.id:
        gp.pinned_comment_id = None
    else:
        gp.pinned_comment_id = c.id
    db.session.commit()
    return jsonify({"ok": True, "pinned_id": gp.pinned_comment_id or 0})
@app.route("/group_post/<int:post_id>/delete", methods=["POST"])
@login_required
def group_delete_post(post_id):
    p = GroupPost.query.get_or_404(post_id)
    g = Group.query.get_or_404(p.group_id)
    if p.user_id != current_user.id and g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    db.session.delete(p)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/comment/<int:comment_id>/vote", methods=["POST"])
@login_required
def comment_vote(comment_id):
    c = Comment.query.get_or_404(comment_id)
    existing = CommentVote.query.filter_by(comment_id=comment_id, user_id=current_user.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        voted = False
    else:
        db.session.add(CommentVote(comment_id=comment_id, user_id=current_user.id))
        db.session.commit()
        voted = True
    count = CommentVote.query.filter_by(comment_id=comment_id).count()
    return jsonify({"voted": voted, "count": count})
@app.route("/api/post/<int:post_id>/save", methods=["POST"])
@login_required
def save_post(post_id):
    existing = SavedPost.query.filter_by(post_id=post_id, user_id=current_user.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        saved = False
    else:
        s = SavedPost(post_id=post_id, user_id=current_user.id)
        db.session.add(s)
        db.session.commit()
        saved = True
    return jsonify({"saved": saved})

@app.route("/post/<int:post_id>/delete", methods=["POST"])
@login_required
def delete_post(post_id):
    p = Post.query.get_or_404(post_id)
    if p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    db.session.delete(p)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/post/<int:post_id>/edit", methods=["POST"])
@login_required
def edit_post(post_id):
    p = Post.query.get_or_404(post_id)
    if p.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    new_content = request.form.get("content", p.content).strip()
    if word_count(new_content) > 100:
        return jsonify({"error": "words"}), 400
    p.content = new_content
    p.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/post/<int:post_id>/report", methods=["POST"])
@login_required
def report_post(post_id):
    p = Post.query.get_or_404(post_id)
    admin = User.query.filter_by(is_admin=True).first()
    target_user_id = admin.id if admin else p.user_id
    db.session.add(Notification(user_id=target_user_id, type="post_report", data=str(post_id)))
    db.session.commit()
    return jsonify({"ok": True})
@app.route("/api/post/<int:post_id>/block", methods=["POST"])
@login_required
def block_from_post(post_id):
    p = Post.query.get_or_404(post_id)
    if p.user_id == current_user.id:
        return jsonify({"error": "self"}), 400
    existing = Block.query.filter_by(blocker_id=current_user.id, blocked_id=p.user_id).first()
    if existing:
        u = User.query.get(p.user_id)
        return jsonify({"ok": True, "blocked": True, "user": (u.username if u else "")})
    db.session.add(Block(blocker_id=current_user.id, blocked_id=p.user_id))
    db.session.commit()
    u = User.query.get(p.user_id)
    return jsonify({"ok": True, "blocked": True, "user": (u.username if u else "")})
@app.route("/follow/<username>", methods=["POST"])
@login_required
def follow(username):
    user = User.query.filter_by(username=username.lower()).first_or_404()
    link = db.session.query(followers).filter_by(follower_id=current_user.id, following_id=user.id).first()
    if link:
        return jsonify({"error": "already"}), 400
    db.session.execute(followers.insert().values(follower_id=current_user.id, following_id=user.id, created_at=datetime.utcnow()))
    db.session.add(Notification(user_id=user.id, type="follow", data=current_user.username))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/unfollow/<username>", methods=["POST"])
@login_required
def unfollow(username):
    user = User.query.filter_by(username=username.lower()).first_or_404()
    db.session.execute(
        followers.delete().where(
            (followers.c.follower_id == current_user.id) & (followers.c.following_id == user.id)
        )
    )
    db.session.commit()
    db.session.add(Notification(user_id=user.id, type="unfollow", data=current_user.username))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/notifications")
@login_required
def notifications_page():
    important = ["follow", "unfollow", "like", "comment", "comment_like", "mention", "call"]
    items = (
        Notification.query.filter(Notification.user_id == current_user.id, Notification.type.in_(important))
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    mentions = Notification.query.filter_by(user_id=current_user.id, type="mention").order_by(Notification.created_at.desc()).limit(50).all()
    mentions_unread_count = Notification.query.filter_by(user_id=current_user.id, type="mention", is_read=False).count()
    # pending requests for groups owned by current user
    owned_groups = Group.query.filter_by(owner_id=current_user.id).all()
    owned_ids = [g.id for g in owned_groups]
    requests = GroupMember.query.filter(GroupMember.group_id.in_(owned_ids), GroupMember.status == "pending").order_by(GroupMember.created_at.desc()).limit(100).all() if owned_ids else []
    follow_requests = Notification.query.filter_by(user_id=current_user.id, type="follow", is_read=False).order_by(Notification.created_at.desc()).limit(100).all()
    requests_count = len(requests) + len(follow_requests)
    users = {m.user_id: User.query.get(m.user_id) for m in requests}
    groups = {g.id: g for g in owned_groups}
    return render_template("notifications.html", items=items, mentions=mentions, requests=requests, users=users, groups=groups, mentions_unread_count=mentions_unread_count, requests_count=requests_count, follow_requests=follow_requests)

@app.route("/api/notifications/unread_count")
@login_required
def notifications_unread_count():
    important = ["follow", "unfollow", "like", "comment", "comment_like", "mention", "call"]
    count = Notification.query.filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,  # noqa: E712
        Notification.type.in_(important),
    ).count()
    owned_ids = [g.id for g in Group.query.filter_by(owner_id=current_user.id).all()]
    req_count = GroupMember.query.filter(GroupMember.group_id.in_(owned_ids), GroupMember.status == "pending").count() if owned_ids else 0
    follow_req = Notification.query.filter_by(user_id=current_user.id, type="follow", is_read=False).count()
    return jsonify({"count": count + req_count + follow_req})

@app.route("/api/notifications/mark_all_read", methods=["POST"])
@login_required
def notifications_mark_all_read():
    Notification.query.filter_by(user_id=current_user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/notifications/<int:notif_id>/read", methods=["POST"])
@login_required
def notifications_mark_one_read(notif_id):
    n = Notification.query.get_or_404(notif_id)
    if n.user_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    n.is_read = True
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/notifications/follow_back/<username>/<int:notif_id>", methods=["POST"])
@login_required
def notifications_follow_back(username, notif_id):
    n = Notification.query.get_or_404(notif_id)
    if n.user_id != current_user.id or n.type != "follow" or (n.data or "").lower() != username.lower():
        return jsonify({"error": "forbidden"}), 403
    user = User.query.filter_by(username=username.lower()).first_or_404()
    link = db.session.query(followers).filter_by(follower_id=current_user.id, following_id=user.id).first()
    if not link:
        db.session.execute(followers.insert().values(follower_id=current_user.id, following_id=user.id, created_at=datetime.utcnow()))
    n.is_read = True
    db.session.commit()
    return redirect(url_for("notifications_page"))

@app.route("/api/group_request/<int:member_id>/approve", methods=["POST"])
@login_required
def api_group_request_approve(member_id):
    m = GroupMember.query.get_or_404(member_id)
    g = Group.query.get_or_404(m.group_id)
    if g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    m.status = "accepted"
    m.can_view = getattr(g, "default_can_view", True)
    m.can_post = getattr(g, "default_can_post", True)
    m.can_comment = getattr(g, "default_can_comment", True)
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/group_request/<int:member_id>/reject", methods=["POST"])
@login_required
def api_group_request_reject(member_id):
    m = GroupMember.query.get_or_404(member_id)
    g = Group.query.get_or_404(m.group_id)
    if g.owner_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    m.status = "rejected"
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/search")
def search():
    q = request.args.get("q", "").strip().lower()
    users = []
    posts = []
    groups = []
    if q:
        users = User.query.filter(User.username.like(f"%{q}%")).limit(10).all()
        posts = Post.query.filter(Post.content.like(f"%{q}%")).limit(10).all()
        groups = Group.query.filter(Group.name.like(f"%{q}%")).limit(10).all()
    return render_template("search.html", q=q, users=users, posts=posts, groups=groups)

@app.route("/messages")
@login_required
def messages_home():
    peer_users = (
        db.session.query(User)
        .filter(User.id != current_user.id)
        .limit(50)
        .all()
    )
    peer_data = []
    for u in peer_users:
        last = (
            db.session.query(Message)
            .filter(
                or_(
                    and_(Message.sender_id == current_user.id, Message.receiver_id == u.id),
                    and_(Message.sender_id == u.id, Message.receiver_id == current_user.id),
                )
            )
            .order_by(Message.created_at.desc())
            .first()
        )
        last_text = ""
        last_time_str = ""
        last_dt = None
        if last:
            last_dt = last.created_at
            if getattr(last, "is_deleted", False):
                last_text = "Deleted"
            elif last.image_path:
                last_text = "Photo"
            elif getattr(last, "audio_path", ""):
                last_text = "Voice note"
            else:
                last_text = (last.content or "")[:40]
            last_time_str = last.created_at.strftime("%I:%M %p")
        peer_data.append(
            {
                "username": u.username,
                "avatar": u.avatar_path,
                "last": last_text,
                "time": last_time_str,
                "last_dt": last_dt,
                "unread": False,
            }
        )
    following_ids = [fid for (fid,) in db.session.query(followers.c.following_id).filter_by(follower_id=current_user.id).all()]
    follower_ids = [fid for (fid,) in db.session.query(followers.c.follower_id).filter_by(following_id=current_user.id).all()]
    mutual_ids = set(following_ids) & set(follower_ids)
    if current_user.id in mutual_ids:
        mutual_ids.remove(current_user.id)
    friends = []
    if mutual_ids:
        friends = (
            db.session.query(User)
            .filter(User.id.in_(list(mutual_ids)))
            .limit(50)
            .all()
        )
    unread_senders = set(
        d for (d,) in db.session.query(Notification.data)
        .filter_by(user_id=current_user.id, type="message", is_read=False)
        .distinct()
        .all()
    )
    for p in peer_data:
        p["unread"] = (p["username"].lower() in {u.lower() for u in unread_senders})
    peer_data.sort(
        key=lambda x: (
            1 if x.get("unread") else 0,
            x.get("last_dt") or datetime.min,
        ),
        reverse=True,
    )
    peers = [{"username": p["username"], "last": p["last"], "time": p["time"], "avatar": p["avatar"]} for p in peer_data]
    def friend_key(u):
        last = (
            db.session.query(Message)
            .filter(
                or_(
                    and_(Message.sender_id == current_user.id, Message.receiver_id == u.id),
                    and_(Message.sender_id == u.id, Message.receiver_id == current_user.id),
                )
            )
            .order_by(Message.created_at.desc())
            .first()
        )
        last_dt = last.created_at if last else datetime.min
        unread = u.username.lower() in {s.lower() for s in unread_senders}
        return (1 if unread else 0, last_dt)
    friends = sorted(friends, key=friend_key, reverse=True)
    return render_template("chat.html", peers=peers, friends=friends, unread_senders=unread_senders)

@app.route("/api/messages/send", methods=["POST"])
@login_required
def message_send():
    to_username = request.form.get("to", "").strip().lower()
    peer = User.query.filter_by(username=to_username).first()
    if not peer:
        return jsonify({"error": "user"}), 404
    content = request.form.get("content", "") or ""
    words = re.findall(r"\S+", content)
    if len(words) > 80:
        return jsonify({"error": "max_words", "max": 80}), 400
    reply_to_raw = request.form.get("reply_to", "")
    reply_to = None
    if reply_to_raw and reply_to_raw.isdigit():
        ref = Message.query.get(int(reply_to_raw))
        if ref and ((ref.sender_id == current_user.id and ref.receiver_id == peer.id) or (ref.sender_id == peer.id and ref.receiver_id == current_user.id)):
            reply_to = ref.id
    image_path = save_file("image")
    audio_path = save_file("audio")
    if not audio_path:
        audio_b64 = request.form.get("audio_b64", "")
        audio_ext = (request.form.get("audio_ext", "webm") or "webm").lower()
        if audio_b64:
            try:
                safe_ext = "webm" if audio_ext not in {"webm", "ogg", "mp4", "wav"} else audio_ext
                b64 = audio_b64.split(",")[-1]
                raw = base64.b64decode(b64)
                fname = f"voice_{int(datetime.utcnow().timestamp())}.{safe_ext}"
                path = os.path.join(app.config["UPLOAD_FOLDER"], secure_filename(fname))
                with open(path, "wb") as f:
                    f.write(raw)
                audio_path = f"uploads/{secure_filename(fname)}"
            except Exception:
                audio_path = ""
    dur_raw = request.form.get("audio_duration", "0")
    try:
        audio_duration = max(0, min(30, int(dur_raw)))
    except Exception:
        audio_duration = 0
    if (not content.strip()) and (not image_path) and (not audio_path):
        return jsonify({"error": "empty"}), 400
    m = Message(sender_id=current_user.id, receiver_id=peer.id, content=content, image_path=image_path, audio_path=audio_path, audio_duration=audio_duration, reply_to=reply_to)
    db.session.add(m)
    db.session.add(Notification(user_id=peer.id, type="message", data=current_user.username))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/messages/<int:msg_id>/edit", methods=["POST"])
@login_required
def message_edit(msg_id):
    m = Message.query.get_or_404(msg_id)
    if m.sender_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    if getattr(m, "is_deleted", False):
        return jsonify({"error": "deleted"}), 400
    new_content = request.form.get("content", "") or ""
    words = re.findall(r"\S+", new_content)
    if len(words) > 80:
        return jsonify({"error": "max_words", "max": 80}), 400
    m.content = new_content
    m.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/messages/<int:msg_id>/delete", methods=["POST"])
@login_required
def message_delete(msg_id):
    m = Message.query.get_or_404(msg_id)
    if m.sender_id != current_user.id:
        return jsonify({"error": "forbidden"}), 403
    m.is_deleted = True
    m.content = ""
    m.image_path = ""
    m.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/messages/unread_senders_count")
@login_required
def unread_senders_count():
    senders = (
        db.session.query(Notification.data)
        .filter_by(user_id=current_user.id, type="message", is_read=False)
        .distinct()
        .all()
    )
    return jsonify({"count": len(senders)})

@app.route("/api/post/<int:post_id>/seen", methods=["POST"])
@login_required
def api_post_seen(post_id):
    p = Post.query.get(post_id)
    if not p:
        return jsonify({"ok": False}), 404
    existing = PostSeen.query.filter_by(post_id=post_id, user_id=current_user.id).first()
    if existing:
        return jsonify({"ok": True})
    db.session.add(PostSeen(post_id=post_id, user_id=current_user.id))
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/messages/unread_senders")
@login_required
def unread_senders_list():
    rows = (
        Notification.query.filter_by(user_id=current_user.id, type="message", is_read=False)
        .order_by(Notification.created_at.desc())
        .all()
    )
    seen = set()
    ordered = []
    for n in rows:
        u = (n.data or "").lower()
        if not u or u in seen:
            continue
        seen.add(u)
        ordered.append(u)
    return jsonify({"senders": ordered})

@app.route("/settings", methods=["GET", "POST"])
@login_required
def settings_page():
    if request.method == "POST":
        action = request.form.get("action", "")
        if action == "logout":
            return redirect(url_for("logout"))
        if action == "delete_account":
            uid = current_user.id
            posts = Post.query.filter_by(user_id=uid).all()
            for p in posts:
                delete_upload(p.image_path)
                delete_upload(p.video_path)
                for im in p.images:
                    delete_upload(im.path)
                db.session.delete(p)
            post_ids = [p.id for p in posts]
            if post_ids:
                PostSeen.query.filter(PostSeen.post_id.in_(post_ids)).delete(synchronize_session=False)
            msgs = Message.query.filter((Message.sender_id == uid) | (Message.receiver_id == uid)).all()
            for m in msgs:
                delete_upload(m.image_path)
                delete_upload(m.audio_path)
            Message.query.filter((Message.sender_id == uid) | (Message.receiver_id == uid)).delete(synchronize_session=False)
            CommentReply.query.filter_by(user_id=uid).delete(synchronize_session=False)
            CommentLike.query.filter_by(user_id=uid).delete(synchronize_session=False)
            CommentVote.query.filter_by(user_id=uid).delete(synchronize_session=False)
            Comment.query.filter_by(user_id=uid).delete(synchronize_session=False)
            Like.query.filter_by(user_id=uid).delete(synchronize_session=False)
            SavedPost.query.filter_by(user_id=uid).delete(synchronize_session=False)
            GroupPostComment.query.filter_by(user_id=uid).delete(synchronize_session=False)
            GroupPostLike.query.filter_by(user_id=uid).delete(synchronize_session=False)
            for gp in GroupPost.query.filter_by(user_id=uid).all():
                delete_upload(gp.image_path)
                delete_upload(gp.video_path)
                db.session.delete(gp)
            ReelLike.query.filter_by(user_id=uid).delete(synchronize_session=False)
            for r in Reel.query.filter_by(user_id=uid).all():
                delete_upload(r.video_path)
                db.session.delete(r)
            Notification.query.filter_by(user_id=uid).delete(synchronize_session=False)
            try:
                db.session.execute(
                    db.delete(followers).where(
                        or_(followers.c.follower_id == uid, followers.c.following_id == uid)
                    )
                )
            except Exception:
                pass
            for g in Group.query.filter_by(owner_id=uid).all():
                delete_upload(g.logo_path)
                db.session.delete(g)
            GroupMember.query.filter_by(user_id=uid).delete(synchronize_session=False)
            delete_upload(current_user.avatar_path)
            delete_upload(current_user.cover_path)
            u = User.query.get(uid)
            logout_user()
            db.session.delete(u)
            db.session.commit()
            flash("Account deleted")
            return redirect(url_for("register"))
        if action == "update_account":
            new_username = request.form.get("username", "").strip().lower()
            new_email = request.form.get("email", "").strip().lower()
            if new_username:
                if len(new_username) < 1 or len(new_username) > 16:
                    flash("Username must be 1–16 characters")
                    return redirect(url_for("settings_page"))
            if new_username and new_username != current_user.username:
                if User.query.filter_by(username=new_username).first():
                    flash("Username already taken")
                    return redirect(url_for("settings_page"))
                current_user.username = new_username
            if new_email and new_email != current_user.email:
                if User.query.filter_by(email=new_email).first():
                    flash("Email already in use")
                    return redirect(url_for("settings_page"))
                current_user.email = new_email
            db.session.commit()
            flash("Account updated")
            return redirect(url_for("settings_page"))
        if action == "change_password":
            current = request.form.get("current_password", "")
            new = request.form.get("new_password", "")
            if not current_user.check_password(current):
                flash("Current password incorrect")
                return redirect(url_for("settings_page"))
            if not new or len(new) < 6 or len(new) > 11:
                flash("New password must be 6–11 characters")
                return redirect(url_for("settings_page"))
            current_user.set_password(new)
            db.session.commit()
            flash("Password changed")
            return redirect(url_for("settings_page"))
        if action == "clear_likes":
            Like.query.filter_by(user_id=current_user.id).delete()
            db.session.commit()
            flash("All likes removed")
            return redirect(url_for("settings_page") + "?section=liked")
        if action == "clear_saved":
            SavedPost.query.filter_by(user_id=current_user.id).delete()
            db.session.commit()
            flash("All saved posts removed")
            return redirect(url_for("settings_page") + "?section=saved")
        if action == "unblock_user":
            uid = int(request.form.get("user_id", "0") or "0")
            if uid and uid != current_user.id:
                Block.query.filter_by(blocker_id=current_user.id, blocked_id=uid).delete()
                db.session.commit()
                flash("User unblocked")
            return redirect(url_for("settings_page") + "?section=blocked")
        if action == "unblock_all":
            Block.query.filter_by(blocker_id=current_user.id).delete()
            db.session.commit()
            flash("All users unblocked")
            return redirect(url_for("settings_page") + "?section=blocked")
    blocked_ids = [row.blocked_id for row in Block.query.filter_by(blocker_id=current_user.id).all()]
    lp_q = (
        db.session.query(Post)
        .join(Like, Like.post_id == Post.id)
        .filter(Like.user_id == current_user.id)
    )
    if blocked_ids:
        lp_q = lp_q.filter(~Post.user_id.in_(blocked_ids))
    liked_posts = lp_q.order_by(Post.created_at.desc()).limit(100).all()
    sp_q = (
        db.session.query(Post)
        .join(SavedPost, SavedPost.post_id == Post.id)
        .filter(SavedPost.user_id == current_user.id)
    )
    if blocked_ids:
        sp_q = sp_q.filter(~Post.user_id.in_(blocked_ids))
    saved_posts = sp_q.order_by(Post.created_at.desc()).limit(100).all()
    blocks = Block.query.filter_by(blocker_id=current_user.id).all()
    blocked_ids = [b.blocked_id for b in blocks]
    blocked_users = User.query.filter(User.id.in_(blocked_ids)).order_by(User.username.asc()).limit(250).all() if blocked_ids else []
    return render_template("settings.html", liked_posts=liked_posts, saved_posts=saved_posts, blocked_users=blocked_users)

@app.route("/api/notifications/mark_messages_read", methods=["POST"])
@login_required
def mark_messages_read():
    sender = request.form.get("with", "").strip().lower()
    if not sender:
        return jsonify({"ok": True})
    Notification.query.filter_by(user_id=current_user.id, type="message", is_read=False, data=sender).update({"is_read": True})
    db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/messages/fetch")
@login_required
def message_fetch():
    with_username = request.args.get("with", "").strip().lower()
    peer = User.query.filter_by(username=with_username).first()
    if not peer:
        return jsonify({"messages": []})
    items = (
        Message.query.filter(
            ((Message.sender_id == current_user.id) & (Message.receiver_id == peer.id))
            | ((Message.sender_id == peer.id) & (Message.receiver_id == current_user.id))
        )
        .order_by(Message.created_at.asc())
        .limit(200)
        .all()
    )
    reply_ids = [m.reply_to for m in items if getattr(m, "reply_to", None)]
    replies = {r.id: r for r in (Message.query.filter(Message.id.in_(reply_ids)).all() if reply_ids else [])}
    data = []
    for m in items:
        d = {
            "id": m.id,
            "from": (m.sender_id == current_user.id),
            "content": m.content,
            "image": m.image_path,
            "audio": getattr(m, "audio_path", ""),
            "audio_dur": int(getattr(m, "audio_duration", 0) or 0),
            "time": m.created_at.isoformat(),
            "deleted": bool(getattr(m, "is_deleted", False)),
            "edited": bool(getattr(m, "updated_at", None)),
        }
        if getattr(m, "reply_to", None):
            ref = replies.get(m.reply_to)
            if ref:
                d["reply"] = {
                    "id": ref.id,
                    "from": (ref.sender_id == current_user.id),
                    "content": ref.content,
                    "image": bool(ref.image_path),
                }
        data.append(d)
    return jsonify({"messages": data})

@app.route("/api/rtc/create", methods=["POST"])
@login_required
def rtc_create():
    with_username = request.form.get("with", "").strip().lower()
    peer = User.query.filter_by(username=with_username).first()
    if not peer or peer.id == current_user.id:
        return jsonify({"error": "user"}), 404
    call_id = os.urandom(16).hex()
    rtc_sessions[call_id] = {
        "a": current_user.username,
        "b": peer.username,
        "signals": {current_user.username: [], peer.username: []},
        "pending": {current_user.username: None, peer.username: None},
        "accepted": {current_user.username: False, peer.username: False},
        "ended": False,
    }
    try:
        db.session.add(Notification(user_id=peer.id, type="call", data=current_user.username))
        db.session.commit()
    except Exception:
        db.session.rollback()
    return jsonify({"call_id": call_id})

@app.route("/api/rtc/send", methods=["POST"])
@login_required
def rtc_send():
    req = request.get_json(silent=True) or request.form
    call_id = req.get("call_id", "")
    to_username = (req.get("to", "") or "").strip().lower()
    typ = req.get("type", "")
    payload_raw = req.get("payload", "")
    payload = {}
    try:
        import json
        if isinstance(payload_raw, (dict, list)):
            payload = payload_raw
        elif isinstance(payload_raw, str) and payload_raw:
            payload = json.loads(payload_raw)
    except Exception:
        payload = {}
    sess = rtc_sessions.get(call_id)
    if not sess:
        return jsonify({"error": "session"}), 404
    if current_user.username not in [sess["a"], sess["b"]]:
        return jsonify({"error": "forbidden"}), 403
    if to_username not in [sess["a"], sess["b"]]:
        return jsonify({"error": "user"}), 404
    # keep last offer sticky until answered
    if typ == "offer":
        sess["pending"][to_username] = {"from": current_user.username, "payload": payload}
        sess["signals"][to_username].append({"from": current_user.username, "type": "offer", "payload": payload})
    elif typ == "answer":
        # mark that the receiver accepted; clear pending for sender side
        sess["accepted"][current_user.username] = True
        other = sess["a"] if current_user.username == sess["b"] else sess["b"]
        sess["pending"][other] = None
        sess["signals"][to_username].append({"from": current_user.username, "type": "answer", "payload": payload})
    elif typ == "candidate":
        sess["signals"][to_username].append({"from": current_user.username, "type": "candidate", "payload": payload})
    else:
        sess["signals"][to_username].append({"from": current_user.username, "type": typ, "payload": payload})
    return jsonify({"ok": True})

@app.route("/api/rtc/recv")
@login_required
def rtc_recv():
    call_id = request.args.get("call_id", "")
    sess = rtc_sessions.get(call_id)
    if not sess:
        for cid, s in rtc_sessions.items():
            if current_user.username in [s.get("a"), s.get("b")]:
                has_queue = bool(s["signals"].get(current_user.username))
                has_pending = bool(s.get("pending", {}).get(current_user.username))
                if has_queue or (has_pending and not s.get("ended", False)):
                    call_id = cid
                    sess = s
                    break
    if not sess:
        return jsonify({"signals": [], "ended": True})
    uname = current_user.username
    signals = list(sess["signals"].get(uname, []))
    # if no queued signals, but there is a sticky pending offer for this user, serve it without clearing pending
    if not signals and not sess.get("ended", False):
        pend = (sess.get("pending") or {}).get(uname)
        if pend:
            signals = [{"from": pend["from"], "type": "offer", "payload": pend["payload"]}]
    # clear queue after read
    sess["signals"][uname] = []
    other = sess["a"] if uname == sess["b"] else sess["b"]
    return jsonify({"signals": signals, "ended": sess.get("ended", False), "call_id": call_id, "peer": other})

@app.route("/api/rtc/end", methods=["POST"])
@login_required
def rtc_end():
    req = request.get_json(silent=True) or request.form or {}
    call_id = req.get("call_id", "")
    sess = rtc_sessions.get(call_id)
    if sess:
        sess["ended"] = True
    return jsonify({"ok": True})

@app.route("/api/rtc/ice")
@login_required
def rtc_ice():
    import json
    raw = os.environ.get("PALHUB_ICE_SERVERS", "").strip()
    servers = []
    try:
        if raw:
            servers = json.loads(raw)
    except Exception:
        servers = []
    return jsonify({"iceServers": servers})

@app.route("/groups", methods=["GET", "POST"])
@login_required
def groups_page():
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        description = request.form.get("description", "").strip()
        is_private = request.form.get("is_private") == "1"
        logo_path = save_file("logo")
        if not name:
            flash("Name required")
            return redirect(url_for("groups_page"))
        if len(name) < 5 or len(name) > 16:
            flash("Group name must be 5–16 characters")
            return redirect(url_for("groups_page"))
        if len(description) > 160:
            flash("Description must be ≤160 characters")
            return redirect(url_for("groups_page"))
        if Group.query.filter_by(name=name).first():
            flash("Name exists")
            return redirect(url_for("groups_page"))
        g = Group(owner_id=current_user.id, name=name, description=description, is_private=is_private, logo_path=logo_path, default_can_view=True, default_can_post=True, default_can_comment=True)
        db.session.add(g)
        db.session.commit()
        flash("Group created")
        return redirect(url_for("groups_page"))
    groups = Group.query.order_by(Group.created_at.desc()).limit(20).all()
    owners = {g.id: User.query.get(g.owner_id) for g in groups}
    joined_ids = [m.group_id for m in GroupMember.query.filter_by(user_id=current_user.id, status="accepted").all()]
    joined = Group.query.filter(Group.id.in_(joined_ids)).order_by(Group.created_at.desc()).all() if joined_ids else []
    return render_template("groups.html", groups=groups, owners=owners, joined_groups=joined)

@app.route("/group/<int:group_id>", methods=["GET", "POST"])
@login_required
def group_detail(group_id):
    g = Group.query.get_or_404(group_id)
    owner = User.query.get(g.owner_id)
    membership = GroupMember.query.filter_by(group_id=group_id, user_id=current_user.id).first()
    if request.method == "POST":
        if request.form.get("action") == "request_join":
            if not membership:
                db.session.add(GroupMember(group_id=group_id, user_id=current_user.id, status="pending"))
                db.session.add(Notification(user_id=g.owner_id, type="group_request", data=str(group_id)))
                db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "join" and not g.is_private:
            if not membership:
                db.session.add(GroupMember(group_id=group_id, user_id=current_user.id, status="accepted", can_view=getattr(g, "default_can_view", True), can_post=getattr(g, "default_can_post", True), can_comment=getattr(g, "default_can_comment", True)))
                db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "post":
            content = (request.form.get("content", "") or "").strip()
            image_path = save_file("image")
            video_path = save_file("video")
            if current_user.id != g.owner_id:
                m = GroupMember.query.filter_by(group_id=group_id, user_id=current_user.id, status="accepted").first()
                if g.is_private:
                    if not m or not m.can_post:
                        flash("Not allowed to post in this group")
                        return redirect(url_for("group_detail", group_id=group_id))
                else:
                    if not m or not m.can_post:
                        flash("Join the group to post")
                        return redirect(url_for("group_detail", group_id=group_id))
            if word_count(content) > 100:
                flash("Max 100 words")
                return redirect(url_for("group_detail", group_id=group_id))
            if not content and not image_path and not video_path:
                flash("Write something or add a photo/video")
                return redirect(url_for("group_detail", group_id=group_id))
            gp = GroupPost(group_id=group_id, user_id=current_user.id, content=content, image_path=image_path, video_path=video_path)
            db.session.add(gp)
            db.session.commit()
            for uname in extract_mentions(content):
                u = User.query.filter_by(username=uname.lower()).first()
                if u and u.id != current_user.id:
                    db.session.add(Notification(user_id=u.id, type="mention", data=f"{current_user.username}:{gp.id}"))
            db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "edit_post":
            pid = int(request.form.get("post_id", "0"))
            p = GroupPost.query.get_or_404(pid)
            if p.user_id != current_user.id and g.owner_id != current_user.id:
                flash("Forbidden")
                return redirect(url_for("group_detail", group_id=group_id))
            p.content = request.form.get("content", p.content)
            db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "delete_post":
            pid = int(request.form.get("post_id", "0"))
            p = GroupPost.query.get_or_404(pid)
            if p.user_id != current_user.id and g.owner_id != current_user.id:
                flash("Forbidden")
                return redirect(url_for("group_detail", group_id=group_id))
            db.session.delete(p)
            db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "approve" and current_user.id == g.owner_id and request.form.get("member_id"):
            m = GroupMember.query.get(int(request.form.get("member_id")))
            if m and m.group_id == g.id:
                m.status = "accepted"
                m.can_view = getattr(g, "default_can_view", True)
                m.can_post = getattr(g, "default_can_post", True)
                m.can_comment = getattr(g, "default_can_comment", True)
                db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "reject" and current_user.id == g.owner_id and request.form.get("member_id"):
            m = GroupMember.query.get(int(request.form.get("member_id")))
            if m and m.group_id == g.id:
                m.status = "rejected"
                db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "update_member" and current_user.id == g.owner_id:
            mid = int(request.form.get("member_id", "0"))
            m = GroupMember.query.get(mid)
            if m and m.group_id == g.id and m.status == "accepted":
                m.can_view = request.form.get("can_view") == "1"
                m.can_post = request.form.get("can_post") == "1"
                m.can_comment = request.form.get("can_comment") == "1"
                db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "bulk_update" and current_user.id == g.owner_id:
            cv = request.form.get("bulk_can_view") == "1"
            cp = request.form.get("bulk_can_post") == "1"
            cc = request.form.get("bulk_can_comment") == "1"
            for m in GroupMember.query.filter_by(group_id=g.id, status="accepted").all():
                m.can_view = cv
                m.can_post = cp
                m.can_comment = cc
            g.default_can_view = cv
            g.default_can_post = cp
            g.default_can_comment = cc
            db.session.commit()
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "update_group" and current_user.id == g.owner_id:
            new_name = request.form.get("name", g.name).strip()
            new_desc = request.form.get("description", g.description).strip()
            new_private = request.form.get("is_private") == "1"
            new_logo = save_file("logo")
            if len(new_name) < 5 or len(new_name) > 16:
                flash("Group name must be 5–16 characters")
                return redirect(url_for("group_detail", group_id=group_id))
            if len(new_desc) > 160:
                flash("Description must be ≤160 characters")
                return redirect(url_for("group_detail", group_id=group_id))
            if new_name != g.name and Group.query.filter_by(name=new_name).first():
                flash("Name exists")
                return redirect(url_for("group_detail", group_id=group_id))
            g.name = new_name
            g.description = new_desc
            g.is_private = new_private
            if new_logo:
                g.logo_path = new_logo
            db.session.commit()
            flash("Group updated")
            return redirect(url_for("group_detail", group_id=group_id))
        if request.form.get("action") == "delete_group" and (current_user.id == g.owner_id):
            db.session.delete(g)
            db.session.commit()
            flash("Group deleted")
            return redirect(url_for("groups_page"))
        if request.form.get("action") == "leave":
            if membership and membership.status in ("accepted", "pending") and current_user.id != g.owner_id:
                db.session.delete(membership)
                db.session.commit()
                flash("Left group")
            return redirect(url_for("groups_page"))
    # visibility logic
    can_view_posts = True
    if g.is_private and current_user.id != g.owner_id:
        if not membership or membership.status != "accepted" or not getattr(membership, "can_view", True):
            can_view_posts = False
    posts = GroupPost.query.filter_by(group_id=group_id).order_by(GroupPost.created_at.desc()).all() if can_view_posts else []
    members = GroupMember.query.filter_by(group_id=group_id).all()
    users = {m.user_id: User.query.get(m.user_id) for m in members}
    return render_template("group_detail.html", group=g, posts=posts, members=members, membership=membership, can_view_posts=can_view_posts, owner=owner, users=users)

@app.route("/reels", methods=["GET", "POST"])
@login_required
def reels_page():
    base = db.session.query(Post).filter(Post.video_path != "")
    if current_user.is_authenticated:
        unseen = (
            base.outerjoin(PostSeen, (PostSeen.post_id == Post.id) & (PostSeen.user_id == current_user.id))
            .filter(PostSeen.id.is_(None))
            .order_by(Post.created_at.desc())
            .limit(40)
            .all()
        )
        exclude_ids = {p.id for p in unseen}
        random_fill = (
            base.filter(~Post.id.in_(exclude_ids))
            .order_by(db.func.random())
            .limit(10)
            .all()
        )
        videos = unseen + random_fill
    else:
        videos = base.order_by(db.func.random()).limit(50).all()
    return render_template("reels.html", videos=videos)

@app.route("/admin", methods=["GET", "POST"])
@login_required
def admin():
    if not current_user.is_admin:
        return redirect(url_for("index"))
    if request.method == "POST":
        action = request.form.get("action")
        username = request.form.get("username", "").strip().lower()
        u = User.query.filter_by(username=username).first()
        if u:
            if action == "block":
                u.blocked = True
            if action == "unblock":
                u.blocked = False
            db.session.commit()
    users = User.query.order_by(User.created_at.desc()).limit(100).all()
    return render_template("admin.html", users=users)

@app.route("/report/<username>", methods=["POST"])
@login_required
def report_user(username):
    u = User.query.filter_by(username=username.lower()).first_or_404()
    db.session.add(Notification(user_id=(User.query.filter_by(is_admin=True).first() or u).id, type="report", data=username))
    db.session.commit()
    return jsonify({"ok": True})
@app.route("/block/<username>", methods=["POST"])
@login_required
def block_user(username):
    u = User.query.filter_by(username=username.lower()).first_or_404()
    if u.id == current_user.id:
        return jsonify({"error": "self"}), 400
    existing = Block.query.filter_by(blocker_id=current_user.id, blocked_id=u.id).first()
    if not existing:
        db.session.add(Block(blocker_id=current_user.id, blocked_id=u.id))
        db.session.commit()
    return jsonify({"ok": True})

@app.route("/api/feed")
def api_feed():
    offset = int(request.args.get("offset", "0"))
    if current_user.is_authenticated:
        base = db.session.query(Post)
        blocked_ids = [row.blocked_id for row in Block.query.filter_by(blocker_id=current_user.id).all()]
        if blocked_ids:
            base = base.filter(~Post.user_id.in_(blocked_ids))
        unseen = (
            base.outerjoin(PostSeen, (PostSeen.post_id == Post.id) & (PostSeen.user_id == current_user.id))
            .filter(PostSeen.id.is_(None))
            .order_by(Post.created_at.desc())
            .offset(offset)
            .limit(6)
            .all()
        )
        exclude_ids = {p.id for p in unseen}
        random_fill = (
            base.filter(~Post.id.in_(exclude_ids))
            .order_by(db.func.random())
            .limit(4)
            .all()
        )
        items = unseen + random_fill
    else:
        items = (
            Post.query.order_by(Post.created_at.desc())
            .offset(offset)
            .limit(10)
            .all()
        )
    ids = [p.id for p in items]
    like_counts = {pid: cnt for pid, cnt in db.session.query(Like.post_id, db.func.count(Like.id)).filter(Like.post_id.in_(ids)).group_by(Like.post_id).all()}
    comment_counts = {pid: cnt for pid, cnt in db.session.query(Comment.post_id, db.func.count(Comment.id)).filter(Comment.post_id.in_(ids)).group_by(Comment.post_id).all()}
    liked_set = set()
    if current_user.is_authenticated and ids:
        liked_set = {row.post_id for row in db.session.query(Like).filter(Like.user_id == current_user.id, Like.post_id.in_(ids)).all()}
    data = []
    for p in items:
        data.append(
            {
                "id": p.id,
                "user": p.author.username,
                "owner": (current_user.is_authenticated and p.user_id == current_user.id),
                "avatar": (p.author.avatar_path or app.config.get("DEFAULT_AVATAR_PATH", "")),
                "content": p.content,
                "image": p.image_path,
                "images": [img.path for img in p.images],
                "video": p.video_path,
                "likes": like_counts.get(p.id, 0),
                "liked": (p.id in liked_set),
                "comment_count": comment_counts.get(p.id, 0),
                "created_at": p.created_at.isoformat(),
            }
        )
    return jsonify({"items": data})

@app.route("/api/post/<int:post_id>/comments")
def api_post_comments(post_id):
    p = Post.query.get_or_404(post_id)
    comments = []
    for c in sorted(p.comments, key=lambda x: len(x.votes), reverse=True):
        liked = current_user.is_authenticated and CommentLike.query.filter_by(comment_id=c.id, user_id=current_user.id).first() is not None
        voted = current_user.is_authenticated and CommentVote.query.filter_by(comment_id=c.id, user_id=current_user.id).first() is not None
        can_edit = current_user.is_authenticated and (current_user.id == c.user_id)
        can_delete = current_user.is_authenticated and (current_user.id == c.user_id)
        replies = []
        for r in c.replies:
            r_can_delete = current_user.is_authenticated and (current_user.id == r.user_id)
            replies.append({"id": r.id, "user": r.user.username, "content": r.content, "can_delete": r_can_delete})
        comments.append({
            "id": c.id,
            "user": c.user.username,
            "content": c.content,
            "likes": len(c.likes),
            "votes": len(c.votes),
            "liked": liked,
            "voted": voted,
            "can_edit": can_edit,
            "can_delete": can_delete,
            "pinned_reply_id": getattr(c, "pinned_reply_id", None) or 0,
            "replies": replies
        })
    return jsonify({"pinned_comment_id": p.pinned_comment_id or 0, "comments": comments})
@app.route("/p/<int:post_id>")
@login_required
def post_view(post_id):
    p = Post.query.get_or_404(post_id)
    posts = [p]
    trending = []
    return render_template("index.html", posts=posts, trending=trending, q="", single=True)

@app.route("/go/post/<int:pid>")
@login_required
def go_post(pid):
    p = Post.query.get(pid)
    if p:
        return redirect(url_for("post_view", post_id=pid) + f"#post-{pid}")
    gp = GroupPost.query.get(pid)
    if gp:
        return redirect(url_for("group_detail", group_id=gp.group_id) + f"#post-{pid}")
    return redirect(url_for("index"))

@app.errorhandler(404)
def not_found(e):
    return render_template("404.html"), 404

@app.route("/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

with app.app_context():
    db.create_all()
    ensure_schema()

if __name__ == "__main__":
    app.run(debug=True)
