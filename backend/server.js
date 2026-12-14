const multer = require("multer");
const path = require("path");
const fs = require("fs");
const cron = require("node-cron");
const jwt = require("jsonwebtoken");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

require("dotenv").config();
const nodemailer = require("nodemailer");
const mailTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

// =====================================
// MIDDLEWARE
// =====================================
app.use(cors());
app.use(express.json({ limit: "5mb" }));
// =====================================
// MEDIA FILE UPLOAD CONFIGURATION
// =====================================
const uploadRoot = path.join(__dirname, "uploads");

const mediaFolders = {
  audio: path.join(uploadRoot, "audio"),
  video: path.join(uploadRoot, "video"),
  images: path.join(uploadRoot, "images"),
  documents: path.join(uploadRoot, "documents"),
};

// Automatically create folders if they don't exist
Object.values(mediaFolders).forEach((folder) => {
  fs.mkdirSync(folder, { recursive: true });
});
// Create upload folders automatically
Object.values(mediaFolders).forEach((folder) => {
  fs.mkdirSync(folder, { recursive: true });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const field = file.fieldname;

    if (!mediaFolders[field]) {
      return cb(new Error("Invalid media category."));
    }

    cb(null, mediaFolders[field]);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = {
    audio: [
      "audio/mpeg",
      "audio/mp3",
      "audio/mpga",
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
      "audio/mp4",
      "audio/x-m4a",
      "audio/aac",
      "audio/ogg",
      "audio/flac",
      "audio/x-flac",
      "audio/webm",
      "audio/3gpp",
      "audio/amr",
      "audio/x-ms-wma",
    ],

    video: [
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "video/x-msvideo",
      "video/x-matroska",
      "video/3gpp",
    ],

    images: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/bmp",
      "image/svg+xml",
    ],

    documents: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/plain",
    ],
  };

  const allowedAudioExtensions = [
    ".mp3",
    ".mpeg",
    ".mpga",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg",
    ".oga",
    ".flac",
    ".wma",
    ".amr",
    ".3gp",
    ".webm",
  ];

  const category = file.fieldname;
  const mimetype = (file.mimetype || "").toLowerCase();
  const extension = path.extname(file.originalname).toLowerCase();

  if (!allowedTypes[category]) {
    return cb(new Error("Invalid media category."));
  }

  let isAllowed = allowedTypes[category].includes(mimetype);

  // Audio extension fallback for generic or missing MIME types
  if (
    category === "audio" &&
    allowedAudioExtensions.includes(extension) &&
    (
      mimetype.startsWith("audio/") ||
mimetype === "video/mpeg" ||
mimetype === "application/octet-stream" ||
mimetype === "application/mp3" ||
mimetype === ""
    )
  ) {
    isAllowed = true;
  }

  if (!isAllowed) {
    return cb(
      new Error(`Invalid ${category} file type: ${mimetype}`)
    );
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024,
    files: 20,
  },
});

  const uploadNewsMedia = (req, res, next) => {
    upload.fields([
      { name: "audio", maxCount: 10 },
      { name: "video", maxCount: 5 },
      { name: "images", maxCount: 10 },
      { name: "documents", maxCount: 10 },
    ])(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.message || "Media upload failed.",
        });
      }

      next();
    });
  };

// Make uploaded files accessible through URLs
app.use("/uploads", express.static(uploadRoot));

// =====================================
// HELPERS
// =====================================
const normalizeRole = (role) =>
  String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const validId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const authenticateToken = async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing.");

      return res.status(500).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired token.",
      });
    }

    const accountResult = await pool.query(
      `SELECT id, role, account_status, session_version
       FROM public.users
       WHERE id = $1`,
      [decoded.id]
    );

    if (accountResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Account no longer exists.",
      });
    }

    const account = accountResult.rows[0];

    if (
      String(account.account_status).trim().toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the administrator.",
      });
    }

    if (
      decoded.sessionVersion === undefined ||
      Number(decoded.sessionVersion) !== Number(account.session_version)
    ) {
      return res.status(403).json({
        success: false,
        message: "Your session has expired. Please login again.",
      });
    }

    if (
      normalizeRole(decoded.role) !== normalizeRole(account.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "Account role has changed. Please login again.",
      });
    }

    req.user = {
      id: account.id,
      role: normalizeRole(account.role),
      sessionVersion: account.session_version,
    };

    return next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed due to a server error.",
    });
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied.",
      });
    }

    next();
  };
};

const validEventDate = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};


const safeMediaFiles = (value) => {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const categories = ["audio", "video", "images", "documents"];
  const result = {};

  categories.forEach((category) => {
    result[category] = Array.isArray(value[category])
      ? value[category]
      : [];
  });

  return result;
};


// =====================================
// NOTIFICATION HELPER
// =====================================
async function createReporterNotification({
  reporterId,
  newsId = null,
  title,
  message,
  category,
  type = "info",
  details = message,
}) {
  await pool.query(
    `INSERT INTO public.notifications
      (reporter_id, news_id, title, message, category, type, details)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [reporterId, newsId, title, message, category, type, details]
  );
}
// =====================================
// CHANNEL HEAD NOTIFICATION HELPER
// =====================================

const createChannelHeadNotification = async ({
  newsId = null,
  title,
  message,
  category,
  type = "info",
  details = message,
}) => {
  try {
    await pool.query(
      `INSERT INTO public.channel_head_notifications
        (channel_head_id, news_id, title, message, category, type, details)
       SELECT
        id, $1, $2, $3, $4, $5, $6
       FROM public.users
       WHERE LOWER(role) = 'channel_head'
       AND LOWER(COALESCE(account_status, 'active')) = 'active'`,
      [newsId, title, message, category, type, details]
    );
  } catch (error) {
    console.error("Channel Head notification error:", error);
  }
};

// GET UNREAD CHANNEL HEAD NOTIFICATION COUNT
app.get(
  "/api/channel-head/notifications/unread-count/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const channelHeadId = Number(req.params.id);

      if (!Number.isInteger(channelHeadId) || channelHeadId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid Channel Head ID",
        });
      }

      // Logged-in user can access only their own notification count
      if (Number(req.user.id) !== channelHeadId) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }

      const result = await pool.query(
        `SELECT COUNT(*)::int AS unread_count
         FROM public.channel_head_notifications
         WHERE channel_head_id = $1
         AND is_read = FALSE`,
        [channelHeadId]
      );

      return res.status(200).json({
        success: true,
        unreadCount: result.rows[0].unread_count,
      });
    } catch (error) {
      console.error("Unread notification count error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch unread notification count",
      });
    }
  }
);

// =====================================
// EDITOR NOTIFICATION HELPER
// =====================================
async function createEditorNotificationsForNews({
  newsId,
  title,
  message,
  category = "News Update",
  type = "info",
  details = message,
}) {
  const editors = await pool.query(
    `SELECT id
     FROM public.users
     WHERE LOWER(role) = 'editor'
       AND LOWER(COALESCE(account_status, 'Active')) = 'active'`
  );

  for (const editor of editors.rows) {
    await pool.query(
      `INSERT INTO public.editor_notifications
        (editor_id, news_id, title, message, category, type, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        editor.id,
        newsId,
        title,
        message,
        category,
        type,
        details,
      ]
    );
  }
}


// GET ALL NOTIFICATIONS
app.get(
  "/api/notifications/channel-head/:channelHeadId",
  async (req, res) => {
    try {
      const channelHeadId = Number(req.params.channelHeadId);

      if (!Number.isInteger(channelHeadId) || channelHeadId <= 0) {
        return res.status(400).json({
          message: "Invalid Channel Head ID",
        });
      }

      const result = await pool.query(
        `SELECT
          id,
          channel_head_id,
          news_id,
          title,
          message,
          category,
          type,
          details,
          is_read,
          created_at
         FROM public.channel_head_notifications
         WHERE channel_head_id = $1
         ORDER BY created_at DESC`,
        [channelHeadId]
      );

      console.log(
        "CHANNEL HEAD NOTIFICATIONS:",
        result.rows
      );

      return res.json(result.rows);
    } catch (error) {
      console.error("Get Channel Head notifications error:", error);

      return res.status(500).json({
        message: "Failed to fetch notifications",
      });
    }
  }
);


// MARK SINGLE NOTIFICATION AS READ / UNREAD
app.patch(
  "/api/notifications/channel-head/:channelHeadId/:notificationId",
  async (req, res) => {
    try {
      const channelHeadId = Number(req.params.channelHeadId);
      const notificationId = Number(req.params.notificationId);
      const { read } = req.body;

      if (
        !Number.isInteger(channelHeadId) ||
        channelHeadId <= 0 ||
        !Number.isInteger(notificationId) ||
        notificationId <= 0 ||
        typeof read !== "boolean"
      ) {
        return res.status(400).json({
          message: "Invalid notification details",
        });
      }

      const result = await pool.query(
        `UPDATE public.channel_head_notifications
         SET is_read = $1
         WHERE id = $2 AND channel_head_id = $3
         RETURNING *`,
        [read, notificationId, channelHeadId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          message: "Notification not found",
        });
      }

      res.json({
        message: "Notification updated successfully",
        notification: result.rows[0],
      });
    } catch (error) {
      console.error("Update Channel Head notification error:", error);
      res.status(500).json({
        message: "Failed to update notification",
      });
    }
  }
);


// MARK ALL NOTIFICATIONS AS READ
app.patch(
  "/api/notifications/channel-head/:channelHeadId/:notificationId",
  async (req, res) => {
    try {
      const channelHeadId = Number(req.params.channelHeadId);
      const notificationId = Number(req.params.notificationId);

      // Support both frontend field names
      const readStatus = req.body.is_read ?? req.body.read;

      if (
        !Number.isInteger(channelHeadId) ||
        channelHeadId <= 0 ||
        !Number.isInteger(notificationId) ||
        notificationId <= 0 ||
        typeof readStatus !== "boolean"
      ) {
        return res.status(400).json({
          message: "Invalid notification details",
        });
      }

      const result = await pool.query(
        `UPDATE public.channel_head_notifications
         SET is_read = $1
         WHERE id = $2 AND channel_head_id = $3
         RETURNING *`,
        [readStatus, notificationId, channelHeadId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          message: "Notification not found",
        });
      }

      return res.json({
        success: true,
        message: "Notification updated successfully",
        notification: result.rows[0],
      });
    } catch (error) {
      console.error("Update Channel Head notification error:", error);

      return res.status(500).json({
        message: "Failed to update notification",
      });
    }
  }
);

// DELETE SINGLE NOTIFICATION
app.delete(
  "/api/notifications/channel-head/:channelHeadId/:notificationId",
  async (req, res) => {
    try {
      const channelHeadId = Number(req.params.channelHeadId);
      const notificationId = Number(req.params.notificationId);

      if (
        !Number.isInteger(channelHeadId) ||
        channelHeadId <= 0 ||
        !Number.isInteger(notificationId) ||
        notificationId <= 0
      ) {
        return res.status(400).json({
          message: "Invalid notification details",
        });
      }

      const result = await pool.query(
        `DELETE FROM public.channel_head_notifications
         WHERE id = $1 AND channel_head_id = $2
         RETURNING id`,
        [notificationId, channelHeadId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          message: "Notification not found",
        });
      }

      res.json({
        message: "Notification deleted successfully",
      });
    } catch (error) {
      console.error("Delete Channel Head notification error:", error);
      res.status(500).json({
        message: "Failed to delete notification",
      });
    }
  }
);
// =====================================
// HOME ROUTE
// =====================================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "EM-AXIS Backend Server is running!",
  });
});

// =====================================
// DATABASE CONNECTION TEST
// =====================================
app.get("/api/health/db", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        current_database() AS database,
        current_schema() AS schema,
        to_regclass('public.users') AS users_table,
        to_regclass('public.news') AS news_table,
        to_regclass('public.news_drafts') AS drafts_table,
        to_regclass('public.news_reviews') AS reviews_table
    `);

    res.status(200).json({
      success: true,
      message: "PostgreSQL connected successfully!",
      ...result.rows[0],
    });
  } catch (error) {
    console.error("DATABASE ERROR:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

// Generate One-Time Channel Head Registration Code

app.post(
  "/api/channel-head/generate-registration-code",
  authenticateToken,
  async (req, res) => {
    try {
      // Only logged-in Channel Head can generate a code
      if (
        String(req.user.role || "").trim().toLowerCase() !== "channel_head"
      ) {
        return res.status(403).json({
          success: false,
          message: "Only Channel Head can generate a registration code.",
        });
      }

      const registrationCode = crypto.randomBytes(24).toString("hex");

      const codeHash = crypto
        .createHash("sha256")
        .update(registrationCode)
        .digest("hex");

      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        // Expire all previously unused registration codes
        await client.query(
          `UPDATE public.channel_head_registration_codes
           SET used_at = CURRENT_TIMESTAMP
           WHERE used_at IS NULL`
        );

        await client.query(
          `INSERT INTO public.channel_head_registration_codes
            (code_hash, expires_at)
           VALUES ($1, CURRENT_TIMESTAMP + INTERVAL '15 minutes')`,
          [codeHash]
        );

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      return res.status(201).json({
        success: true,
        message: "Registration code generated. Valid for 15 minutes.",
        registration_code: registrationCode,
      });
    } catch (error) {
      console.error("REGISTRATION CODE ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Could not generate registration code.",
      });
    }
  }
);

// =====================================
// REGISTRATION API
// NEW REPORTER = INACTIVE
// EDITOR / CHANNEL HEAD = ACTIVE
// =====================================

app.post("/api/auth/register", async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      full_name,
      email,
      password,
      role,
      mobile,
      joining_date,
      registration_code,
    } = req.body;

    if (
      typeof full_name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string" ||
      typeof registration_code !== "string" ||
      !full_name.trim() ||
      !email.trim() ||
      !password ||
      !role.trim() ||
      !registration_code.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields, including registration code.",
      });
    }

    const cleanName = full_name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanRole = normalizeRole(role);
    const cleanCode = registration_code.trim();

    if (cleanRole !== "channel_head") {
      return res.status(403).json({
        success: false,
        message: "Only Channel Head registration is allowed.",
      });
    }

    if (cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be 100 characters or fewer.",
      });
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      cleanEmail.length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const passwordValid =
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password);

    if (!passwordValid) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character.",
      });
    }

    const cleanMobile =
      typeof mobile === "string" ? mobile.trim() : "";

    if (!/^\d{10}$/.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    const cleanJoiningDate =
      joining_date || new Date().toISOString().slice(0, 10);

    if (
      typeof cleanJoiningDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(cleanJoiningDate) ||
      Number.isNaN(Date.parse(cleanJoiningDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid joining date.",
      });
    }

    const codeHash = crypto
      .createHash("sha256")
      .update(cleanCode)
      .digest("hex");

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query("BEGIN");

    // Verify and lock the one-time registration code
    const codeResult = await client.query(
      `SELECT id
       FROM public.channel_head_registration_codes
       WHERE code_hash = $1
         AND used_at IS NULL
         AND expires_at > CURRENT_TIMESTAMP
       FOR UPDATE`,
      [codeHash]
    );

    if (codeResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        success: false,
        message: "Invalid, expired or already used registration code.",
      });
    }

    // Check duplicate email
    const existingUser = await client.query(
      `SELECT id
       FROM public.users
       WHERE LOWER(email) = $1`,
      [cleanEmail]
    );

    if (existingUser.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    // Mark registration code as used
    await client.query(
      `UPDATE public.channel_head_registration_codes
       SET used_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [codeResult.rows[0].id]
    );

    // Deactivate previous Channel Head and invalidate old sessions
    await client.query(
      `UPDATE public.users
       SET account_status = 'Inactive',
           session_version = session_version + 1
       WHERE LOWER(role) = 'channel_head'
         AND LOWER(account_status) = 'active'`
    );

    // Create the new active Channel Head
    const result = await client.query(
      `INSERT INTO public.users
        (
          full_name,
          email,
          mobile,
          password_hash,
          role,
          joining_date,
          account_status
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING
         id,
         full_name,
         email,
         mobile,
         role,
         joining_date,
         account_status`,
      [
        cleanName,
        cleanEmail,
        cleanMobile,
        passwordHash,
        "channel_head",
        cleanJoiningDate,
        "Active",
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "New Channel Head registration successful!",
      user: result.rows[0],
    });

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    console.error("CHANNEL HEAD REGISTRATION ERROR:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This email is already registered or an active Channel Head already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });

  } finally {
    client.release();
  }
});

// =====================================
// LOGIN API
// REPORTER MUST BE ACTIVATED BY CHANNEL HEAD
// =====================================

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password, role } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string" ||
      !email.trim() ||
      !password ||
      !role.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter email, password and role.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRole = normalizeRole(role);

    // Allow only supported roles
    const allowedRoles = [
      "channel_head",
      "editor",
      "reporter",
    ];

    if (!allowedRoles.includes(cleanRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account role.",
      });
    }

    // Find user by email
   const result = await pool.query(
  `SELECT
     id,
     full_name,
     email,
     mobile,
     password_hash,
     role,
     joining_date,
     account_status,
     session_version
   FROM public.users
   WHERE LOWER(email) = $1`,
  [cleanEmail]
);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = result.rows[0];

    // Check password hash
    if (!user.password_hash) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Verify assigned password
    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Verify selected role
    const registeredRole = normalizeRole(user.role);

    if (registeredRole !== cleanRole) {
      return res.status(403).json({
        success: false,
        message: "Selected role does not match your registered role.",
      });
    }

    // Check account status
    const accountStatus = String(
      user.account_status || "Inactive"
    ).trim();

    if (accountStatus.toLowerCase() !== "active") {
      return res.status(403).json({
        success: false,
        message:
          registeredRole === "channel_head"
            ? "Your Channel Head account is inactive."
            : registeredRole === "editor"
            ? "Your editor account is inactive. Please contact the Channel Head."
            : accountStatus.toLowerCase() === "deleted"
            ? "This reporter account has been deleted."
            : "Your account is inactive. Please contact the Channel Head.",
      });
    }

    // Generate JWT token
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing in environment variables.");

      return res.status(500).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    const token = jwt.sign(
  {
    id: user.id,
    role: registeredRole,
    sessionVersion: user.session_version,
  },
  process.env.JWT_SECRET,
  { expiresIn: "1d" }
);
    return res.status(200).json({
      success: true,
      token,
      message: "Login successful!",
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        mobile: user.mobile,
        role: registeredRole,
        joining_date: user.joining_date,
        account_status: accountStatus,
      },
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again.",
    });
  }
});

// =====================================
// USER PROFILE API
// =====================================
app.get("/api/users/:id", 
  authenticateToken,
  async (req, res) => {
  try {
    const userId = validId(req.params.id);
    if (Number(req.params.id) !== req.user.id) {
  return res.status(403).json({
    success: false,
    message: "You can only access your own profile.",
  });
}

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         full_name,
         email,
         mobile,
         role,
         joining_date
       FROM public.users
       WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error("PROFILE FETCH ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to load profile.",
    });
  }
});

// =====================================
// EDITOR PROFILE - GET API
// =====================================



app.get("/api/editor/profile/:id", async (req, res) => {
  try {
    const userId = validId(req.params.id);

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid editor ID.",
      });
    }

    // =========================================
    // 1. EDITOR PROFILE
    // =========================================

    const result = await pool.query(
      `SELECT
        id,
        full_name,
        email,
        mobile,
        role,
        department,
        joining_date,
        gender,
        address,
        profile_image,
        account_status
       FROM public.users
       WHERE id = $1
       AND LOWER(TRIM(role)) = 'editor'`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Editor profile not found.",
      });
    }

    // =========================================
    // 2. EDITOR PERFORMANCE SUMMARY
    // =========================================

    const summaryResult = await pool.query(
      `SELECT
        COUNT(nr.id)::int AS total_reviews,

        COUNT(nr.id) FILTER (
          WHERE LOWER(TRIM(COALESCE(nr.status, ''))) = 'approved'
        )::int AS approved,

        COUNT(nr.id) FILTER (
          WHERE LOWER(TRIM(COALESCE(nr.status, ''))) = 'rejected'
        )::int AS rejected,

        COUNT(nr.id) FILTER (
          WHERE LOWER(TRIM(COALESCE(nr.status, ''))) = 'pending'
        )::int AS pending

       FROM public.news_reviews nr
       WHERE nr.editor_id = $1`,
      [userId]
    );

    // =========================================
    // 3. MONTHLY PERFORMANCE - LAST 12 MONTHS
    // =========================================

    const performanceResult = await pool.query(
      `SELECT
        TO_CHAR(months.month_start, 'Mon YYYY') AS month,

        TO_CHAR(months.month_start, 'YYYY-MM') AS month_key,

        COUNT(nr.id)::int AS submissions

       FROM generate_series(
         DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '11 months',
         DATE_TRUNC('month', CURRENT_DATE),
         INTERVAL '1 month'
       ) AS months(month_start)

       LEFT JOIN public.news_reviews nr
         ON nr.editor_id = $1
         AND nr.reviewed_at >= months.month_start
         AND nr.reviewed_at < months.month_start + INTERVAL '1 month'

       GROUP BY months.month_start

       ORDER BY months.month_start ASC`,
      [userId]
    );

    // =========================================
    // 4. RESPONSE
    // =========================================

    return res.status(200).json({
      success: true,

      user: result.rows[0],

      summary: summaryResult.rows[0],

      performance: performanceResult.rows,
    });

  } catch (error) {
    console.error("EDITOR PROFILE FETCH ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load profile.",
    });
  }
});



// =====================================
// EDITOR PROFILE - UPDATE API
// =====================================

app.patch("/api/editor/profile/:id", async (req, res) => {
  try {
    const userId = validId(req.params.id);

    const {
      full_name,
      mobile,
      gender,
      address,
      account_status,
    } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid editor ID.",
      });
    }

    if (
      typeof full_name !== "string" ||
      !full_name.trim() ||
      full_name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid name.",
      });
    }

    if (
      typeof mobile !== "string" ||
      !/^\d{10}$/.test(mobile.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    const allowedGenders = ["Male", "Female", "Other"];

    if (
      gender &&
      !allowedGenders.includes(gender)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid gender.",
      });
    }

    if (
      typeof address !== "string" ||
      address.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid address.",
      });
    }

    if (!["Active", "Inactive"].includes(account_status)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid account status.",
      });
    }

    const result = await pool.query(
      `UPDATE public.users
       SET
         full_name = $1,
         mobile = $2,
         gender = $3,
         address = $4,
         account_status = $5
       WHERE id = $6
       AND LOWER(TRIM(role)) = 'editor'
       RETURNING
         id,
         full_name,
         email,
         mobile,
         role,
         department,
         joining_date,
         gender,
         address,
         profile_image,
         account_status`,
      [
        full_name.trim(),
        mobile.trim(),
        gender || null,
        address.trim(),
        account_status,
        userId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Editor profile not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Editor profile updated successfully.",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("EDITOR PROFILE UPDATE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile.",
    });
  }
});


// =====================================
// EDITOR PROFILE PHOTO UPLOAD API
// =====================================

app.post(
  "/api/editor/profile/:id/photo",
  authenticateToken,
  authorizeRoles("editor"),
  async (req, res) => {
    try {
      const editorId = validId(req.params.id);
      const { profile_image } = req.body;

      // Verify editor owns this profile
      if (!editorId || Number(req.user.id) !== editorId) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to update this profile.",
        });
      }

      // Validate image
      if (
        typeof profile_image !== "string" ||
        !/^data:image\/(jpeg|png|webp);base64,/.test(profile_image) ||
        profile_image.length > 4500000
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid image. Use JPG, PNG or WEBP up to 3 MB.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET profile_image = $1
         WHERE id = $2
           AND LOWER(TRIM(role)) = 'editor'
         RETURNING
           id,
           full_name,
           email,
           mobile,
           role,
           department,
           joining_date,
           gender,
           address,
           profile_image,
           account_status`,
        [profile_image, editorId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Editor profile not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Profile photo uploaded successfully.",
        user: result.rows[0],
      });

    } catch (error) {
      console.error("EDITOR PHOTO UPLOAD ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to upload editor profile photo.",
      });
    }
  }
);


// =====================================
// EDITOR PROFILE PHOTO REMOVE API
// =====================================

app.delete(
  "/api/editor/profile/:id/photo",
  authenticateToken,
  authorizeRoles("editor"),
  async (req, res) => {
    try {
      const editorId = validId(req.params.id);

      // Verify editor owns this profile
      if (!editorId || Number(req.user.id) !== editorId) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to update this profile.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET profile_image = NULL
         WHERE id = $1
           AND LOWER(TRIM(role)) = 'editor'
         RETURNING
           id,
           full_name,
           email,
           mobile,
           role,
           department,
           joining_date,
           gender,
           address,
           profile_image,
           account_status`,
        [editorId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Editor profile not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Profile photo removed successfully.",
        user: result.rows[0],
      });

    } catch (error) {
      console.error("EDITOR PHOTO REMOVE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to remove editor profile photo.",
      });
    }
  }
);


const buildUploadedMedia = (files = {}) => {
  const categories = ["audio", "video", "images", "documents"];
  const media = {};

  categories.forEach((category) => {
    media[category] = (files[category] || []).map((file) => ({
      name: file.originalname,
      filename: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      url: `/uploads/${category}/${encodeURIComponent(file.filename)}`,
    }));
  });

  return media;
};

const mergeMediaFiles = (existingMedia, uploadedFiles = {}) => {
  const existing = safeMediaFiles(existingMedia);
  const uploaded = buildUploadedMedia(uploadedFiles);

  const merged = {};

  ["audio", "video", "images", "documents"].forEach((category) => {
    const oldFiles = existing[category] || [];
    const newFiles = uploaded[category] || [];

    const existingNames = new Set(
      oldFiles.map((file) =>
        typeof file === "string"
          ? file
          : file.filename || file.url || file.name
      )
    );

    merged[category] = [
      ...oldFiles,
      ...newFiles.filter(
        (file) => !existingNames.has(file.filename)
      ),
    ];
  });

  return merged;
};
// =====================================
// CREATE NEWS / SEND TO EDITOR
// ONLY ACTIVE REPORTER
// =====================================

app.post("/api/news", uploadNewsMedia, async (req, res) => {
  try {
    const {
      reporterId,
      newsFormat,
      newsSlug,
      location,
      eventDate,
      script,
      breakingNews,
    } = req.body;

    const reporterID = validId(reporterId);

    if (
      !reporterID ||
      typeof newsFormat !== "string" ||
      !newsFormat.trim() ||
      typeof newsSlug !== "string" ||
      !newsSlug.trim() ||
      typeof location !== "string" ||
      !location.trim() ||
      typeof eventDate !== "string" ||
      !eventDate.trim() ||
      typeof script !== "string" ||
      !script.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required news details.",
      });
    }

    const parsedDate = validEventDate(eventDate);

    if (!parsedDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid event date.",
      });
    }

    const reporter = await pool.query(
      `SELECT id, full_name
       FROM public.users
       WHERE id = $1
         AND LOWER(role) = 'reporter'
         AND LOWER(COALESCE(account_status, 'Inactive')) = 'active'`,
      [reporterID]
    );

    if (reporter.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Active reporter account not found.",
      });
    }

    // Build metadata from actual uploaded files
   const mediaFiles = buildUploadedMedia(req.files || {});
   
    // Debug logs
    console.log("UPLOADED FILES:", req.files);
    console.log("MEDIA FILES TO SAVE:", mediaFiles);

    // Save news and media metadata
    const result = await pool.query(
      `INSERT INTO public.news (
         reporter_id,
         news_format,
         news_slug,
         location,
         event_date,
         script,
         breaking_news,
         media_files,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, 'Pending')
       RETURNING *`,
      [
        reporterID,
        newsFormat.trim(),
        newsSlug.trim(),
        location.trim(),
        parsedDate,
        script.trim(),
        breakingNews === true || breakingNews === "true",
        JSON.stringify(mediaFiles),
      ]
    );

    const news = result.rows[0];

    // Editor notification
    await createEditorNotificationsForNews({
      newsId: news.id,
      title: "New News Submitted",
      message: `A new news report "${news.news_slug}" has been submitted for editorial review.`,
      category: "New Submission",
      type: "info",
      details: `News: ${news.news_slug}\nStatus: ${news.status}`,
    });

    // Channel Head notification
    await createChannelHeadNotification({
      newsId: news.id,
      title: "New News Submitted",
      message: `${reporter.rows[0].full_name} submitted a new news article.`,
      category: "News Updates",
      type: "info",
      details:
        `News: ${news.news_slug}\n` +
        `Reporter Name: ${reporter.rows[0].full_name}\n` +
        `Status: ${news.status}`,
    });

    // Reporter notification
    await createReporterNotification({
      reporterId: reporterID,
      newsId: news.id,
      title: "News Submitted",
      message: `Your news "${news.news_slug}" was submitted successfully and is pending editorial review.`,
      category: "Under Review",
      type: "warning",
      details:
        "Your news report was submitted successfully. The editorial team can now review it.",
    });

    return res.status(201).json({
      success: true,
      message: "News submitted successfully.",
      news,
    });
  } catch (error) {
    console.error("CREATE NEWS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit news.",
    });
  }
});



// =====================================
// FETCH REPORTER NEWS
// =====================================
app.get("/api/news/reporter/:reporterId", async (req, res) => {
  try {
    const reporterID = validId(req.params.reporterId);

    if (!reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid reporter ID.",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         reporter_id,
         news_format AS format,
         news_slug AS title,
         news_slug,
         location,
         event_date,
         script,
         breaking_news,
         media_files,
         status,
         editor_feedback,
         created_at,
         updated_at
       FROM public.news
       WHERE reporter_id = $1
       ORDER BY created_at DESC`,
      [reporterID]
    );

    return res.status(200).json({
      success: true,
      news: result.rows,
    });
  } catch (error) {
    console.error("FETCH REPORTER NEWS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch reporter news.",
    });
  }
});

// =====================================
// FETCH ALL NEWS FOR EDITOR
// =====================================
app.get("/api/news", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         n.id,
         n.reporter_id,
         u.full_name AS reporter_name,
         n.news_format AS format,
         n.news_slug AS title,
         n.news_slug,
         n.location,
         n.event_date,
         n.script,
         n.breaking_news,
         n.media_files,
         n.status,
         n.editor_feedback,
         n.created_at,
         n.updated_at
       FROM public.news n
       JOIN public.users u ON u.id = n.reporter_id
       ORDER BY n.created_at DESC`
    );

    return res.status(200).json({
      success: true,
      news: result.rows,
    });
  } catch (error) {
    console.error("FETCH ALL NEWS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch news.",
    });
  }
});

// =====================================
// UPDATE NEWS STATUS / EDITOR FEEDBACK
// SAVE EDITOR REVIEW HISTORY
// =====================================
app.patch("/api/news/:id/status",
  authenticateToken,
  authorizeRoles("editor"),
  async (req, res) => {
  let client;

  try {
    const newsID = validId(req.params.id);
    const editorID =  req.user.id;
    const { status } = req.body;

    const editorFeedback =
      req.body.editor_feedback ?? req.body.editorFeedback ?? "";

    const allowedStatuses = [
      "Pending",
      "Approved",
      "Published",
      "Correction Required",
      "Rejected",
    ];

    if (!newsID) {
      return res.status(400).json({
        success: false,
        message: "Invalid news ID.",
      });
    }

    if (!editorID) {
      return res.status(400).json({
        success: false,
        message: "Editor ID is required.",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid news status.",
      });
    }

    if (typeof editorFeedback !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid editor feedback.",
      });
    }

    const cleanFeedback = editorFeedback.trim();

    if (
      ["Rejected", "Correction Required"].includes(status) &&
      !cleanFeedback
    ) {
      return res.status(400).json({
        success: false,
        message:
          status === "Rejected"
            ? "Please provide the rejection reason."
            : "Please provide the correction remarks.",
      });
    }

    const editorResult = await pool.query(
  `SELECT id, full_name
   FROM public.users
   WHERE id = $1
     AND LOWER(role) = 'editor'
     AND LOWER(COALESCE(account_status, 'Active')) = 'active'`,
  [editorID]
);

    if (editorResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Active editor account not found.",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    const result = await client.query(
  `UPDATE public.news
   SET status = $1::varchar,
       editor_feedback = $2,
       updated_at = CURRENT_TIMESTAMP,
       approved_at = CASE
         WHEN $1::varchar = 'Approved'
         THEN COALESCE(approved_at, CURRENT_TIMESTAMP)
         ELSE approved_at
       END,
       published_at = CASE
         WHEN $1::varchar = 'Published'
         THEN COALESCE(published_at, CURRENT_TIMESTAMP)
         ELSE published_at
       END
   WHERE id = $3
   RETURNING id, reporter_id, news_slug, status,
             editor_feedback, approved_at, published_at, updated_at`,
  [status, cleanFeedback || null, newsID]
);

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "News not found.",
      });
    }

    const updatedNews = result.rows[0];

    if (status !== "Pending") {
      await client.query(
        `INSERT INTO public.news_reviews
          (news_id, editor_id, status, editor_feedback)
         VALUES ($1, $2, $3, $4)`,
        [
          newsID,
          editorID,
          status,
          cleanFeedback || null,
        ]
      );
    }

    await client.query("COMMIT");

    const reason = updatedNews.editor_feedback;

    let notification;

    switch (status) {
      case "Pending":
        notification = {
          title: "News Under Review",
          message: `Your news "${updatedNews.news_slug}" is pending editorial review.`,
          category: "Under Review",
          type: "warning",
        };
        break;

      case "Approved":
        notification = {
          title: "News Approved",
          message: `Your news "${updatedNews.news_slug}" has been approved by the editor.`,
          category: "Approved",
          type: "success",
        };
        break;

      case "Published":
        notification = {
          title: "News Published",
          message: `Your news "${updatedNews.news_slug}" has been published successfully.`,
          category: "Published",
          type: "success",
        };
        break;

      case "Correction Required":
        notification = {
          title: "Correction Required",
          message: `Your news "${updatedNews.news_slug}" requires corrections. Editor's remarks: ${reason}`,
          category: "Correction Required",
          type: "warning",
        };
        break;

      case "Rejected":
        notification = {
          title: "News Rejected",
          message: `Your news "${updatedNews.news_slug}" was rejected. Reason: ${reason}`,
          category: "Rejected",
          type: "error",
        };
        break;
    }

    await createReporterNotification({
      reporterId: updatedNews.reporter_id,
      newsId: updatedNews.id,
      title: notification.title,
      message: notification.message,
      category: notification.category,
      type: notification.type,
      details: notification.message,
    });

    const reporterNameResult = await client.query(
  `SELECT full_name
   FROM public.users
   WHERE id = $1`,
  [updatedNews.reporter_id]
);

const reporterName =
  reporterNameResult.rows[0]?.full_name || "Unknown Reporter";

const editorName =
  editorResult.rows[0].full_name || "Unknown Editor";

await createChannelHeadNotification({
  newsId: updatedNews.id,
  title: `News ${status}`,
  message: `"${updatedNews.news_slug}" was ${status.toLowerCase()} by ${editorName}.`,
  category: "News Updates",
  type: status === "Rejected" ? "error" : "info",
  details:
    `News: ${updatedNews.news_slug}\n` +
    `Reporter Name: ${reporterName}\n` +
    `Action By (Editor): ${editorName}\n` +
    `Updated Status: ${status}\n` +
    `Editor Remarks: ${reason || "No remarks"}`,
});

    return res.status(200).json({
      success: true,
      message: "News status and editor review updated successfully.",
      news: updatedNews,
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("ROLLBACK ERROR:", rollbackError.message);
      }
    }

   console.error("UPDATE NEWS STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update news status.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

// =====================================
// DRAFTS - FETCH REPORTER DRAFTS
// =====================================
app.get("/api/news/drafts/:reporterId", async (req, res) => {
  try {
    const reporterID = validId(req.params.reporterId);

    if (!reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid reporter ID.",
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM public.news_drafts
       WHERE reporter_id = $1
       ORDER BY created_at DESC`,
      [reporterID]
    );

    return res.status(200).json({
      success: true,
      drafts: result.rows,
    });
  } catch (error) {
    console.error("FETCH DRAFTS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch drafts.",
    });
  }
});

// =====================================
// DRAFTS - CREATE DRAFT
// ONLY ACTIVE REPORTER
// =====================================

app.post("/api/news/drafts", uploadNewsMedia, async (req, res) => {
  try {
    const {
      reporterId,
      newsFormat,
      newsSlug,
      location,
      eventDate,
      script,
      breakingNews,
      mediaFiles,
    } = req.body;

    const reporterID = validId(reporterId);

    if (!reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid reporter ID.",
      });
    }

    const reporter = await pool.query(
      `SELECT id
       FROM public.users
       WHERE id = $1
         AND LOWER(role) = 'reporter'
         AND LOWER(COALESCE(account_status, 'Inactive')) = 'active'`,
      [reporterID]
    );

    if (reporter.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Active reporter account not found.",
      });
    }

    let parsedDate = null;

    if (eventDate) {
      parsedDate = validEventDate(eventDate);

      if (parsedDate === undefined) {
        return res.status(400).json({
          success: false,
          message: "Invalid event date.",
        });
      }
    }

    const finalMedia = mergeMediaFiles(
      mediaFiles,
      req.files || {}
    );

    const result = await pool.query(
      `INSERT INTO public.news_drafts (
         reporter_id,
         news_format,
         news_slug,
         location,
         event_date,
         script,
         breaking_news,
         media_files
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       RETURNING *`,
      [
        reporterID,
        typeof newsFormat === "string" ? newsFormat.trim() : "",
        typeof newsSlug === "string" ? newsSlug.trim() : "",
        typeof location === "string" ? location.trim() : "",
        parsedDate,
        typeof script === "string" ? script.trim() : "",
        breakingNews === true || breakingNews === "true",
        JSON.stringify(finalMedia),
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Draft saved successfully.",
      draft: result.rows[0],
    });
  } catch (error) {
    console.error("CREATE DRAFT ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to save draft.",
    });
  }
});

// =====================================
// DRAFTS - UPDATE DRAFT
// =====================================

app.patch("/api/news/drafts/:id", uploadNewsMedia, async (req, res) => {
  try {
    const draftID = validId(req.params.id);
    const reporterID = validId(req.body.reporterId);

    if (!draftID || !reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid draft or reporter ID.",
      });
    }

    const {
      newsFormat,
      newsSlug,
      location,
      eventDate,
      script,
      breakingNews,
      mediaFiles,
    } = req.body;

    let parsedDate = null;

    if (eventDate) {
      parsedDate = validEventDate(eventDate);

      if (parsedDate === undefined) {
        return res.status(400).json({
          success: false,
          message: "Invalid event date.",
        });
      }
    }

    const oldDraft = await pool.query(
      `SELECT media_files
       FROM public.news_drafts
       WHERE id = $1 AND reporter_id = $2`,
      [draftID, reporterID]
    );

    if (oldDraft.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Draft not found.",
      });
    }

    const oldMedia = oldDraft.rows[0].media_files;

    const finalMedia = mergeMediaFiles(
      mediaFiles || oldMedia,
      req.files || {}
    );

    const result = await pool.query(
      `UPDATE public.news_drafts
       SET news_format = $1,
           news_slug = $2,
           location = $3,
           event_date = $4,
           script = $5,
           breaking_news = $6,
           media_files = $7::jsonb,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND reporter_id = $9
       RETURNING *`,
      [
        typeof newsFormat === "string" ? newsFormat.trim() : "",
        typeof newsSlug === "string" ? newsSlug.trim() : "",
        typeof location === "string" ? location.trim() : "",
        parsedDate,
        typeof script === "string" ? script.trim() : "",
        breakingNews === true || breakingNews === "true",
        JSON.stringify(finalMedia),
        draftID,
        reporterID,
      ]
    );

    return res.status(200).json({
      success: true,
      message: "Draft updated successfully.",
      draft: result.rows[0],
    });
  } catch (error) {
    console.error("UPDATE DRAFT ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update draft.",
    });
  }
});


// =====================================
// DRAFTS - DELETE DRAFT
// =====================================
app.delete("/api/news/drafts/:id", async (req, res) => {
  try {
    const draftID = validId(req.params.id);
    const reporterID = validId(req.query.reporterId);

    if (!draftID || !reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid draft or reporter ID.",
      });
    }

    const result = await pool.query(
      `DELETE FROM public.news_drafts
       WHERE id = $1 AND reporter_id = $2
       RETURNING id`,
      [draftID, reporterID]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Draft not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Draft deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE DRAFT ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete draft.",
    });
  }
});

// =====================================
// EDITOR NOTIFICATIONS - FETCH ALL
// =====================================
app.get("/api/notifications/editor/:editorId", async (req, res) => {
  try {
    const editorId = validId(req.params.editorId);

    if (!editorId) {
      return res.status(400).json({
        success: false,
        message: "Invalid editor ID.",
      });
    }

    const editor = await pool.query(
      `SELECT id
       FROM public.users
       WHERE id = $1 AND LOWER(role) = 'editor'`,
      [editorId]
    );

    if (editor.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Editor not found.",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         editor_id,
         news_id,
         title,
         message,
         category,
         type,
         details,
         is_read AS "read",
         created_at
       FROM public.editor_notifications
       WHERE editor_id = $1
       ORDER BY created_at DESC`,
      [editorId]
    );

    return res.status(200).json({
      success: true,
      notifications: result.rows,
    });
  } catch (error) {
    console.error("FETCH EDITOR NOTIFICATIONS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch editor notifications.",
    });
  }
});

// =====================================
// EDITOR - MARK ONE NOTIFICATION READ
// =====================================
app.patch(
  "/api/notifications/editor/:editorId/:notificationId/read",
  async (req, res) => {
    try {
      const editorId = validId(req.params.editorId);
      const notificationId = validId(req.params.notificationId);

      if (!editorId || !notificationId) {
        return res.status(400).json({
          success: false,
          message: "Invalid editor or notification ID.",
        });
      }

      const result = await pool.query(
        `UPDATE public.editor_notifications
         SET is_read = TRUE
         WHERE id = $1 AND editor_id = $2
         RETURNING id, is_read AS "read"`,
        [notificationId, editorId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Notification not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Notification marked as read.",
        notification: result.rows[0],
      });
    } catch (error) {
      console.error("MARK EDITOR NOTIFICATION READ ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Failed to update notification.",
      });
    }
  }
);

// =====================================
// EDITOR - MARK ALL NOTIFICATIONS READ
// =====================================
app.patch(
  "/api/notifications/editor/:editorId/read-all",
  async (req, res) => {
    try {
      const editorId = validId(req.params.editorId);

      if (!editorId) {
        return res.status(400).json({
          success: false,
          message: "Invalid editor ID.",
        });
      }

      const editor = await pool.query(
        `SELECT id
         FROM public.users
         WHERE id = $1 AND LOWER(role) = 'editor'`,
        [editorId]
      );

      if (editor.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Editor not found.",
        });
      }

      const result = await pool.query(
        `UPDATE public.editor_notifications
         SET is_read = TRUE
         WHERE editor_id = $1 AND is_read = FALSE`,
        [editorId]
      );

      return res.status(200).json({
        success: true,
        message: "All notifications marked as read.",
        updatedCount: result.rowCount,
      });
    } catch (error) {
      console.error("MARK ALL EDITOR NOTIFICATIONS ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Failed to update notifications.",
      });
    }
  }
);

// =====================================
// REPORTER NOTIFICATIONS - GET ALL
// =====================================
app.get("/api/notifications/reporter/:reporterId", async (req, res) => {
  try {
    const reporterID = validId(req.params.reporterId);

    if (!reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid reporter ID.",
      });
    }

    const reporter = await pool.query(
      `SELECT id
       FROM public.users
       WHERE id = $1
         AND LOWER(role) = 'reporter'
         AND LOWER(COALESCE(account_status, 'Inactive')) <> 'deleted'`,
      [reporterID]
    );

    if (reporter.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Reporter not found.",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         reporter_id,
         news_id,
         title,
         message,
         category,
         type,
         details,
         is_read AS "read",
         created_at
       FROM public.notifications
       WHERE reporter_id = $1
       ORDER BY created_at DESC`,
      [reporterID]
    );

    return res.status(200).json({
      success: true,
      notifications: result.rows,
    });
  } catch (error) {
    console.error("FETCH NOTIFICATIONS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch notifications.",
    });
  }
});

// =====================================
// MARK SINGLE NOTIFICATION AS READ
// =====================================
app.patch("/api/notifications/:id/read", async (req, res) => {
  try {
    const notificationID = validId(req.params.id);
    const reporterID = validId(req.body.reporterId);

    if (!notificationID || !reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification or reporter ID.",
      });
    }

    const result = await pool.query(
      `UPDATE public.notifications
       SET is_read = TRUE
       WHERE id = $1 AND reporter_id = $2
       RETURNING id, is_read AS "read"`,
      [notificationID, reporterID]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification: result.rows[0],
    });
  } catch (error) {
    console.error("MARK NOTIFICATION READ ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update notification.",
    });
  }
});

// =====================================
// MARK ALL REPORTER NOTIFICATIONS READ
// =====================================
app.patch(
  "/api/notifications/reporter/:reporterId/read-all",
  async (req, res) => {
    try {
      const reporterID = validId(req.params.reporterId);

      if (!reporterID) {
        return res.status(400).json({
          success: false,
          message: "Invalid reporter ID.",
        });
      }

      const result = await pool.query(
        `UPDATE public.notifications
         SET is_read = TRUE
         WHERE reporter_id = $1 AND is_read = FALSE
         RETURNING id`,
        [reporterID]
      );

      return res.status(200).json({
        success: true,
        message: "All notifications marked as read.",
        updatedCount: result.rowCount,
      });
    } catch (error) {
      console.error("MARK ALL NOTIFICATIONS READ ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Failed to update notifications.",
      });
    }
  }
);

// =====================================
// DELETE SINGLE REPORTER NOTIFICATION
// =====================================
app.delete("/api/notifications/:id", async (req, res) => {
  try {
    const notificationID = validId(req.params.id);
    const reporterID = validId(req.query.reporterId);

    if (!notificationID || !reporterID) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification or reporter ID.",
      });
    }

    const result = await pool.query(
      `DELETE FROM public.notifications
       WHERE id = $1 AND reporter_id = $2
       RETURNING id`,
      [notificationID, reporterID]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE NOTIFICATION ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete notification.",
    });
  }
});

// =====================================
// DELETE ALL READ NOTIFICATIONS
// =====================================
app.delete(
  "/api/notifications/reporter/:reporterId/read",
  async (req, res) => {
    try {
      const reporterID = validId(req.params.reporterId);

      if (!reporterID) {
        return res.status(400).json({
          success: false,
          message: "Invalid reporter ID.",
        });
      }

      const result = await pool.query(
        `DELETE FROM public.notifications
         WHERE reporter_id = $1 AND is_read = TRUE
         RETURNING id`,
        [reporterID]
      );

      return res.status(200).json({
        success: true,
        message: "Read notifications deleted successfully.",
        deletedCount: result.rowCount,
      });
    } catch (error) {
      console.error("DELETE READ NOTIFICATIONS ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Failed to delete read notifications.",
      });
    }
  }
);

// =====================================
// GET ALL REPORTERS FROM DATABASE
// =====================================

app.get(
  "/api/reporters",
  authenticateToken,
  authorizeRoles("channel_head", "editor"),
  async (req, res) => {
    try {
      const result = await pool.query(`
       SELECT
          u.id,
          u.full_name AS name,
          u.email,
          u.mobile,
          u.profile_image,
          u.joining_date,
          COALESCE(u.account_status, 'Inactive') AS status,

          COUNT(n.id)::int AS total,

          COUNT(n.id) FILTER (
            WHERE LOWER(COALESCE(n.status, '')) = 'pending'
          )::int AS pending,

          COUNT(n.id) FILTER (
            WHERE LOWER(COALESCE(n.status, '')) = 'approved'
          )::int AS approved,

          COUNT(n.id) FILTER (
            WHERE LOWER(COALESCE(n.status, '')) = 'rejected'
          )::int AS rejected,

          COUNT(n.id) FILTER (
            WHERE LOWER(COALESCE(n.status, '')) = 'published'
          )::int AS published

        FROM public.users u
        LEFT JOIN public.news n ON n.reporter_id = u.id
        WHERE LOWER(u.role) = 'reporter'
          AND LOWER(COALESCE(u.account_status, 'Inactive')) <> 'deleted'
        GROUP BY
          u.id,
          u.full_name,
          u.email,
          u.mobile,
          u.profile_image,
          u.joining_date,
          u.account_status
        ORDER BY u.id ASC
      `);

      const reporters = result.rows.map((reporter) => ({
        ...reporter,
        id: Number(reporter.id),
        reporterCode: `REP-${String(reporter.id).padStart(3, "0")}`,
        total: Number(reporter.total),
        pending: Number(reporter.pending),
        approved: Number(reporter.approved),
        rejected: Number(reporter.rejected),
        published: Number(reporter.published),
      }));

      return res.status(200).json({
        success: true,
        count: reporters.length,
        reporters,
      });
    } catch (error) {
      console.error("FETCH ALL REPORTERS ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch reporters from the database.",
      });
    }
  }
);
// =====================================
// CHANNEL HEAD - GET SINGLE REPORTER PROFILE
// =====================================

app.get(
  "/api/reporters/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const reporterId = validId(req.params.id);

      if (!reporterId) {
        return res.status(400).json({
          success: false,
          message: "Invalid reporter ID.",
        });
      }

      const result = await pool.query(
        `SELECT
          id,
          full_name,
          email,
          mobile,
          gender,
          date_of_birth,
          address,
          joining_date,
          account_status,
          profile_image,
          created_at
         FROM public.users
         WHERE id = $1
           AND LOWER(role) = 'reporter'
           AND LOWER(COALESCE(account_status, 'Inactive')) <> 'deleted'`,
        [reporterId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Reporter not found.",
        });
      }

      const reporter = result.rows[0];

      return res.status(200).json({
        success: true,
        reporter: {
          ...reporter,
          reporterCode: `REP-${String(reporter.id).padStart(3, "0")}`,
        },
      });
    } catch (error) {
      console.error("FETCH REPORTER PROFILE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch reporter profile.",
      });
    }
  }
);

// =====================================
// CHANNEL HEAD - TOP PERFORMING EDITORS
// =====================================

app.get(
  "/api/channel-head/top-editors",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name AS name,
          u.profile_image,

          COUNT(DISTINCT nr.news_id)::int AS total,

          COUNT(DISTINCT nr.news_id) FILTER (
            WHERE LOWER(TRIM(COALESCE(nr.status, ''))) = 'approved'
          )::int AS approved,

          COUNT(DISTINCT nr.news_id) FILTER (
            WHERE LOWER(TRIM(COALESCE(nr.status, ''))) = 'published'
          )::int AS published

        FROM public.users u

        LEFT JOIN public.news_reviews nr
          ON nr.editor_id = u.id

        WHERE LOWER(u.role) = 'editor'
          AND LOWER(COALESCE(u.account_status, 'Inactive')) <> 'deleted'

        GROUP BY
          u.id,
          u.full_name,
          u.profile_image

        ORDER BY
          published DESC,
          approved DESC,
          total DESC

        LIMIT 3
      `);

      return res.status(200).json({
        success: true,
        editors: result.rows.map((editor) => ({
          id: Number(editor.id),
          name: editor.name,
          profile_image: editor.profile_image,
          total: Number(editor.total),
          approved: Number(editor.approved),
          published: Number(editor.published),
        })),
      });

    } catch (error) {
      console.error("TOP EDITORS ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch top performing editors.",
      });
    }
  }
);



app.get(
  "/api/channel-head/top-reporters",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name AS name,
          u.profile_image,

          COUNT(n.id)::int AS total,

          COUNT(n.id) FILTER (
            WHERE LOWER(TRIM(COALESCE(n.status, ''))) = 'published'
          )::int AS published

        FROM public.users u

        LEFT JOIN public.news n
          ON n.reporter_id = u.id

        WHERE LOWER(u.role) = 'reporter'
          AND LOWER(COALESCE(u.account_status, 'Inactive')) <> 'deleted'

        GROUP BY
          u.id,
          u.full_name,
          u.profile_image

        ORDER BY
          published DESC,
          total DESC,
          u.id ASC

        LIMIT 3
      `);

      return res.status(200).json({
        success: true,
        reporters: result.rows.map((reporter) => ({
          id: Number(reporter.id),
          name: reporter.name,
          profile_image: reporter.profile_image,
          total: Number(reporter.total),
          published: Number(reporter.published),
        })),
      });

    } catch (error) {
      console.error("TOP REPORTERS ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch top performing reporters.",
      });
    }
  }
);

// =====================================
// CHANNEL HEAD - NEWS ACTIVITY API
// WEEKLY / MONTHLY
// =====================================
app.get("/api/channel-head/news-activity", async (req, res) => {
  try {
    const period =
      req.query.period === "Monthly" ? "Monthly" : "Weekly";

    const result = await pool.query(
      `
      WITH buckets AS (
        SELECT
          gs::date AS bucket_start,

          CASE
            WHEN $1 = 'Weekly'
              THEN gs::date + INTERVAL '1 day'
            ELSE (gs::date + INTERVAL '1 month')::date
          END AS bucket_end,

          CASE
            WHEN $1 = 'Weekly'
              THEN TO_CHAR(gs, 'Dy')
            ELSE TO_CHAR(gs, 'Mon')
          END AS label

        FROM generate_series(
          CASE
            WHEN $1 = 'Weekly'
              THEN CURRENT_DATE - INTERVAL '6 days'
            ELSE DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'
          END,
          CASE
            WHEN $1 = 'Weekly'
              THEN CURRENT_DATE
            ELSE DATE_TRUNC('month', CURRENT_DATE)
          END,
          CASE
            WHEN $1 = 'Weekly' THEN INTERVAL '1 day'
            ELSE INTERVAL '1 month'
          END
        ) AS gs
      )

      SELECT
        b.label,

        (
          SELECT COUNT(*)
          FROM public.news n
          WHERE n.created_at >= b.bucket_start
            AND n.created_at < b.bucket_end
        )::int AS submitted,

        (
          SELECT COUNT(*)
          FROM public.news n
          WHERE LOWER(n.status) = 'approved'
            AND n.updated_at >= b.bucket_start
            AND n.updated_at < b.bucket_end
        )::int AS approved,

        (
          SELECT COUNT(*)
          FROM public.news n
          WHERE LOWER(n.status) = 'published'
            AND n.updated_at >= b.bucket_start
            AND n.updated_at < b.bucket_end
        )::int AS published

      FROM buckets b
      ORDER BY b.bucket_start;
      `,
      [period]
    );

    return res.status(200).json({
      success: true,
      activity: {
        labels: result.rows.map((row) => row.label),
        submitted: result.rows.map((row) => row.submitted),
        approved: result.rows.map((row) => row.approved),
        published: result.rows.map((row) => row.published),
      },
    });
  } catch (error) {
    console.error("NEWS ACTIVITY ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch news activity.",
    });
  }
});

// =====================================
// CHANNEL HEAD - NEWS STATUS OVERVIEW API
// =====================================
app.get("/api/channel-head/news-status", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        CASE
          WHEN LOWER(status) = 'pending' THEN 'Pending Review'
          WHEN LOWER(status) = 'approved' THEN 'Approved'
          WHEN LOWER(status) = 'rejected' THEN 'Rejected'
          WHEN LOWER(status) = 'published' THEN 'Published'
          ELSE 'Other'
        END AS status_name,
        COUNT(*)::int AS total
      FROM public.news
      GROUP BY
        CASE
          WHEN LOWER(status) = 'pending' THEN 'Pending Review'
          WHEN LOWER(status) = 'approved' THEN 'Approved'
          WHEN LOWER(status) = 'rejected' THEN 'Rejected'
          WHEN LOWER(status) = 'published' THEN 'Published'
          ELSE 'Other'
        END
    `);

    const statusMap = {
      "Pending Review": 0,
      Approved: 0,
      Rejected: 0,
      Published: 0,
      Other: 0,
    };

    result.rows.forEach((row) => {
      statusMap[row.status_name] = Number(row.total);
    });

    const total = Object.values(statusMap).reduce(
      (sum, value) => sum + value,
      0
    );

    const statusData = [
      {
        label: "Pending Review",
        count: statusMap["Pending Review"],
        color: "pending",
      },
      {
        label: "Approved",
        count: statusMap.Approved,
        color: "approved",
      },
      {
        label: "Rejected",
        count: statusMap.Rejected,
        color: "rejected",
      },
      {
        label: "Published",
        count: statusMap.Published,
        color: "published",
      },
      {
        label: "Other",
        count: statusMap.Other,
        color: "other",
      },
    ];

    return res.status(200).json({
      success: true,
      total,
      statusData: statusData.map((item) => ({
        ...item,
        percentage:
          total > 0
            ? ((item.count / total) * 100).toFixed(1)
            : "0.0",
      })),
    });
  } catch (error) {
    console.error("NEWS STATUS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch news status.",
    });
  }
});

// =====================================
// CHANNEL HEAD DASHBOARD - STATISTICS API
// =====================================
app.get("/api/channel-head/dashboard-stats", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        (
          SELECT COUNT(*)
          FROM public.users
          WHERE LOWER(role) = 'reporter'
            AND LOWER(COALESCE(account_status, 'Inactive')) <> 'deleted'
        )::int AS total_reporters,

        (
          SELECT COUNT(*)
          FROM public.users
          WHERE LOWER(role) = 'editor'
        )::int AS total_editors,

        (
          SELECT COUNT(*)
          FROM public.news
        )::int AS total_news_submitted,

        (
          SELECT COUNT(*)
          FROM public.news
          WHERE LOWER(status) = 'published'
        )::int AS total_published_news
    `);

    return res.status(200).json({
      success: true,
      stats: result.rows[0],
    });
  } catch (error) {
    console.error("DASHBOARD STATS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch dashboard statistics.",
    });
  }
});

// =====================================
// CHANNEL HEAD - UPDATE REPORTER STATUS
// =====================================
app.patch(
  "/api/reporters/:id/status",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const reporterId = validId(req.params.id);
      const { status } = req.body;

      if (!reporterId) {
        return res.status(400).json({
          success: false,
          message: "Invalid reporter ID.",
        });
      }

      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account status.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET account_status = $1
         WHERE id = $2
           AND LOWER(role) = 'reporter'
           AND LOWER(COALESCE(account_status, 'Inactive')) <> 'deleted'
         RETURNING
           id,
           full_name,
           email,
           mobile,
           role,
           joining_date,
           account_status`,
        [status, reporterId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Reporter not found or already deleted.",
        });
      }

      return res.status(200).json({
        success: true,
        message: `Reporter ${status.toLowerCase()} successfully.`,
        reporter: result.rows[0],
      });
    } catch (error) {
      console.error("UPDATE REPORTER STATUS ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to update reporter status.",
      });
    }
  }
);
// =====================================
// CHANNEL HEAD - DELETE REPORTER
// SAFE SOFT DELETE
// =====================================
app.delete(
  "/api/reporters/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const reporterId = validId(req.params.id);

      if (!reporterId) {
        return res.status(400).json({
          success: false,
          message: "Invalid reporter ID.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET account_status = 'Deleted'
         WHERE id = $1
           AND LOWER(role) = 'reporter'
           AND LOWER(COALESCE(account_status, '')) <> 'deleted'
         RETURNING id, full_name`,
        [reporterId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Reporter not found or already deleted.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Reporter deleted successfully.",
        reporter: result.rows[0],
      });
    } catch (error) {
      console.error("DELETE REPORTER ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to delete reporter.",
      });
    }
  }
);

// =====================================
// CHANNEL HEAD - REPORTS & ANALYTICS API
// FETCH REAL DATABASE ANALYTICS
// =====================================
app.get("/api/channel-head/reports-analytics", async (req, res) => {
  try {
    const { startDate, endDate, format, reporterId, editorId } = req.query;

    const validDate = (value) => {
      if (!value) return null;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return undefined;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      ) {
        return undefined;
      }

      return value;
    };

    const cleanStartDate = validDate(startDate);
    const cleanEndDate = validDate(endDate);

    if (cleanStartDate === undefined || cleanEndDate === undefined) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    if (
      cleanStartDate &&
      cleanEndDate &&
      cleanStartDate > cleanEndDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date.",
      });
    }

    const cleanReporterId = reporterId
      ? validId(reporterId)
      : null;

    const cleanEditorId = editorId
      ? validId(editorId)
      : null;

    if (reporterId && !cleanReporterId) {
      return res.status(400).json({
        success: false,
        message: "Invalid reporter ID.",
      });
    }

    if (editorId && !cleanEditorId) {
      return res.status(400).json({
        success: false,
        message: "Invalid editor ID.",
      });
    }

    const allowedFormats = [
      "AV",
      "AVB",
      "TikTak",
      "WKT",
      "PKG",
      "One-to-One",
    ];

    const cleanFormat = format ? String(format).trim() : null;

    if (cleanFormat && !allowedFormats.includes(cleanFormat)) {
      return res.status(400).json({
        success: false,
        message: "Invalid news format.",
      });
    }

    const requestedPeriod = String(req.query.period || "Monthly");

    const period = ["Daily", "Weekly", "Monthly"].includes(
      requestedPeriod
    )
      ? requestedPeriod
      : "Monthly";

    const today = new Date();

    const todayUTC = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate()
      )
    );

    const toDateString = (date) =>
      date.toISOString().slice(0, 10);

    const trendEnd = cleanEndDate
      ? new Date(`${cleanEndDate}T00:00:00.000Z`)
      : todayUTC;

    let trendStart;

    if (cleanStartDate) {
      trendStart = new Date(
        `${cleanStartDate}T00:00:00.000Z`
      );
    } else {
      trendStart = new Date(trendEnd);

      if (period === "Daily") {
        trendStart.setUTCDate(trendStart.getUTCDate() - 6);
      } else if (period === "Weekly") {
        trendStart.setUTCDate(trendStart.getUTCDate() - 55);
      } else {
        trendStart.setUTCDate(1);
        trendStart.setUTCMonth(trendStart.getUTCMonth() - 5);
      }
    }

    if (period === "Weekly") {
      const day = trendStart.getUTCDay();
      const difference = day === 0 ? 6 : day - 1;

      trendStart.setUTCDate(
        trendStart.getUTCDate() - difference
      );
    } else if (period === "Monthly") {
      trendStart.setUTCDate(1);
    }

    const trendStartString = toDateString(trendStart);
    const trendEndString = toDateString(trendEnd);

    const interval =
      period === "Daily"
        ? "1 day"
        : period === "Weekly"
        ? "7 days"
        : "1 month";

    const queryParams = [
      cleanStartDate,
      cleanEndDate,
      cleanFormat,
      cleanReporterId,
      cleanEditorId,
    ];

    // -------------------------------------
    // 1. SUMMARY STATISTICS
    // -------------------------------------
    const statsResult = await pool.query(
      `
      SELECT
        COUNT(*)::int AS "totalNews",

        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'approved'
        )::int AS approved,

        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'rejected'
        )::int AS rejected,

        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'published'
        )::int AS published,

        COUNT(*) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'pending'
        )::int AS pending

      FROM public.news n

      WHERE
        ($1::date IS NULL OR n.created_at >= $1::date)

        AND (
          $2::date IS NULL
          OR n.created_at < ($2::date + INTERVAL '1 day')
        )

        AND ($3::text IS NULL OR n.news_format = $3)

        AND ($4::int IS NULL OR n.reporter_id = $4)

        AND (
          $5::int IS NULL
          OR EXISTS (
            SELECT 1
            FROM public.news_reviews nr
            WHERE nr.news_id = n.id
              AND nr.editor_id = $5
          )
        )
      `,
      queryParams
    );

    // -------------------------------------
    // 2. NEWS FORMAT DISTRIBUTION
    // -------------------------------------
    const formatResult = await pool.query(
      `
      SELECT
        n.news_format AS format,
        COUNT(*)::int AS count

      FROM public.news n

      WHERE
        ($1::date IS NULL OR n.created_at >= $1::date)

        AND (
          $2::date IS NULL
          OR n.created_at < ($2::date + INTERVAL '1 day')
        )

        AND ($3::text IS NULL OR n.news_format = $3)

        AND ($4::int IS NULL OR n.reporter_id = $4)

        AND (
          $5::int IS NULL
          OR EXISTS (
            SELECT 1
            FROM public.news_reviews nr
            WHERE nr.news_id = n.id
              AND nr.editor_id = $5
          )
        )

      GROUP BY n.news_format
      ORDER BY count DESC
      `,
      queryParams
    );

    // -------------------------------------
    // 3. REPORTER PERFORMANCE
    // -------------------------------------
    const reporterResult = await pool.query(
      `
      SELECT
        u.id AS reporter_id,
        u.full_name AS name,

        COUNT(n.id)::int AS total,

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'approved'
        )::int AS approved,

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'rejected'
        )::int AS rejected,

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(n.status, '')) = 'published'
        )::int AS published,

        CASE
          WHEN COUNT(n.id) = 0 THEN 0
          ELSE ROUND(
            (
              COUNT(n.id) FILTER (
                WHERE LOWER(COALESCE(n.status, ''))
                IN ('approved', 'published')
              )::numeric / COUNT(n.id)
            ) * 100
          )::int
        END AS performance

      FROM public.users u

      LEFT JOIN public.news n
        ON n.reporter_id = u.id

        AND ($1::date IS NULL OR n.created_at >= $1::date)

        AND (
          $2::date IS NULL
          OR n.created_at < ($2::date + INTERVAL '1 day')
        )

        AND ($3::text IS NULL OR n.news_format = $3)

        AND (
          $5::int IS NULL
          OR EXISTS (
            SELECT 1
            FROM public.news_reviews nr
            WHERE nr.news_id = n.id
              AND nr.editor_id = $5
          )
        )

      WHERE LOWER(u.role) = 'reporter'
        AND LOWER(COALESCE(u.account_status, 'Inactive')) <> 'deleted'
        AND ($4::int IS NULL OR u.id = $4)

      GROUP BY u.id, u.full_name
      ORDER BY total DESC, u.full_name ASC
      `,
      queryParams
    );

    // -------------------------------------
    // 4. EDITOR PERFORMANCE
    // -------------------------------------
    const editorResult = await pool.query(
      `
      SELECT
        u.id AS editor_id,
        u.full_name AS name,

        COUNT(n.id)::int AS "totalReviewed",

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(nr.status, '')) = 'approved'
        )::int AS approved,

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(nr.status, '')) = 'rejected'
        )::int AS rejected,

        COUNT(n.id) FILTER (
          WHERE LOWER(COALESCE(nr.status, '')) = 'published'
        )::int AS published,

        COALESCE(
          ROUND(
            AVG(
              EXTRACT(
                EPOCH FROM (nr.reviewed_at - n.created_at)
              ) / 3600
            )::numeric,
            1
          )::text || ' hrs',
          'N/A'
        ) AS "avgReviewTime"

      FROM public.users u

      LEFT JOIN public.news_reviews nr
        ON nr.editor_id = u.id

        AND ($1::date IS NULL OR nr.reviewed_at >= $1::date)

        AND (
          $2::date IS NULL
          OR nr.reviewed_at < ($2::date + INTERVAL '1 day')
        )

      LEFT JOIN public.news n
        ON n.id = nr.news_id

        AND ($3::text IS NULL OR n.news_format = $3)

        AND ($4::int IS NULL OR n.reporter_id = $4)

      WHERE LOWER(u.role) = 'editor'
        AND ($5::int IS NULL OR u.id = $5)

      GROUP BY u.id, u.full_name
      ORDER BY "totalReviewed" DESC, u.full_name ASC
      `,
      queryParams
    );

    // -------------------------------------
    // 5. DAILY / WEEKLY / MONTHLY NEWS TREND
    // -------------------------------------
    const trendResult = await pool.query(
      `
      WITH buckets AS (
        SELECT
          gs::date AS bucket_start,

          CASE
            WHEN $8 = '1 day'
              THEN gs::date + INTERVAL '1 day'
            WHEN $8 = '7 days'
              THEN gs::date + INTERVAL '7 days'
            ELSE (gs::date + INTERVAL '1 month')::date
          END AS bucket_end

        FROM generate_series(
          $6::date,
          $7::date,
          $8::interval
        ) AS gs
      )

      SELECT
        CASE
          WHEN $9 = 'Daily'
            THEN TO_CHAR(b.bucket_start, 'DD Mon')

          WHEN $9 = 'Weekly'
            THEN 'Week ' || ROW_NUMBER() OVER (
              ORDER BY b.bucket_start
            )

          ELSE TO_CHAR(b.bucket_start, 'Mon YYYY')
        END AS month,

        (
          SELECT COUNT(*)
          FROM public.news n
          WHERE n.created_at >= b.bucket_start
            AND n.created_at < b.bucket_end

            AND ($1::date IS NULL OR n.created_at >= $1::date)

            AND (
              $2::date IS NULL
              OR n.created_at < ($2::date + INTERVAL '1 day')
            )

            AND ($3::text IS NULL OR n.news_format = $3)

            AND ($4::int IS NULL OR n.reporter_id = $4)

            AND (
              $5::int IS NULL
              OR EXISTS (
                SELECT 1
                FROM public.news_reviews nr
                WHERE nr.news_id = n.id
                  AND nr.editor_id = $5
              )
            )
        )::int AS submitted,

        (
          SELECT COUNT(*)
          FROM public.news_reviews nr
          JOIN public.news n ON n.id = nr.news_id

          WHERE LOWER(nr.status) = 'approved'
            AND nr.reviewed_at >= b.bucket_start
            AND nr.reviewed_at < b.bucket_end

            AND ($1::date IS NULL OR nr.reviewed_at >= $1::date)

            AND (
              $2::date IS NULL
              OR nr.reviewed_at < ($2::date + INTERVAL '1 day')
            )

            AND ($3::text IS NULL OR n.news_format = $3)

            AND ($4::int IS NULL OR n.reporter_id = $4)

            AND ($5::int IS NULL OR nr.editor_id = $5)
        )::int AS approved,

        (
          SELECT COUNT(*)
          FROM public.news_reviews nr
          JOIN public.news n ON n.id = nr.news_id

          WHERE LOWER(nr.status) = 'published'
            AND nr.reviewed_at >= b.bucket_start
            AND nr.reviewed_at < b.bucket_end

            AND ($1::date IS NULL OR nr.reviewed_at >= $1::date)

            AND (
              $2::date IS NULL
              OR nr.reviewed_at < ($2::date + INTERVAL '1 day')
            )

            AND ($3::text IS NULL OR n.news_format = $3)

            AND ($4::int IS NULL OR n.reporter_id = $4)

            AND ($5::int IS NULL OR nr.editor_id = $5)
        )::int AS published

      FROM buckets b
      ORDER BY b.bucket_start
      `,
      [
        ...queryParams,
        trendStartString,
        trendEndString,
        interval,
        period,
      ]
    );

    // -------------------------------------
    // 6. RECENT EDITOR ACTIVITY
    // -------------------------------------
    const activityResult = await pool.query(
  `
  SELECT
    TO_CHAR(days.day, 'Dy') AS date,

    COUNT(n.id) FILTER (
      WHERE n.status = 'Pending'
    )::int AS submitted,

    COUNT(n.id) FILTER (
      WHERE n.status = 'Approved'
    )::int AS approved,

    COUNT(n.id) FILTER (
      WHERE n.status = 'Published'
    )::int AS published

  FROM generate_series(
    CURRENT_DATE - INTERVAL '6 days',
    CURRENT_DATE,
    INTERVAL '1 day'
  ) AS days(day)

  LEFT JOIN public.news n
    ON n.created_at >= days.day
    AND n.created_at < days.day + INTERVAL '1 day'

  GROUP BY days.day
  ORDER BY days.day
  `
);

    // -------------------------------------
    // FINAL RESPONSE
    // -------------------------------------
    return res.status(200).json({
      success: true,
      stats: statsResult.rows[0],
      formatDistribution: formatResult.rows,
      reporterPerformance: reporterResult.rows,
      editorPerformance: editorResult.rows,
      monthlyTrend: trendResult.rows,
      recentActivity: activityResult.rows,
    });
  } catch (error) {
    console.error("REPORTS ANALYTICS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch reports and analytics data.",
    });
  }
});
// =====================================
// CHANNEL HEAD - SINGLE EDITOR PROFILE
// WITH ALL REVIEWED NEWS
// =====================================

app.get(
  "/api/channel-head/editors/:id/profile",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const editorId = validId(req.params.id);

      if (!editorId) {
        return res.status(400).json({
          success: false,
          message: "Invalid editor ID.",
        });
      }

      // 1. EDITOR PROFILE
      const editorResult = await pool.query(
        `SELECT
          id,
          full_name,
          email,
          mobile,
          role,
          account_status,
          joining_date,
          created_at,
          date_of_birth,
          address,
          gender,
          profile_image
         FROM public.users
         WHERE id = $1
           AND LOWER(role) = 'editor'`,
        [editorId]
      );

      if (editorResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Editor not found.",
        });
      }

      // 2. ALL NEWS REVIEWED BY THIS EDITOR
      // Latest review record for each news item

      const newsResult = await pool.query(
        `SELECT DISTINCT ON (n.id)
          n.id AS news_id,

          COALESCE(
            to_jsonb(n)->>'title',
            to_jsonb(n)->>'news_title',
            to_jsonb(n)->>'headline',
            n.news_slug,
            'Untitled News'
          ) AS news_title,

          n.news_slug,
          n.news_format,
          n.status AS current_news_status,
          n.created_at AS news_created_at,
          n.updated_at AS news_updated_at,
          n.reporter_id,

          reporter.full_name AS reporter_name,

          nr.status AS review_status,
          nr.reviewed_at,
          nr.editor_feedback

         FROM public.news_reviews nr

         INNER JOIN public.news n
           ON n.id = nr.news_id

         LEFT JOIN public.users reporter
           ON reporter.id = n.reporter_id

         WHERE nr.editor_id = $1

         ORDER BY
           n.id,
           nr.reviewed_at DESC NULLS LAST,
           nr.id DESC`,
        [editorId]
      );

      // 3. SORT LATEST REVIEW FIRST
      const reviewedNews = newsResult.rows.sort(
        (a, b) =>
          new Date(b.reviewed_at || 0) -
          new Date(a.reviewed_at || 0)
      );

      // 4. SUMMARY
      const summary = {
        totalReviewed: reviewedNews.length,

        approved: reviewedNews.filter(
          (item) =>
            String(item.review_status || "").toLowerCase() === "approved"
        ).length,

        rejected: reviewedNews.filter(
          (item) =>
            String(item.review_status || "").toLowerCase() === "rejected"
        ).length,

        published: reviewedNews.filter(
          (item) =>
            String(item.current_news_status || "").toLowerCase() === "published"
        ).length,

        pending: reviewedNews.filter(
          (item) =>
            String(item.review_status || "").toLowerCase() === "pending"
        ).length,
      };

      // 5. RESPONSE
      return res.status(200).json({
        success: true,
        editor: editorResult.rows[0],
        reviewedNews,
        summary,
      });

    } catch (error) {
      console.error("EDITOR PROFILE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch editor profile.",
      });
    }
  }
);

// =====================================
// CHANNEL HEAD - FETCH ALL EDITORS
// =====================================


app.get(
  "/api/channel-head/editors",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name AS name,
          u.email,
          u.mobile,
          u.profile_image,
          u.joining_date,
          COALESCE(u.account_status, 'Active') AS status,

          COUNT(nr.id)::int AS total_reviewed,

          COUNT(nr.id) FILTER (
            WHERE LOWER(COALESCE(nr.status, '')) = 'approved'
          )::int AS approved,

          COUNT(nr.id) FILTER (
            WHERE LOWER(COALESCE(nr.status, '')) = 'rejected'
          )::int AS rejected,

          COUNT(nr.id) FILTER (
            WHERE LOWER(COALESCE(nr.status, '')) = 'published'
          )::int AS published,

          COALESCE(
            ROUND(
              AVG(
                EXTRACT(EPOCH FROM (nr.reviewed_at - n.created_at)) / 3600
              )::numeric,
              1
            )::text || ' hrs',
            'N/A'
          ) AS avg_review_time

        FROM public.users u

        LEFT JOIN public.news_reviews nr
          ON nr.editor_id = u.id

        LEFT JOIN public.news n
          ON n.id = nr.news_id

        WHERE LOWER(u.role) = 'editor'

        GROUP BY
          u.id,
          u.full_name,
          u.email,
          u.mobile,
          u.profile_image,
          u.joining_date,
          u.account_status

        ORDER BY u.id DESC
      `);

      const editors = result.rows.map((editor) => ({
        ...editor,
        id: Number(editor.id),
        editorCode: `EDT-${String(editor.id).padStart(3, "0")}`,
        total_reviewed: Number(editor.total_reviewed),
        approved: Number(editor.approved),
        rejected: Number(editor.rejected),
        published: Number(editor.published),
      }));

      const summary = editors.reduce(
        (acc, editor) => {
          acc.totalEditors += 1;

          if (String(editor.status).toLowerCase() === "active") {
            acc.activeEditors += 1;
          } else {
            acc.inactiveEditors += 1;
          }

          acc.totalReviewed += editor.total_reviewed;
          acc.totalApproved += editor.approved;
          acc.totalRejected += editor.rejected;

          return acc;
        },
        {
          totalEditors: 0,
          activeEditors: 0,
          inactiveEditors: 0,
          totalReviewed: 0,
          totalApproved: 0,
          totalRejected: 0,
        }
      );

      return res.status(200).json({
        success: true,
        summary,
        editors,
      });
    } catch (error) {
      console.error("FETCH EDITORS ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch editors.",
      });
    }
  }
);


// =====================================
// CHANNEL HEAD - ADD NEW EDITOR
// =====================================

app.post(
  "/api/channel-head/editors",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const {
        full_name,
        email,
        mobile,
        password,
        joining_date,
      } = req.body;

      if (
        typeof full_name !== "string" ||
        typeof email !== "string" ||
        typeof mobile !== "string" ||
        typeof password !== "string" ||
        !full_name.trim() ||
        !email.trim() ||
        !mobile.trim() ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message: "Please fill all required fields.",
        });
      }

      const cleanName = full_name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanMobile = mobile.trim();

      if (cleanName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Name must be 100 characters or fewer.",
        });
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
        cleanEmail.length > 150
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address.",
        });
      }

      if (!/^\d{10}$/.test(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number.",
        });
      }

      const passwordValid =
        password.length >= 8 &&
        /[A-Z]/.test(password) &&
        /[a-z]/.test(password) &&
        /[0-9]/.test(password) &&
        /[^A-Za-z0-9]/.test(password);

      if (!passwordValid) {
        return res.status(400).json({
          success: false,
          message:
            "Password must contain at least 8 characters, uppercase, lowercase, number and special character.",
        });
      }

      const cleanJoiningDate =
        joining_date || new Date().toISOString().slice(0, 10);

      if (
        typeof cleanJoiningDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(cleanJoiningDate) ||
        Number.isNaN(Date.parse(cleanJoiningDate))
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid joining date.",
        });
      }

      const existingUser = await pool.query(
        `SELECT id
         FROM public.users
         WHERE LOWER(email) = $1`,
        [cleanEmail]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "This email is already registered.",
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO public.users
          (
            full_name,
            email,
            mobile,
            password_hash,
            role,
            joining_date,
            account_status
          )
         VALUES ($1, $2, $3, $4, 'editor', $5, 'Active')
         RETURNING
           id,
           full_name AS name,
           email,
           mobile,
           role,
           joining_date,
           account_status AS status`,
        [
          cleanName,
          cleanEmail,
          cleanMobile,
          passwordHash,
          cleanJoiningDate,
        ]
      );

      const editor = result.rows[0];

      await createChannelHeadNotification({
        title: "New Editor Added",
        message: `${editor.name} has been added as a new editor.`,
        category: "Editor Updates",
        type: "success",
        details: `Editor: ${editor.name}\nEmail: ${editor.email}`,
      });

      return res.status(201).json({
        success: true,
        message: "Editor added successfully.",
        editor: {
          ...editor,
          id: Number(editor.id),
          editorCode: `EDT-${String(editor.id).padStart(3, "0")}`,
          total_reviewed: 0,
          approved: 0,
          rejected: 0,
          published: 0,
          avg_review_time: "N/A",
        },
      });
    } catch (error) {
      console.error("ADD EDITOR ERROR:", error.message);

      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "This email is already registered.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to add editor.",
      });
    }
  }
);


app.post(
  "/api/channel-head/reporters",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const {
        full_name,
        email,
        mobile,
        password,
        joining_date,
      } = req.body;

      if (
        typeof full_name !== "string" ||
        typeof email !== "string" ||
        typeof mobile !== "string" ||
        typeof password !== "string" ||
        !full_name.trim() ||
        !email.trim() ||
        !mobile.trim() ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message: "Please fill all required fields.",
        });
      }

      const cleanName = full_name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanMobile = mobile.trim();

      if (cleanName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Name must be 100 characters or fewer.",
        });
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
        cleanEmail.length > 150
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address.",
        });
      }

      if (!/^\d{10}$/.test(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number.",
        });
      }

      const passwordValid =
        password.length === 8 &&
        /[A-Z]/.test(password) &&
        /[a-z]/.test(password) &&
        /[0-9]/.test(password) &&
        /[^A-Za-z0-9]/.test(password);

      if (!passwordValid) {
        return res.status(400).json({
          success: false,
          message:
            "Password must be exactly 8 characters and contain uppercase, lowercase, number and special character.",
        });
      }

      const cleanJoiningDate = joining_date;

      if (
        typeof cleanJoiningDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(cleanJoiningDate) ||
        Number.isNaN(Date.parse(cleanJoiningDate))
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid joining date.",
        });
      }

      const existingUser = await pool.query(
        `SELECT id
         FROM public.users
         WHERE LOWER(email) = $1`,
        [cleanEmail]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "This email is already registered.",
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO public.users
          (
            full_name,
            email,
            mobile,
            password_hash,
            role,
            joining_date,
            account_status
          )
         VALUES ($1, $2, $3, $4, 'reporter', $5, 'Active')
         RETURNING
           id,
           full_name AS name,
           email,
           mobile,
           role,
           joining_date,
           account_status AS status`,
        [
          cleanName,
          cleanEmail,
          cleanMobile,
          passwordHash,
          cleanJoiningDate,
        ]
      );

      const reporter = result.rows[0];

      await createChannelHeadNotification({
        title: "New Reporter Added",
        message: `${reporter.name} has been added as a new reporter.`,
        category: "Reporter Updates",
        type: "success",
        details: `Reporter: ${reporter.name}\nEmail: ${reporter.email}`,
      });

      return res.status(201).json({
        success: true,
        message: "Reporter added successfully.",
        reporter: {
          ...reporter,
          id: Number(reporter.id),
          reporterCode: `REP-${String(reporter.id).padStart(3, "0")}`,
        },
      });
    } catch (error) {
      console.error("ADD REPORTER ERROR:", error.message);

      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "This email is already registered.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to add reporter.",
      });
    }
  }
);


// =====================================
// CHANNEL HEAD - UPDATE EDITOR STATUS
// =====================================
app.patch(
  "/api/channel-head/editors/:id/status",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const editorId = validId(req.params.id);
      const { status } = req.body;

      if (!editorId) {
        return res.status(400).json({
          success: false,
          message: "Invalid editor ID.",
        });
      }

      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account status.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET account_status = $1
         WHERE id = $2
           AND LOWER(role) = 'editor'
         RETURNING
           id,
           full_name AS name,
           email,
           mobile,
           role,
           joining_date,
           account_status AS status`,
        [status, editorId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Editor not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: `Editor ${status.toLowerCase()} successfully.`,
        editor: result.rows[0],
      });
    } catch (error) {
      console.error("UPDATE EDITOR STATUS ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to update editor status.",
      });
    }
  }
);
// =====================================
// CHANNEL HEAD - PERMANENTLY DELETE EDITOR
// DELETE EDITOR AND ALL DIRECTLY LINKED DATA
// =====================================
app.delete(
  "/api/channel-head/editors/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    let client;

    try {
      const editorId = validId(req.params.id);

      if (!editorId) {
        return res.status(400).json({
          success: false,
          message: "Invalid editor ID.",
        });
      }

      client = await pool.connect();
      await client.query("BEGIN");

      const editorResult = await client.query(
        `SELECT id, full_name
         FROM public.users
         WHERE id = $1
           AND LOWER(role) = 'editor'
         FOR UPDATE`,
        [editorId]
      );

      if (editorResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          success: false,
          message: "Editor not found.",
        });
      }

      const editor = editorResult.rows[0];

      const dependencyResult = await client.query(`
        SELECT DISTINCT
          child_ns.nspname AS schema_name,
          child.relname AS table_name,
          child_att.attname AS column_name

        FROM pg_constraint fk

        JOIN pg_class child
          ON child.oid = fk.conrelid

        JOIN pg_namespace child_ns
          ON child_ns.oid = child.relnamespace

        JOIN LATERAL
          unnest(fk.conkey) WITH ORDINALITY
          AS child_key(attnum, ord)
          ON TRUE

        JOIN LATERAL
          unnest(fk.confkey) WITH ORDINALITY
          AS parent_key(attnum, ord)
          ON parent_key.ord = child_key.ord

        JOIN pg_attribute child_att
          ON child_att.attrelid = child.oid
         AND child_att.attnum = child_key.attnum

        JOIN pg_attribute parent_att
          ON parent_att.attrelid = fk.confrelid
         AND parent_att.attnum = parent_key.attnum

        WHERE fk.contype = 'f'
          AND fk.confrelid = 'public.users'::regclass
          AND parent_att.attname = 'id'
          AND child.relkind IN ('r', 'p')
          AND NOT (
            child_ns.nspname = 'public'
            AND child.relname = 'users'
          )

        ORDER BY schema_name, table_name, column_name
      `);

      let deletedRecords = 0;

      for (const dependency of dependencyResult.rows) {
        const schema = `"${dependency.schema_name.replace(/"/g, '""')}"`;
        const table = `"${dependency.table_name.replace(/"/g, '""')}"`;
        const column = `"${dependency.column_name.replace(/"/g, '""')}"`;

        const deleteResult = await client.query(
          `DELETE FROM ${schema}.${table}
           WHERE ${column} = $1`,
          [editorId]
        );

        deletedRecords += deleteResult.rowCount;
      }

      const deleteEditorResult = await client.query(
        `DELETE FROM public.users
         WHERE id = $1
           AND LOWER(role) = 'editor'
         RETURNING id, full_name`,
        [editorId]
      );

      if (deleteEditorResult.rows.length === 0) {
        throw new Error("Editor account could not be deleted.");
      }

      await client.query("COMMIT");

      return res.status(200).json({
        success: true,
        message: "Editor account and linked records permanently deleted.",
        deletedEditor: deleteEditorResult.rows[0],
        deletedLinkedRecords: deletedRecords,
      });

    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("EDITOR DELETE ROLLBACK ERROR:", rollbackError.message);
        }
      }

      console.error("PERMANENT EDITOR DELETE ERROR:", error.message);

      if (error.code === "23503") {
        return res.status(409).json({
          success: false,
          message:
            "Editor could not be deleted because another database dependency still exists. No records were deleted.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to permanently delete editor.",
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

// ==========================================
// GET CHANNEL HEAD PROFILE
// ==========================================
app.get(
  "/api/channel-head/profile/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          message: "Invalid user ID.",
        });
      }

      if (Number(req.user.id) !== id) {
        return res.status(403).json({
          message: "Unauthorized access.",
        });
      }

      const result = await pool.query(
        `SELECT
          id,
          full_name,
          email,
          mobile,
          role,
          account_status,
          created_at,
          joining_date,
          date_of_birth,
          address,
          gender,
          profile_image
         FROM public.users
         WHERE id = $1
         AND LOWER(role) = 'channel_head'`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Channel Head profile not found.",
        });
      }

      return res.status(200).json({
        message: "Profile fetched successfully.",
        profile: result.rows[0],
      });
    } catch (error) {
      console.error("Channel Head Profile GET Error:", error);

      return res.status(500).json({
        message: "Failed to fetch profile.",
      });
    }
  }
);


// ==========================================
// UPDATE CHANNEL HEAD PROFILE + EMAIL
// ==========================================
app.put(
  "/api/channel-head/profile/:id",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      const {
        email,
        date_of_birth,
        address,
        gender,
      } = req.body;

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          message: "Invalid user ID.",
        });
      }

      if (Number(req.user.id) !== id) {
        return res.status(403).json({
          message: "Unauthorized access.",
        });
      }

      const hasEmail = Object.prototype.hasOwnProperty.call(
        req.body,
        "email"
      );

      const hasDob = Object.prototype.hasOwnProperty.call(
        req.body,
        "date_of_birth"
      );

      const hasAddress = Object.prototype.hasOwnProperty.call(
        req.body,
        "address"
      );

      const hasGender = Object.prototype.hasOwnProperty.call(
        req.body,
        "gender"
      );

      if (!hasEmail && !hasDob && !hasAddress && !hasGender) {
        return res.status(400).json({
          message: "No profile information provided.",
        });
      }

      // EMAIL VALIDATION
      let cleanEmail = null;

      if (hasEmail) {
        if (typeof email !== "string") {
          return res.status(400).json({
            message: "Please enter a valid email address.",
          });
        }

        cleanEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return res.status(400).json({
            message: "Please enter a valid email address.",
          });
        }

        // Check whether email already exists
        const emailCheck = await pool.query(
          `SELECT id
           FROM public.users
           WHERE LOWER(email) = LOWER($1)
           AND id != $2
           LIMIT 1`,
          [cleanEmail, id]
        );

        if (emailCheck.rows.length > 0) {
          return res.status(409).json({
            message: "This email address is already registered.",
          });
        }
      }

      // DATE VALIDATION
      if (hasDob) {
        if (
          date_of_birth !== null &&
          date_of_birth !== "" &&
          (
            typeof date_of_birth !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)
          )
        ) {
          return res.status(400).json({
            message: "Invalid date of birth format.",
          });
        }
      }

      // ADDRESS VALIDATION
      if (hasAddress && typeof address !== "string") {
        return res.status(400).json({
          message: "Address must be valid text.",
        });
      }

      // GENDER VALIDATION
      if (hasGender && typeof gender !== "string") {
        return res.status(400).json({
          message: "Gender must be valid text.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET
           email = CASE WHEN $1 THEN $2 ELSE email END,
           date_of_birth = CASE WHEN $3 THEN $4::date ELSE date_of_birth END,
           address = CASE WHEN $5 THEN $6 ELSE address END,
           gender = CASE WHEN $7 THEN $8 ELSE gender END
         WHERE id = $9
         AND LOWER(role) = 'channel_head'
         RETURNING
           id,
           full_name,
           email,
           mobile,
           role,
           account_status,
           created_at,
           joining_date,
           date_of_birth,
           address,
           gender,
           profile_image`,
        [
          hasEmail,
          cleanEmail,
          hasDob,
          hasDob ? date_of_birth || null : null,
          hasAddress,
          hasAddress ? address.trim() : null,
          hasGender,
          hasGender ? gender.trim() : null,
          id,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Channel Head profile not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: hasEmail
          ? "Email updated successfully."
          : "Profile updated successfully.",
        profile: result.rows[0],
      });

    } catch (error) {
      console.error("Channel Head Profile UPDATE Error:", error);

      if (error.code === "23505") {
        return res.status(409).json({
          message: "This email address is already registered.",
        });
      }

      return res.status(500).json({
        message: "Failed to update profile.",
      });
    }
  }
);


// ==========================================
// CHANGE CHANNEL HEAD PASSWORD
// KEEP THIS ROUTE ONLY ONCE
// ==========================================
app.put(
  "/api/channel-head/profile/:id/password",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { currentPassword, newPassword } = req.body;

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
      }

      if (Number(req.user.id) !== id) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to change this password.",
        });
      }

      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        !currentPassword ||
        !newPassword
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter current and new password.",
        });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 8 characters.",
        });
      }

      if (currentPassword === newPassword) {
        return res.status(400).json({
          success: false,
          message: "New password must be different from current password.",
        });
      }

      const userResult = await pool.query(
        `SELECT id, password_hash
         FROM public.users
         WHERE id = $1
         AND LOWER(role) = 'channel_head'`,
        [id]
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Channel Head account not found.",
        });
      }

      const user = userResult.rows[0];

      const passwordMatch = await bcrypt.compare(
        currentPassword,
        user.password_hash
      );

      if (!passwordMatch) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }

      const newPasswordHash = await bcrypt.hash(newPassword, 12);

      await pool.query(
        `UPDATE public.users
         SET password_hash = $1
         WHERE id = $2
         AND LOWER(role) = 'channel_head'`,
        [newPasswordHash, id]
      );

      return res.status(200).json({
        success: true,
        message: "Password changed successfully.",
      });

    } catch (error) {
      console.error("Channel Head Password Update Error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to change password.",
      });
    }
  }
);
// =====================================
// CHANNEL HEAD PROFILE PHOTO API
// =====================================

app.put("/api/channel-head/profile/:id/photo", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { profile_image } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid user ID."
      });
    }

    // Allow null for deleting the photo
    if (
      profile_image !== null &&
      (
        typeof profile_image !== "string" ||
        !/^data:image\/(jpeg|png|webp);base64,/.test(profile_image) ||
        profile_image.length > 4500000
      )
    ) {
      return res.status(400).json({
        message: "Invalid image. Use JPG, PNG or WEBP up to 3 MB."
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET profile_image = $1
       WHERE id = $2
       AND LOWER(role) = 'channel_head'
       RETURNING profile_image`,
      [profile_image, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Channel Head not found."
      });
    }

    res.status(200).json({
      message: profile_image
        ? "Profile photo saved successfully."
        : "Profile photo deleted successfully.",
      profile_image: result.rows[0].profile_image
    });

  } catch (error) {
    console.error("Profile Photo Error:", error);

    res.status(500).json({
      message: "Failed to update profile photo."
    });
  }
});


// =====================================
// REPORTER BILLING SUMMARY API
// =====================================


app.get("/api/channel-head/billing/reporters", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  
  try {
    const { month } = req.query;

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({
        message: "Please provide month in YYYY-MM format."
      });
    }

    // 1. Reporter list with format-wise billing
    const reporterResult = await pool.query(
      `SELECT
          u.id AS reporter_id,
          u.full_name,
          u.email,

          COUNT(n.id)::INTEGER AS total_news,

          COALESCE(SUM(r.rate_amount), 0) AS total_amount

       FROM users u

       LEFT JOIN news n
          ON n.reporter_id = u.id
          AND n.status = 'Published'
          AND n.approved_at IS NOT NULL
          AND n.published_at IS NOT NULL
          AND TO_CHAR(n.published_at, 'YYYY-MM') = $1

       LEFT JOIN reporter_format_rates r
          ON r.news_format = n.news_format
          AND r.is_active = TRUE

       WHERE LOWER(u.role) = 'reporter'
         AND LOWER(COALESCE(u.account_status, 'active')) = 'active'

       GROUP BY u.id, u.full_name, u.email
       ORDER BY u.full_name`,
      [month]
    );

    // 2. Format-wise billing details
    const formatResult = await pool.query(
      `SELECT
          n.reporter_id,
          n.news_format,
          COUNT(n.id)::INTEGER AS quantity,
          r.rate_amount,
          COUNT(n.id) * r.rate_amount AS total_amount

       FROM news n

       INNER JOIN users u
          ON u.id = n.reporter_id

       INNER JOIN reporter_format_rates r
          ON r.news_format = n.news_format
          AND r.is_active = TRUE

       WHERE LOWER(u.role) = 'reporter'
         AND LOWER(COALESCE(u.account_status, 'active')) = 'active'
         AND n.status = 'Published'
         AND n.approved_at IS NOT NULL
         AND n.published_at IS NOT NULL
         AND TO_CHAR(n.published_at, 'YYYY-MM') = $1

       GROUP BY n.reporter_id, n.news_format, r.rate_amount
       ORDER BY n.reporter_id, n.news_format`,
      [month]
    );

    // 3. Individual eligible news details
    const newsResult = await pool.query(
      `SELECT
          n.id AS news_id,
          n.reporter_id,
          u.full_name AS reporter_name,
          n.news_slug AS news_title,
          n.news_format,
          r.rate_amount,
          n.status,
          n.approved_at,
          n.published_at

       FROM news n

       INNER JOIN users u
          ON u.id = n.reporter_id

       INNER JOIN reporter_format_rates r
          ON r.news_format = n.news_format
          AND r.is_active = TRUE

       WHERE LOWER(u.role) = 'reporter'
         AND LOWER(COALESCE(u.account_status, 'active')) = 'active'
         AND n.status = 'Published'
         AND n.approved_at IS NOT NULL
         AND n.published_at IS NOT NULL
         AND TO_CHAR(n.published_at, 'YYYY-MM') = $1

       ORDER BY n.reporter_id, n.published_at DESC`,
      [month]
    );

    // 4. Combine all details reporter-wise
    const reporters = reporterResult.rows.map((reporter) => ({
      ...reporter,

      format_details: formatResult.rows.filter(
        (item) => item.reporter_id === reporter.reporter_id
      ),

      eligible_news: newsResult.rows.filter(
        (item) => item.reporter_id === reporter.reporter_id
      )
    }));

    return res.status(200).json({
      message: "Reporter billing details fetched successfully.",
      month,
      reporters
    });

  } catch (error) {
    console.error("Reporter Billing Details Error:", error);

    return res.status(500).json({
      message: "Failed to fetch reporter billing details."
    });
  }
});


// =====================================
// GENERATE REPORTER BILLING INVOICE API
// =====================================

app.post(
  "/api/channel-head/billing/reporters/generate",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
      const { reporter_id, month } = req.body;
      const channelHeadId = req.user.id;

      if (
        !Number.isInteger(Number(reporter_id)) ||
        Number(reporter_id) <= 0 ||
        !/^\d{4}-\d{2}$/.test(month || "") ||
        Number(month?.split("-")[1]) < 1 ||
        Number(month?.split("-")[1]) > 12
      ) {
        return res.status(400).json({
          message: "Valid reporter_id and month (YYYY-MM) are required."
        });
      }

      // Verify active Channel Head from database
      const headResult = await client.query(
        `SELECT id
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'channel_head'
           AND LOWER(COALESCE(account_status, 'active')) = 'active'`,
        [channelHeadId]
      );

      if (headResult.rows.length === 0) {
        return res.status(403).json({
          message: "Active Channel Head not found."
        });
      }

      await client.query("BEGIN");
      transactionStarted = true;

      const reporterResult = await client.query(
       `SELECT id, full_name, email
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'reporter'
           AND LOWER(COALESCE(account_status, 'active')) = 'active'`,
        [Number(reporter_id)]
      );

      if (reporterResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({
          message: "Active reporter not found."
        });
      }

      const reporter = reporterResult.rows[0];

      const newsResult = await client.query(
        `SELECT
            n.id AS news_id,
            n.news_format,
            r.rate_amount
         FROM news n
         INNER JOIN reporter_format_rates r
            ON r.news_format = n.news_format
            AND r.is_active = TRUE
         WHERE n.reporter_id = $1
           AND n.status = 'Published'
           AND n.approved_at IS NOT NULL
           AND n.published_at IS NOT NULL
           AND TO_CHAR(n.published_at, 'YYYY-MM') = $2
         ORDER BY n.id`,
        [Number(reporter_id), month]
      );

      if (newsResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(400).json({
          message: "No eligible published news found for this month."
        });
      }

      const groupedItems = new Map();

      for (const news of newsResult.rows) {
        const key = `${news.news_format}_${news.rate_amount}`;

        if (!groupedItems.has(key)) {
          groupedItems.set(key, {
            news_format: news.news_format,
            rate_amount: Number(news.rate_amount),
            news_ids: [],
            quantity: 0,
            item_total: 0
          });
        }

        const group = groupedItems.get(key);
        group.news_ids.push(news.news_id);
        group.quantity += 1;
        group.item_total += Number(news.rate_amount);
      }

      const items = Array.from(groupedItems.values());

      const totalAmount = items.reduce(
        (sum, item) => sum + item.item_total,
        0
      );

      const invoiceResult = await client.query(
        `INSERT INTO billing_invoices
          (
            employee_id,
            employee_role,
            billing_month,
            invoice_category,
            total_amount,
            subtotal,
            invoice_number,
            invoice_date,
            due_date,
            generated_by,
            invoice_status
          )
         VALUES (
            $1,
            'reporter',
            $2,
            'Reporter',
            $3,
            $3,
            'EMX-' ||
              EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER ||
              '-' ||
              LPAD(nextval('public.billing_invoice_number_seq')::TEXT, 4, '0'),
            CURRENT_DATE,
            CURRENT_DATE + 15,
            $4,
            'Pending'
         )
         RETURNING
            invoice_id,
            invoice_number,
            employee_id,
            billing_month,
            invoice_category,
            invoice_date,
            subtotal,
            total_amount,
            invoice_status,
            due_date,
            generated_by,
            generated_at`,
        [
          Number(reporter_id),
          `${month}-01`,
          totalAmount,
          channelHeadId
        ]
      );

      const invoice = invoiceResult.rows[0];

      for (const item of items) {
        const itemResult = await client.query(
          `INSERT INTO billing_invoice_items
            (
              invoice_id,
              news_id,
              news_format,
              rate_amount,
              quantity,
              item_total,
              billing_component
            )
           VALUES ($1, NULL, $2, $3, $4, $5, 'Reporter News')
           RETURNING item_id`,
          [
            invoice.invoice_id,
            item.news_format,
            item.rate_amount,
            item.quantity,
            item.item_total
          ]
        );

        const itemId = itemResult.rows[0].item_id;

        for (const newsId of item.news_ids) {
          await client.query(
            `INSERT INTO billing_invoice_item_news
              (item_id, news_id)
             VALUES ($1, $2)`,
            [itemId, newsId]
          );
        }
      }

      await client.query("COMMIT");
      transactionStarted = false;

      let emailSent = false;

try {
  await mailTransporter.sendMail({
    from: process.env.SMTP_USER,
    to: reporter.email,
    subject: `EM-AXIS Reporter Invoice - ${month}`,
    text: `
Hello ${reporter.full_name},

Your Reporter invoice has been generated successfully.

Invoice Number: ${invoice.invoice_number}
Billing Month: ${month}
Invoice Amount: Rs. ${invoice.total_amount}
Invoice Status: ${invoice.invoice_status}
Invoice Date: ${invoice.invoice_date}
Due Date: ${invoice.due_date}

Please contact the Channel Head if you have any queries.

Regards,
EM-AXIS Team
    `
  });

  emailSent = true;

} catch (emailError) {
  console.error("Reporter Invoice Email Error:", emailError.message);
}

      return res.status(201).json({
        message: emailSent
  ? "Reporter invoice generated and email sent successfully."
  : "Reporter invoice generated, but email could not be sent.",
email_sent: emailSent,
        reporter: reporter.full_name,
        invoice,
        items: items.map(item => ({
          news_format: item.news_format,
          quantity: item.quantity,
          rate_amount: item.rate_amount,
          item_total: item.item_total
        }))
      });

    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
      }

      if (error.code === "23505") {
        return res.status(409).json({
          message: "Invoice already exists for this reporter and month."
        });
      }

      console.error("Reporter Invoice Generation Error:", error);

      return res.status(500).json({
        message: "Failed to generate reporter invoice."
      });

    } finally {
      client.release();
    }
  }
);


// =====================================
// REPORTER INVOICE HISTORY API
// =====================================

app.get("/api/channel-head/billing/reporters/:id/invoices", 
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const reporterId = Number(req.params.id);

    if (!Number.isInteger(reporterId) || reporterId <= 0) {
      return res.status(400).json({
        message: "Invalid reporter ID."
      });
    }

    const result = await pool.query(
      `SELECT
          i.invoice_id,
          i.employee_id AS reporter_id,
          u.full_name,
          i.billing_month,
          i.total_amount,
          i.invoice_status,
          i.due_date,
          i.generated_at
       FROM billing_invoices i
       INNER JOIN users u ON u.id = i.employee_id
       WHERE i.employee_id = $1
         AND LOWER(i.employee_role) = 'reporter'
       ORDER BY i.billing_month DESC`,
      [reporterId]
    );

    res.status(200).json({
      reporter_id: reporterId,
      invoices: result.rows
    });

  } catch (error) {
    console.error("Reporter Invoice History Error:", error);

    res.status(500).json({
      message: "Failed to fetch reporter invoice history."
    });
  }
});


// =====================================
// RECORD REPORTER PAYMENT API
// ====================================

app.post(
  "/api/channel-head/billing/payments",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
      const {
        invoice_id,
        paid_amount,
        payment_date,
        payment_method,
        transaction_reference
      } = req.body;

      const recordedBy = req.user.id;

      if (
        !Number.isInteger(Number(invoice_id)) ||
        Number(invoice_id) <= 0 ||
        !Number.isFinite(Number(paid_amount)) ||
        Number(paid_amount) <= 0 ||
        !payment_date ||
        !payment_method
      ) {
        return res.status(400).json({
          message: "Valid invoice, amount, date and payment method are required."
        });
      }

      // Verify active Channel Head
      const headResult = await client.query(
        `SELECT id
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'channel_head'
           AND LOWER(COALESCE(account_status, 'active')) = 'active'`,
        [recordedBy]
      );

      if (headResult.rows.length === 0) {
        return res.status(403).json({
          message: "Active Channel Head not found."
        });
      }

      await client.query("BEGIN");
      transactionStarted = true;

      // Get invoice and lock it
      const invoiceResult = await client.query(
        `SELECT
            invoice_id,
            employee_id,
            employee_role,
            total_amount,
            invoice_status,
            due_date,
            (due_date < CURRENT_DATE) AS is_overdue
         FROM billing_invoices
         WHERE invoice_id = $1
           AND LOWER(employee_role) IN ('reporter', 'editor')
         FOR UPDATE`,
        [Number(invoice_id)]
      );

      if (invoiceResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(404).json({
          message: "Reporter or Editor invoice not found."
        });
      }

      const invoice = invoiceResult.rows[0];
      // Get employee email details
const employeeResult = await client.query(
  `SELECT full_name, email
   FROM users
   WHERE id = $1
     AND LOWER(role) = LOWER($2)`,
  [invoice.employee_id, invoice.employee_role]
);

if (employeeResult.rows.length === 0) {
  throw new Error("Employee email details not found.");
}

const employee = employeeResult.rows[0];

      // Calculate previous payments
      const paidResult = await client.query(
        `SELECT COALESCE(SUM(paid_amount), 0) AS total_paid
         FROM billing_payments
         WHERE invoice_id = $1`,
        [Number(invoice_id)]
      );

      const alreadyPaid = Number(paidResult.rows[0].total_paid);
      const totalAmount = Number(invoice.total_amount);
      const amount = Number(paid_amount);
      const remaining = Number((totalAmount - alreadyPaid).toFixed(2));

      if (remaining <= 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          message: "This invoice is already fully paid."
        });
      }

      if (amount > remaining) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          message: "Payment amount exceeds remaining invoice amount.",
          remaining_amount: remaining
        });
      }

      // Record payment
      const paymentResult = await client.query(
        `INSERT INTO billing_payments
         (
           invoice_id,
           paid_amount,
           payment_date,
           payment_method,
           transaction_reference,
           recorded_by
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          Number(invoice_id),
          amount,
          payment_date,
          payment_method,
          transaction_reference || null,
          recordedBy
        ]
      );

      const newTotalPaid = Number(
        (alreadyPaid + amount).toFixed(2)
      );

      const newRemaining = Number(
        (totalAmount - newTotalPaid).toFixed(2)
      );

      // Determine invoice status
      let newStatus;

      if (newRemaining <= 0) {
        newStatus = "Paid";
      } else if (invoice.is_overdue) {
        newStatus = "Overdue";
      } else {
        newStatus = "Pending";
      }

      await client.query(
        `UPDATE billing_invoices
         SET invoice_status = $1
         WHERE invoice_id = $2`,
        [newStatus, Number(invoice_id)]
      );

      await client.query("COMMIT");
      transactionStarted = false;
      let emailSent = false;

try {
  await mailTransporter.sendMail({
    from: process.env.SMTP_USER,
    to: employee.email,
    subject: "EM-AXIS Payment Confirmation",
    text: `
Hello ${employee.full_name},

Your payment has been recorded successfully.

Invoice ID: ${invoice.invoice_id}
Payment Amount: Rs. ${amount}
Total Invoice Amount: Rs. ${totalAmount}
Total Paid: Rs. ${newTotalPaid}
Remaining Amount: Rs. ${newRemaining}
Payment Date: ${payment_date}
Payment Method: ${payment_method}
Transaction Reference: ${transaction_reference || "N/A"}
Invoice Status: ${newStatus}

Thank you,
EM-AXIS Team
    `
  });

  emailSent = true;
} catch (emailError) {
  console.error("Payment Notification Email Error:", emailError.message);
}

      return res.status(201).json({
        message: emailSent
  ? "Payment recorded and email sent successfully."
  : "Payment recorded, but email could not be sent.",

email_sent: emailSent,
        employee_role: invoice.employee_role,
        employee_id: invoice.employee_id,
        payment: paymentResult.rows[0],
        total_amount: totalAmount,
        total_paid: newTotalPaid,
        remaining_amount: newRemaining,
        due_date: invoice.due_date,
        invoice_status: newStatus
      });

    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
      }

      console.error("Billing Payment Error:", error);

      return res.status(500).json({
        message: "Failed to record payment."
      });

    } finally {
      client.release();
    }
  }
);

// =====================================
// REPORTER PAYMENT HISTORY API
// =====================================

app.get("/api/channel-head/billing/reporters/:id/payments", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const reporterId = Number(req.params.id);

    if (!Number.isInteger(reporterId) || reporterId <= 0) {
      return res.status(400).json({
        message: "Invalid reporter ID."
      });
    }

    const result = await pool.query(
      `SELECT
          p.payment_id,
          p.invoice_id,
          u.full_name AS reporter_name,
          i.billing_month,
          p.paid_amount,
          p.payment_date,
          p.payment_method,
          p.transaction_reference,
          p.created_at
       FROM billing_payments p
       INNER JOIN billing_invoices i
          ON i.invoice_id = p.invoice_id
       INNER JOIN users u
          ON u.id = i.employee_id
       WHERE i.employee_id = $1
         AND LOWER(i.employee_role) = 'reporter'
       ORDER BY p.payment_date DESC, p.payment_id DESC`,
      [reporterId]
    );

    res.status(200).json({
      reporter_id: reporterId,
      payments: result.rows
    });

  } catch (error) {
    console.error("Reporter Payment History Error:", error);

    res.status(500).json({
      message: "Failed to fetch reporter payment history."
    });
  }
});

  
// =====================================
// EDITOR SALARY SUMMARY API
// =====================================


app.get("/api/channel-head/billing/editors", 
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const { month } = req.query;

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({
        message: "Please provide month in YYYY-MM format."
      });
    }

    const result = await pool.query(
      `SELECT
          u.id AS editor_id,
          u.full_name,
          u.email,
          u.joining_date,
          u.account_status,

          CASE
            WHEN u.joining_date IS NOT NULL
             AND (u.joining_date + INTERVAL '1 month')::date
                 <= (
                   TO_DATE($1 || '-01', 'YYYY-MM-DD')
                   + INTERVAL '1 month - 1 day'
                 )::date
            THEN TRUE
            ELSE FALSE
          END AS salary_eligible,

          CASE
            WHEN u.joining_date IS NOT NULL
             AND (u.joining_date + INTERVAL '1 month')::date
                 <= (
                   TO_DATE($1 || '-01', 'YYYY-MM-DD')
                   + INTERVAL '1 month - 1 day'
                 )::date
            THEN 30000
            ELSE 0
          END AS salary_amount,

          (
            SELECT i.invoice_id
            FROM billing_invoices i
            WHERE i.employee_id = u.id
              AND LOWER(i.employee_role) = 'editor'
              AND i.invoice_category = 'Editor Salary'
              AND TO_CHAR(i.billing_month, 'YYYY-MM') = $1
            LIMIT 1
          ) AS invoice_id,

          (
            SELECT i.invoice_number
            FROM billing_invoices i
            WHERE i.employee_id = u.id
              AND LOWER(i.employee_role) = 'editor'
              AND i.invoice_category = 'Editor Salary'
              AND TO_CHAR(i.billing_month, 'YYYY-MM') = $1
            LIMIT 1
          ) AS invoice_number,

          (
            SELECT i.invoice_status
            FROM billing_invoices i
            WHERE i.employee_id = u.id
              AND LOWER(i.employee_role) = 'editor'
              AND i.invoice_category = 'Editor Salary'
              AND TO_CHAR(i.billing_month, 'YYYY-MM') = $1
            LIMIT 1
          ) AS invoice_status

       FROM users u

       WHERE LOWER(u.role) = 'editor'
         AND LOWER(COALESCE(u.account_status, 'active')) = 'active'

       ORDER BY u.full_name`,
      [month]
    );

    return res.status(200).json({
      message: "Editor billing details fetched successfully.",
      month,
      monthly_salary: 30000,
      editors: result.rows
    });

  } catch (error) {
    console.error("Editor Billing Details Error:", error);

    return res.status(500).json({
      message: "Failed to fetch editor billing details."
    });
  }
});
 
// =====================================
// GENERATE EDITOR SALARY INVOICE API
// =====================================

app.post(
  "/api/channel-head/billing/editors/generate",
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
      const { editor_id, month } = req.body;
      const channelHeadId = req.user.id;

      if (
        !Number.isInteger(Number(editor_id)) ||
        Number(editor_id) <= 0 ||
        !/^\d{4}-\d{2}$/.test(month || "") ||
        Number(month?.split("-")[1]) < 1 ||
        Number(month?.split("-")[1]) > 12
      ) {
        return res.status(400).json({
          message: "Valid editor_id and month (YYYY-MM) are required."
        });
      }

      // Verify active Channel Head
      const headResult = await client.query(
        `SELECT id
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'channel_head'
           AND LOWER(COALESCE(account_status, 'active')) = 'active'`,
        [channelHeadId]
      );

      if (headResult.rows.length === 0) {
        return res.status(403).json({
          message: "Active Channel Head not found."
        });
      }

      await client.query("BEGIN");
      transactionStarted = true;

      // Check active editor
      const editorResult = await client.query(
        `SELECT id, full_name, email, joining_date
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'editor'
           AND LOWER(COALESCE(account_status, 'active')) = 'active'
         FOR UPDATE`,
        [Number(editor_id)]
      );

      if (editorResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(404).json({
          message: "Active editor not found."
        });
      }

      const editor = editorResult.rows[0];

      // Check one-month service eligibility
      const eligibilityResult = await client.query(
        `SELECT
            ($2::date + INTERVAL '1 month')::date <=
            (TO_DATE($1 || '-01', 'YYYY-MM-DD')
              + INTERVAL '1 month - 1 day')::date
            AS eligible`,
        [month, editor.joining_date]
      );

      if (!eligibilityResult.rows[0].eligible) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          message: "Editor has not completed one month of service for this billing month."
        });
      }

      // Create editor salary invoice
      const invoiceResult = await client.query(
        `INSERT INTO billing_invoices
         (
           employee_id,
           employee_role,
           billing_month,
           invoice_category,
           total_amount,
           subtotal,
           invoice_number,
           invoice_date,
           due_date,
           generated_by,
           invoice_status
         )
         VALUES (
           $1,
           'editor',
           $2,
           'Editor Salary',
           30000,
           30000,
           'EMX-' ||
             EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER ||
             '-' ||
             LPAD(nextval('public.billing_invoice_number_seq')::TEXT, 4, '0'),
           CURRENT_DATE,
           CURRENT_DATE + 15,
           $3,
           'Pending'
         )
         RETURNING
           invoice_id,
           invoice_number,
           employee_id,
           billing_month,
           invoice_category,
           invoice_date,
           subtotal,
           total_amount,
           invoice_status,
           due_date,
           generated_by,
           generated_at`,
        [
          Number(editor_id),
          `${month}-01`,
          channelHeadId
        ]
      );

      const invoice = invoiceResult.rows[0];

      // Add fixed monthly salary item
      const itemResult = await client.query(
        `INSERT INTO billing_invoice_items
         (
           invoice_id,
           news_id,
           news_format,
           rate_amount,
           quantity,
           item_total,
           billing_component
         )
         VALUES ($1, NULL, NULL, 30000, 1, 30000, 'Fixed Monthly Salary')
         RETURNING
           item_id,
           invoice_id,
           news_id,
           news_format,
           rate_amount,
           quantity,
           item_total,
           billing_component`,
        [invoice.invoice_id]
      );

      await client.query("COMMIT");
      transactionStarted = false;

      let emailSent = false;

try {
  await mailTransporter.sendMail({
    from: process.env.SMTP_USER,
    to: editor.email,
    subject: `EM-AXIS Editor Salary Invoice - ${month}`,
    text: `
Hello ${editor.full_name},

Your monthly salary invoice has been generated successfully.

Invoice Number: ${invoice.invoice_number}
Billing Month: ${month}
Salary Amount: Rs. ${invoice.total_amount}
Invoice Status: ${invoice.invoice_status}
Invoice Date: ${invoice.invoice_date}
Due Date: ${invoice.due_date}

Please contact the Channel Head if you have any queries.

Regards,
EM-AXIS Team
    `
  });

  emailSent = true;

} catch (emailError) {
  console.error("Editor Invoice Email Error:", emailError.message);
}

      return res.status(201).json({
        message: emailSent
  ? "Editor salary invoice generated and email sent successfully."
  : "Editor salary invoice generated, but email could not be sent.",
email_sent: emailSent,
        editor: editor.full_name,
        invoice,
        item: itemResult.rows[0]
      });

    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
      }

      if (error.code === "23505") {
        return res.status(409).json({
          message: "Invoice already exists for this editor and month."
        });
      }

      console.error("Editor Invoice Generation Error:", error);

      return res.status(500).json({
        message: "Failed to generate editor salary invoice."
      });

    } finally {
      client.release();
    }
  }
);


// =====================================
// EDITOR INVOICE HISTORY API
// =====================================

app.get("/api/channel-head/billing/editors/:id/invoices", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const editorId = Number(req.params.id);

    if (!Number.isInteger(editorId) || editorId <= 0) {
      return res.status(400).json({
        message: "Invalid editor ID."
      });
    }

    const result = await pool.query(
      `SELECT
          i.invoice_id,
          i.employee_id AS editor_id,
          u.full_name,
          i.billing_month,
          i.invoice_category,
          i.total_amount,
          i.invoice_status,
          i.due_date,
          i.generated_at
       FROM billing_invoices i
       INNER JOIN users u ON u.id = i.employee_id
       WHERE i.employee_id = $1
         AND LOWER(i.employee_role) = 'editor'
       ORDER BY i.billing_month DESC`,
      [editorId]
    );

    res.status(200).json({
      editor_id: editorId,
      invoices: result.rows
    });

  } catch (error) {
    console.error("Editor Invoice History Error:", error);

    res.status(500).json({
      message: "Failed to fetch editor invoice history."
    });
  }
});


app.get("/api/channel-head/billing/editors/:id/payments", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const editorId = Number(req.params.id);

    if (!Number.isInteger(editorId) || editorId <= 0) {
      return res.status(400).json({
        message: "Invalid editor ID."
      });
    }

    const result = await pool.query(
      `SELECT
          p.payment_id,
          i.invoice_id,
          i.employee_id AS editor_id,
          u.full_name,
          i.billing_month,
          p.paid_amount,
          p.payment_date,
          p.payment_method,
          p.transaction_reference,
          p.created_at
       FROM billing_payments p
       INNER JOIN billing_invoices i
         ON i.invoice_id = p.invoice_id
       INNER JOIN users u
         ON u.id = i.employee_id
       WHERE i.employee_id = $1
         AND LOWER(i.employee_role) = 'editor'
       ORDER BY p.payment_date DESC, p.payment_id DESC`,
      [editorId]
    );

    res.status(200).json({
      editor_id: editorId,
      payments: result.rows
    });

  } catch (error) {
    console.error("Editor Payment History Error:", error);

    res.status(500).json({
      message: "Failed to fetch editor payment history."
    });
  }
});


// =====================================
// AUTOMATIC OVERDUE INVOICE UPDATE
// =====================================

app.put("/api/channel-head/billing/update-overdue", 
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE billing_invoices i
       SET invoice_status = 'Overdue'
       WHERE i.due_date < CURRENT_DATE
         AND i.invoice_status IN ('Pending', 'Overdue')
         AND i.total_amount > (
           SELECT COALESCE(SUM(p.paid_amount), 0)
           FROM billing_payments p
           WHERE p.invoice_id = i.invoice_id
         )
       RETURNING
         i.invoice_id,
         i.invoice_number,
         i.employee_id,
         i.employee_role,
         i.total_amount,
         i.due_date,
         i.invoice_status`
    );

    return res.status(200).json({
      message: "Overdue invoice status updated successfully.",
      updated_count: result.rowCount,
      invoices: result.rows
    });

  } catch (error) {
    console.error("Overdue Invoice Update Error:", error);

    return res.status(500).json({
      message: "Failed to update overdue invoices."
    });
  }
});


// =====================================
// CHANNEL HEAD - BILLING SUMMARY
// =====================================

app.get("/api/channel-head/billing/summary", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const { month } = req.query;

    let query = `
      SELECT
        COUNT(*)::INTEGER AS total_invoices,

        COALESCE(SUM(i.total_amount), 0) AS total_amount,

        COALESCE(SUM(
          LEAST(i.total_amount, COALESCE(p.paid_amount, 0))
        ), 0) AS paid_amount,

        COALESCE(SUM(
          GREATEST(i.total_amount - COALESCE(p.paid_amount, 0), 0)
        ), 0) AS remaining_amount,

        COUNT(*) FILTER (
          WHERE i.invoice_status = 'Paid'
        )::INTEGER AS paid_invoices,

        COUNT(*) FILTER (
          WHERE i.invoice_status = 'Pending'
        )::INTEGER AS pending_invoices,

        COUNT(*) FILTER (
          WHERE i.invoice_status = 'Overdue'
        )::INTEGER AS overdue_invoices,

        COALESCE(SUM(
          CASE
            WHEN i.invoice_status = 'Pending'
            THEN GREATEST(i.total_amount - COALESCE(p.paid_amount, 0), 0)
            ELSE 0
          END
        ), 0) AS pending_amount,

        COALESCE(SUM(
          CASE
            WHEN i.invoice_status = 'Overdue'
            THEN GREATEST(i.total_amount - COALESCE(p.paid_amount, 0), 0)
            ELSE 0
          END
        ), 0) AS overdue_amount

      FROM billing_invoices i

      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(paid_amount) AS paid_amount
        FROM billing_payments
        GROUP BY invoice_id
      ) p ON p.invoice_id = i.invoice_id

      WHERE 1 = 1
    `;

    const values = [];

    if (month) {
      if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)) {
  return res.status(400).json({
    message: "Invalid month format. Use YYYY-MM."
  });
}

      values.push(month);

      query += `
        AND TO_CHAR(i.billing_month, 'YYYY-MM') = $${values.length}
      `;
    }

    const result = await pool.query(query, values);

    return res.status(200).json({
      message: "Billing summary fetched successfully.",
      month: month || "All Months",
      summary: result.rows[0]
    });

  } catch (error) {
    console.error("Billing Summary Error:", error);

    return res.status(500).json({
      message: "Failed to fetch billing summary."
    });
  }
});


// =====================================
// CHANNEL HEAD - ALL INVOICES
// =====================================

app.get("/api/channel-head/billing/invoices", 
   authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const { month, status, role } = req.query;
    console.log("BILLING MONTH RECEIVED:", JSON.stringify(month));

    let query = `
      SELECT
        i.invoice_id,
        i.invoice_number,
        i.employee_id,
        i.employee_role,
        u.full_name AS employee_name,
        u.email AS employee_email,
        TO_CHAR(i.billing_month, 'YYYY-MM-DD') AS billing_month,
        i.invoice_category,
        i.invoice_date,
        i.due_date,
        i.subtotal,
        i.total_amount,
        i.invoice_status,

        COALESCE(p.paid_amount, 0) AS paid_amount,

        GREATEST(
          i.total_amount - COALESCE(p.paid_amount, 0),
          0
        ) AS remaining_amount,

        i.generated_at

      FROM billing_invoices i

      LEFT JOIN users u
        ON u.id = i.employee_id

      LEFT JOIN (
        SELECT
          invoice_id,
          SUM(paid_amount) AS paid_amount
        FROM billing_payments
        GROUP BY invoice_id
      ) p
        ON p.invoice_id = i.invoice_id

      WHERE 1 = 1
    `;

    const values = [];

    if (month) {
    if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({
          message: "Invalid month format. Use YYYY-MM."
        });
      }

      values.push(month);
      query += `
        AND TO_CHAR(i.billing_month, 'YYYY-MM') = $${values.length}
      `;
    }

    if (status) {
      const allowedStatuses = ["Pending", "Paid", "Overdue"];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid invoice status."
        });
      }

      values.push(status);
      query += ` AND i.invoice_status = $${values.length}`;
    }

    if (role) {
      const normalizedRole = role.toLowerCase();

      if (!["reporter", "editor"].includes(normalizedRole)) {
        return res.status(400).json({
          message: "Invalid employee role."
        });
      }

      values.push(normalizedRole);
      query += ` AND LOWER(i.employee_role) = $${values.length}`;
    }

    query += `
      ORDER BY i.generated_at DESC, i.invoice_id DESC
    `;

    const result = await pool.query(query, values);

    return res.status(200).json({
      message: "All invoices fetched successfully.",
      total_invoices: result.rowCount,
      invoices: result.rows
    });

  } catch (error) {
    console.error("All Invoices Error:", error);

    return res.status(500).json({
      message: "Failed to fetch invoices."
    });
  }
});


// =====================================
// CHANNEL HEAD - SINGLE INVOICE DETAILS
// =====================================

app.get("/api/channel-head/billing/invoices/:invoiceId", 
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  try {
    const invoiceId = Number(req.params.invoiceId);

    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({
        message: "Invalid invoice ID."
      });
    }

    // 1. Fetch invoice and employee details
    const invoiceResult = await pool.query(
      `SELECT
          i.invoice_id,
          i.invoice_number,
          i.employee_id,
          i.employee_role,
          u.full_name AS employee_name,
          u.email AS employee_email,
          u.mobile AS employee_mobile,
          i.billing_month,
          i.invoice_category,
          i.invoice_date,
          i.due_date,
          i.subtotal,
          i.total_amount,
          i.invoice_status,
          i.generated_at,
          i.generated_by

       FROM billing_invoices i

       LEFT JOIN users u
          ON u.id = i.employee_id

       WHERE i.invoice_id = $1`,
      [invoiceId]
    );

    if (invoiceResult.rows.length === 0) {
      return res.status(404).json({
        message: "Invoice not found."
      });
    }

    const invoice = invoiceResult.rows[0];

    // 2. Fetch invoice items
    const itemsResult = await pool.query(
      `SELECT
          bi.item_id,
          bi.news_id,
          bi.news_format,
          bi.billing_component,
          bi.rate_amount,
          bi.quantity,
          bi.item_total
       FROM billing_invoice_items bi
       WHERE bi.invoice_id = $1
       ORDER BY bi.item_id`,
      [invoiceId]
    );

    // 3. Fetch individual news linked to invoice items
    const newsResult = await pool.query(
      `SELECT
          bin.item_id,
          n.id AS news_id,
          n.news_slug,
          n.news_format,
          n.location,
          n.event_date,
          n.status,
          n.approved_at,
          n.published_at
       FROM billing_invoice_item_news bin
       INNER JOIN billing_invoice_items bi
          ON bi.item_id = bin.item_id
       INNER JOIN news n
          ON n.id = bin.news_id
       WHERE bi.invoice_id = $1
       ORDER BY bin.item_id, n.id`,
      [invoiceId]
    );

    // 4. Fetch payment history
    const paymentsResult = await pool.query(
      `SELECT
          p.payment_id,
          p.paid_amount,
          p.payment_date,
          p.payment_method,
          p.transaction_reference,
          p.recorded_by,
          u.full_name AS recorded_by_name,
          p.created_at
       FROM billing_payments p
       LEFT JOIN users u
          ON u.id = p.recorded_by
       WHERE p.invoice_id = $1
       ORDER BY p.payment_date DESC, p.payment_id DESC`,
      [invoiceId]
    );

    // 5. Calculate paid and remaining amount
    const paidAmount = paymentsResult.rows.reduce(
      (total, payment) => total + Number(payment.paid_amount || 0),
      0
    );

    const totalAmount = Number(invoice.total_amount || 0);

    const remainingAmount = Math.max(
      totalAmount - paidAmount,
      0
    );

    // 6. Attach news to respective invoice items
    const items = itemsResult.rows.map((item) => ({
      ...item,
      news_details: newsResult.rows.filter(
        (news) => news.item_id === item.item_id
      )
    }));

    return res.status(200).json({
      message: "Invoice details fetched successfully.",

      invoice: {
        ...invoice,
        paid_amount: paidAmount.toFixed(2),
        remaining_amount: remainingAmount.toFixed(2)
      },

      items,
      payments: paymentsResult.rows
    });

  } catch (error) {
    console.error("Single Invoice Details Error:", error);

    return res.status(500).json({
      message: "Failed to fetch invoice details."
    });
  }
});


 // =====================================
 // CHANNEL HEAD - GENERATE ALL INVOICES
 // =====================================

app.post("/api/channel-head/billing/generate-all", 
  authenticateToken,
  authorizeRoles("channel_head"),
  async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const { month, generated_by } = req.body;

    if (
      !/^\d{4}-\d{2}$/.test(month || "") ||
      Number(month.split("-")[1]) < 1 ||
      Number(month.split("-")[1]) > 12
    ) {
      return res.status(400).json({
        message: "Valid month in YYYY-MM format is required."
      });
    }

    let channelHeadId = null;

    if (generated_by !== undefined && generated_by !== null) {
      if (
        !Number.isInteger(Number(generated_by)) ||
        Number(generated_by) <= 0
      ) {
        return res.status(400).json({
          message: "Invalid generated_by."
        });
      }

      const headResult = await client.query(
        `SELECT id
         FROM users
         WHERE id = $1
           AND LOWER(role) = 'channel_head'`,
        [Number(generated_by)]
      );

      if (headResult.rows.length === 0) {
        return res.status(403).json({
          message: "Invalid Channel Head."
        });
      }

      channelHeadId = Number(generated_by);
    }

    await client.query("BEGIN");
    transactionStarted = true;

    const generatedInvoices = [];
    const skippedInvoices = [];

    // =====================================
    // 1. GENERATE REPORTER INVOICES
    // =====================================

    const reportersResult = await client.query(
      `SELECT id, full_name
       FROM users
       WHERE LOWER(role) = 'reporter'
         AND LOWER(COALESCE(account_status, 'active')) = 'active'
       ORDER BY id`
    );

    for (const reporter of reportersResult.rows) {

      const newsResult = await client.query(
        `SELECT
            n.id AS news_id,
            n.news_format,
            r.rate_amount
         FROM news n
         INNER JOIN reporter_format_rates r
            ON r.news_format = n.news_format
            AND r.is_active = TRUE
         WHERE n.reporter_id = $1
           AND n.status = 'Published'
           AND n.approved_at IS NOT NULL
           AND n.published_at IS NOT NULL
           AND TO_CHAR(n.published_at, 'YYYY-MM') = $2
         ORDER BY n.id`,
        [reporter.id, month]
      );

      if (newsResult.rows.length === 0) {
        skippedInvoices.push({
          employee_id: reporter.id,
          employee_name: reporter.full_name,
          employee_role: "reporter",
          reason: "No eligible published news."
        });

        continue;
      }

      // Group news format-wise
      const groupedItems = new Map();

      for (const news of newsResult.rows) {
        const key = `${news.news_format}_${news.rate_amount}`;

        if (!groupedItems.has(key)) {
          groupedItems.set(key, {
            news_format: news.news_format,
            rate_amount: Number(news.rate_amount),
            news_ids: [],
            quantity: 0,
            item_total: 0
          });
        }

        const item = groupedItems.get(key);

        item.news_ids.push(news.news_id);
        item.quantity += 1;
        item.item_total += Number(news.rate_amount);
      }

      const items = Array.from(groupedItems.values());

      const totalAmount = items.reduce(
        (sum, item) => sum + item.item_total,
        0
      );

      // Create reporter invoice
      const invoiceResult = await client.query(
        `INSERT INTO billing_invoices
          (
            employee_id,
            employee_role,
            billing_month,
            invoice_category,
            total_amount,
            subtotal,
            invoice_number,
            invoice_date,
            due_date,
            generated_by,
            invoice_status
          )
         VALUES (
            $1,
            'reporter',
            $2,
            'Reporter',
            $3,
            $3,
            'EMX-' ||
              EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER ||
              '-' ||
              LPAD(nextval('public.billing_invoice_number_seq')::TEXT, 4, '0'),
            CURRENT_DATE,
            CURRENT_DATE + 15,
            $4,
            'Pending'
         )
         ON CONFLICT (employee_id, billing_month, invoice_category)
         DO NOTHING
         RETURNING invoice_id, invoice_number, total_amount`,
        [
          reporter.id,
          `${month}-01`,
          totalAmount,
          channelHeadId
        ]
      );

      if (invoiceResult.rows.length === 0) {
        skippedInvoices.push({
          employee_id: reporter.id,
          employee_name: reporter.full_name,
          employee_role: "reporter",
          reason: "Invoice already exists."
        });

        continue;
      }

      const invoice = invoiceResult.rows[0];

      // Save reporter invoice items and news mapping
      for (const item of items) {
        const itemResult = await client.query(
          `INSERT INTO billing_invoice_items
            (
              invoice_id,
              news_id,
              news_format,
              rate_amount,
              quantity,
              item_total,
              billing_component
            )
           VALUES ($1, NULL, $2, $3, $4, $5, 'Reporter News')
           RETURNING item_id`,
          [
            invoice.invoice_id,
            item.news_format,
            item.rate_amount,
            item.quantity,
            item.item_total
          ]
        );

        const itemId = itemResult.rows[0].item_id;

        for (const newsId of item.news_ids) {
          await client.query(
            `INSERT INTO billing_invoice_item_news
              (item_id, news_id)
             VALUES ($1, $2)`,
            [itemId, newsId]
          );
        }
      }

      generatedInvoices.push({
        ...invoice,
        employee_id: reporter.id,
        employee_name: reporter.full_name,
        employee_role: "reporter",
        invoice_category: "Reporter",
        item_count: items.length
      });
    }

    // =====================================
    // 2. GENERATE EDITOR SALARY INVOICES
    // =====================================

    const editorsResult = await client.query(
      `SELECT id, full_name, joining_date
       FROM users
       WHERE LOWER(role) = 'editor'
         AND LOWER(COALESCE(account_status, 'active')) = 'active'
       ORDER BY id`
    );

    const eligibilityResult = await client.query(
      `SELECT
          (TO_DATE($1 || '-01', 'YYYY-MM-DD')
            + INTERVAL '1 month - 1 day')::date AS month_end`,
      [month]
    );

    const monthEnd = eligibilityResult.rows[0].month_end;

    for (const editor of editorsResult.rows) {

      if (!editor.joining_date) {
        skippedInvoices.push({
          employee_id: editor.id,
          employee_name: editor.full_name,
          employee_role: "editor",
          reason: "Joining date is missing."
        });

        continue;
      }

      const editorEligibility = await client.query(
        `SELECT
            ($1::date + INTERVAL '1 month')::date <= $2::date
            AS eligible`,
        [editor.joining_date, monthEnd]
      );

      if (!editorEligibility.rows[0].eligible) {
        skippedInvoices.push({
          employee_id: editor.id,
          employee_name: editor.full_name,
          employee_role: "editor",
          reason: "One month of service not completed."
        });

        continue;
      }

      // Create editor salary invoice
      const invoiceResult = await client.query(
        `INSERT INTO billing_invoices
          (
            employee_id,
            employee_role,
            billing_month,
            invoice_category,
            total_amount,
            subtotal,
            invoice_number,
            invoice_date,
            due_date,
            generated_by,
            invoice_status
          )
         VALUES (
            $1,
            'editor',
            $2,
            'Editor Salary',
            30000,
            30000,
            'EMX-' ||
              EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER ||
              '-' ||
              LPAD(nextval('public.billing_invoice_number_seq')::TEXT, 4, '0'),
            CURRENT_DATE,
            CURRENT_DATE + 15,
            $3,
            'Pending'
          )
         ON CONFLICT (employee_id, billing_month, invoice_category)
         DO NOTHING
         RETURNING invoice_id, invoice_number, total_amount`,
        [
          editor.id,
          `${month}-01`,
          channelHeadId
        ]
      );

      if (invoiceResult.rows.length === 0) {
        skippedInvoices.push({
          employee_id: editor.id,
          employee_name: editor.full_name,
          employee_role: "editor",
          reason: "Invoice already exists."
        });

        continue;
      }

      const invoice = invoiceResult.rows[0];

      // Add fixed salary item
      await client.query(
        `INSERT INTO billing_invoice_items
          (
            invoice_id,
            news_id,
            news_format,
            rate_amount,
            quantity,
            item_total,
            billing_component
          )
         VALUES ($1, NULL, NULL, 30000, 1, 30000, 'Fixed Monthly Salary')`,
        [invoice.invoice_id]
      );

      generatedInvoices.push({
        ...invoice,
        employee_id: editor.id,
        employee_name: editor.full_name,
        employee_role: "editor",
        invoice_category: "Editor Salary",
        item_count: 1
      });
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({
      message: "Bulk invoice generation completed successfully.",
      month,
      generated_count: generatedInvoices.length,
      skipped_count: skippedInvoices.length,
      generated_invoices: generatedInvoices,
      skipped_invoices: skippedInvoices
    });

  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Generate All Invoices Error:", error);

    return res.status(500).json({
      message: "Failed to generate all invoices."
    });

  } finally {
    client.release();
  }
});
// =====================================
// MY BILLING - REPORTER / EDITOR
// =====================================

// GET MY INVOICES
app.get(
  "/api/my-billing/invoices",
  authenticateToken,
  authorizeRoles("reporter", "editor"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           bi.invoice_id,
           bi.invoice_number,
           bi.employee_id,
           bi.employee_role,
           bi.billing_month,
           bi.invoice_category,
           bi.subtotal,
           bi.total_amount,
           bi.invoice_status,
           bi.invoice_date,
           bi.due_date,
           bi.generated_at,
           COALESCE(SUM(bp.paid_amount), 0) AS paid_amount,
           bi.total_amount - COALESCE(SUM(bp.paid_amount), 0)
             AS remaining_amount
         FROM billing_invoices bi
         LEFT JOIN billing_payments bp
           ON bp.invoice_id = bi.invoice_id
         WHERE bi.employee_id = $1
           AND bi.employee_role = $2
         GROUP BY bi.invoice_id
         ORDER BY bi.generated_at DESC`,
        [req.user.id, req.user.role]
      );

      return res.status(200).json({
        success: true,
        invoices: result.rows,
      });
    } catch (error) {
      console.error("MY BILLING ERROR:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to fetch your invoices.",
      });
    }
  }
);


// GET MY INVOICE DETAILS
app.get(
  "/api/my-billing/invoices/:invoiceId",
  authenticateToken,
  authorizeRoles("reporter", "editor"),
  async (req, res) => {
    try {
      const invoiceId = validId(req.params.invoiceId);

      if (!invoiceId) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice ID.",
        });
      }

      const invoiceResult = await pool.query(
        `SELECT
           bi.*,
           COALESCE(SUM(bp.paid_amount), 0) AS paid_amount,
           bi.total_amount - COALESCE(SUM(bp.paid_amount), 0)
             AS remaining_amount
         FROM billing_invoices bi
         LEFT JOIN billing_payments bp
           ON bp.invoice_id = bi.invoice_id
         WHERE bi.invoice_id = $1
           AND bi.employee_id = $2
           AND bi.employee_role = $3
         GROUP BY bi.invoice_id`,
        [invoiceId, req.user.id, req.user.role]
      );

      if (invoiceResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Invoice not found.",
        });
      }

      const itemsResult = await pool.query(
        `SELECT
           bii.item_id,
           bii.news_id,
           bii.news_format,
           bii.billing_component,
           bii.rate_amount,
           bii.quantity,
           bii.item_total,
           COALESCE(
             json_agg(
               json_build_object(
                 'news_id', n.id,
                 'news_title', n.news_slug,
                 'news_format', n.news_format,
                 'published_at', n.published_at
               )
             ) FILTER (WHERE n.id IS NOT NULL),
             '[]'
           ) AS news_details
         FROM billing_invoice_items bii
         LEFT JOIN billing_invoice_item_news bin
           ON bin.item_id = bii.item_id
         LEFT JOIN news n
           ON n.id = COALESCE(bin.news_id, bii.news_id)
         WHERE bii.invoice_id = $1
         GROUP BY bii.item_id
         ORDER BY bii.item_id`,
        [invoiceId]
      );

      const paymentsResult = await pool.query(
        `SELECT
           payment_id,
           paid_amount,
           payment_date,
           payment_method,
           transaction_reference,
           created_at
         FROM billing_payments
         WHERE invoice_id = $1
         ORDER BY payment_date DESC`,
        [invoiceId]
      );

      return res.status(200).json({
        success: true,
        invoice: invoiceResult.rows[0],
        items: itemsResult.rows,
        payments: paymentsResult.rows,
      });

    } catch (error) {
      console.error("MY INVOICE DETAILS ERROR:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to fetch invoice details.",
      });
    }
  }
);
// =====================================
// MY PAYMENT RECEIPT API
// =====================================

app.get(
  "/api/my-billing/payments/:paymentId/receipt",
  authenticateToken,
  authorizeRoles("reporter", "editor"),
  async (req, res) => {
    try {
      const paymentId = validId(req.params.paymentId);

      if (!paymentId) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID.",
        });
      }

      const result = await pool.query(
        `SELECT
           bp.payment_id,
           bp.invoice_id,
           bp.paid_amount,
           bp.payment_date,
           bp.payment_method,
           bp.transaction_reference,
           bp.created_at,
           bi.invoice_number,
           bi.invoice_category,
           bi.billing_month,
           bi.total_amount,
           bi.employee_id,
           bi.employee_role,
           u.full_name AS employee_name
         FROM billing_payments bp
         JOIN billing_invoices bi
           ON bi.invoice_id = bp.invoice_id
         JOIN public.users u
           ON u.id = bi.employee_id
         WHERE bp.payment_id = $1
           AND bi.employee_id = $2
           AND bi.employee_role = $3`,
        [paymentId, req.user.id, req.user.role]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Payment receipt not found.",
        });
      }

      return res.status(200).json({
        success: true,
        receipt: result.rows[0],
      });

    } catch (error) {
      console.error("PAYMENT RECEIPT ERROR:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch payment receipt.",
      });
    }
  }
);
// =====================================
// AUTOMATIC OVERDUE INVOICE SCHEDULER
// Runs every day at 12:05 AM
// =====================================

cron.schedule("5 0 * * *", async () => {
  try {
    const result = await pool.query(
      `UPDATE billing_invoices bi
       SET invoice_status = 'Overdue'
       WHERE bi.due_date < CURRENT_DATE
         AND bi.invoice_status IN ('Pending', 'Overdue')
         AND bi.total_amount > (
           SELECT COALESCE(SUM(bp.paid_amount), 0)
           FROM billing_payments bp
           WHERE bp.invoice_id = bi.invoice_id
         )
       RETURNING
         bi.invoice_id,
         bi.invoice_number,
         bi.employee_id,
         bi.total_amount,
         bi.due_date`
    );

    console.log(
      `[BILLING SCHEDULER] Overdue invoices updated: ${result.rowCount}`
    );
  } catch (error) {
    console.error(
      "[BILLING SCHEDULER ERROR]:",
      error.message
    );
  }
}, {
  timezone: "Asia/Kolkata"
});



app.get(
  "/api/editor/dashboard",
  authenticateToken,
  authorizeRoles("editor"),
  async (req, res) => {
    try {
      const editorID = req.user.id;

      // =========================================
      // 1. VERIFY ACTIVE EDITOR
      // =========================================

      const editorResult = await pool.query(
        `SELECT id, full_name
         FROM public.users
         WHERE id = $1
           AND LOWER(role) = 'editor'
           AND LOWER(COALESCE(account_status, 'Active')) = 'active'`,
        [editorID]
      );

      if (!editorResult.rows.length) {
        return res.status(403).json({
          success: false,
          message: "Active editor account not found.",
        });
      }

      // =========================================
      // 2. PERIOD FILTER
      // =========================================

      const allowedPeriods = {
        "Last 7 Days": "6 days",
        "Last 30 Days": "29 days",
        "Last 3 Months": "3 months",
        "This Year": "1 year",
      };

      const period = allowedPeriods[req.query.period]
        ? req.query.period
        : "Last 30 Days";

      const interval = allowedPeriods[period];

      // =========================================
      // 3. DASHBOARD STATISTICS
      // =========================================

      const statsResult = await pool.query(
        `SELECT
           COUNT(*)::int AS total_news,

           COUNT(*) FILTER (
             WHERE status = 'Approved'
           )::int AS approved,

           COUNT(*) FILTER (
             WHERE status = 'Pending'
           )::int AS pending,

           COUNT(*) FILTER (
             WHERE status = 'Rejected'
           )::int AS rejected,

           COUNT(*) FILTER (
             WHERE status = 'Correction Required'
           )::int AS correction_required

         FROM public.news`
      );

      // =========================================
      // 4. RECENT NEWS WITH MEDIA FILES
      // =========================================

      const recentNewsResult = await pool.query(
        `SELECT
           n.id,
           n.news_slug,
           n.news_format,
           n.location,
           n.status,
           n.media_files,
           n.created_at,
           n.updated_at,

           u.full_name AS reporter_name,

           latest_review.status AS review_status,
           latest_review.editor_feedback,
           latest_review.reviewed_at

         FROM public.news n

         LEFT JOIN public.users u
           ON u.id = n.reporter_id

         LEFT JOIN LATERAL (
           SELECT
             nr.status,
             nr.editor_feedback,
             nr.reviewed_at

           FROM public.news_reviews nr

           WHERE nr.news_id = n.id
             AND nr.editor_id = $1

           ORDER BY nr.reviewed_at DESC, nr.id DESC
           LIMIT 1

         ) latest_review ON TRUE

         ORDER BY n.created_at DESC
         LIMIT 3`,
        [editorID]
      );

      // =========================================
      // 5. NEWS STATUS DISTRIBUTION
      // =========================================

      const distributionResult = await pool.query(
        `SELECT
           CASE
             WHEN latest_review.status IS NOT NULL
               THEN latest_review.status

             WHEN n.status = 'Pending'
               THEN 'Submitted'

             ELSE n.status
           END AS status,

           COUNT(*)::int AS count

         FROM public.news n

         LEFT JOIN LATERAL (
           SELECT nr.status

           FROM public.news_reviews nr

           WHERE nr.news_id = n.id
             AND nr.editor_id = $1

           ORDER BY nr.reviewed_at DESC, nr.id DESC
           LIMIT 1

         ) latest_review ON TRUE

         GROUP BY 1
         ORDER BY 1`,
        [editorID]
      );

      // =========================================
      // 6. SIX STATUS LINE CHART - NO DRAFT
      // =========================================

      const activityResult = await pool.query(
        `WITH date_range AS (

           SELECT generate_series(
             (CURRENT_DATE - $1::interval)::date,
             CURRENT_DATE,
             INTERVAL '1 day'
           )::date AS activity_date

         ),

         news_activity AS (

           SELECT
             n.created_at::date AS activity_date,

             CASE
               WHEN latest_review.status IS NOT NULL
                 THEN latest_review.status

               WHEN n.status = 'Pending'
                 THEN 'Submitted'

               ELSE n.status
             END AS activity_status

           FROM public.news n

           LEFT JOIN LATERAL (
             SELECT nr.status

             FROM public.news_reviews nr

             WHERE nr.news_id = n.id
               AND nr.editor_id = $2

             ORDER BY nr.reviewed_at DESC, nr.id DESC
             LIMIT 1

           ) latest_review ON TRUE

           WHERE n.created_at >= CURRENT_DATE - $1::interval
             AND n.created_at < CURRENT_DATE + INTERVAL '1 day'

         )

         SELECT

           TO_CHAR(d.activity_date, 'YYYY-MM-DD') AS date,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Submitted'
           )::int AS submitted,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Approved'
           )::int AS approved,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Published'
           )::int AS published,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Pending'
           )::int AS pending,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Correction Required'
           )::int AS correction_required,

           COUNT(n.activity_date) FILTER (
             WHERE n.activity_status = 'Rejected'
           )::int AS rejected

         FROM date_range d

         LEFT JOIN news_activity n
           ON n.activity_date = d.activity_date

         GROUP BY d.activity_date
         ORDER BY d.activity_date`,
        [interval, editorID]
      );

      // =========================================
      // 7. FINAL RESPONSE
      // =========================================

      return res.status(200).json({
        success: true,

        editor: editorResult.rows[0],

        stats: statsResult.rows[0],

        recentNews: recentNewsResult.rows,

        statusDistribution: distributionResult.rows,

        activity: activityResult.rows,

        selectedPeriod: period,
      });

    } catch (error) {
      console.error("EDITOR DASHBOARD ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load editor dashboard.",
        error: error.message,
      });
    }
  }
);

// UPDATE REPORTER PROFILE PHOTO
app.put(
  "/api/reporters/:id/photo",
  authenticateToken,
  authorizeRoles("reporter"),
  async (req, res) => {
    try {
      const reporterId = Number(req.params.id);
      const { profile_image } = req.body;

      // Verify logged-in reporter owns this profile
      if (Number(req.user.id) !== reporterId) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to update this profile.",
        });
      }

      if (!profile_image) {
        return res.status(400).json({
          success: false,
          message: "Profile image is required.",
        });
      }

      const result = await pool.query(
        `UPDATE public.users
         SET profile_image = $1
         WHERE id = $2
           AND LOWER(role) = 'reporter'
         RETURNING id, full_name, profile_image`,
        [profile_image, reporterId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Reporter not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Profile photo updated successfully.",
        reporter: result.rows[0],
      });
    } catch (error) {
      console.error("REPORTER PHOTO UPDATE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update profile photo.",
      });
    }
  }
);
// =====================================
// START EM-AXIS SERVER
// =====================================
app.listen(PORT, () => {
  console.log(`EM-AXIS server running on port ${PORT}`);
});
