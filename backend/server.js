
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

// =====================================
// MIDDLEWARE
// =====================================
app.use(cors());
app.use(express.json({ limit: "5mb" }));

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

const validEventDate = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const safeMediaFiles = (value) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};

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

// =====================================
// REGISTRATION API
// NEW REPORTER = INACTIVE
// EDITOR / CHANNEL HEAD = ACTIVE
// =====================================
app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      full_name,
      email,
      password,
      role,
      mobile,
      joining_date,
    } = req.body;

    if (
      typeof full_name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string" ||
      !full_name.trim() ||
      !email.trim() ||
      !password ||
      !role.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields.",
      });
    }

    const cleanName = full_name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanRole = normalizeRole(role);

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

    const allowedRoles = ["reporter", "editor", "channel_head"];

    if (!allowedRoles.includes(cleanRole)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid role.",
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
      "SELECT id FROM public.users WHERE LOWER(email) = $1",
      [cleanEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const initialStatus =
      cleanRole === "reporter" ? "Inactive" : "Active";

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
        cleanRole,
        cleanJoiningDate,
        initialStatus,
      ]
    );

        // CHANNEL HEAD NOTIFICATION
    if (cleanRole === "reporter") {
      await createChannelHeadNotification({
        title: "New Reporter Registered",
        message: `${cleanName} has registered as a new reporter.`,
        category: "Reporter Updates",
        type: "info",
        details: `Reporter: ${cleanName}\nEmail: ${cleanEmail}`,
      });
    }

    if (cleanRole === "editor") {
      await createChannelHeadNotification({
        title: "New Editor Registered",
        message: `${cleanName} has registered as a new editor.`,
        category: "Editor Updates",
        type: "info",
        details: `Editor: ${cleanName}\nEmail: ${cleanEmail}`,
      });
    }

   
    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("REGISTRATION ERROR:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });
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

    const result = await pool.query(
      `SELECT
         id,
         full_name,
         email,
         mobile,
         password_hash,
         role,
         joining_date,
         account_status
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

    if (!user.password_hash) {
      return res.status(500).json({
        success: false,
        message: "Account configuration error.",
      });
    }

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

    const registeredRole = normalizeRole(user.role);

    if (registeredRole !== cleanRole) {
      return res.status(403).json({
        success: false,
        message: "Selected role does not match your registered role.",
      });
    }

    const accountStatus = String(
      user.account_status || "Inactive"
    ).trim();

    if (
      registeredRole === "reporter" &&
      accountStatus.toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message:
          accountStatus.toLowerCase() === "deleted"
            ? "This reporter account has been deleted."
            : "Your account is inactive. Please contact the Channel Head.",
      });
    }

    if (
      registeredRole === "editor" &&
      accountStatus.toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message: "Your editor account is inactive.",
      });
    }

    if (
      registeredRole === "channel_head" &&
      accountStatus.toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message: "Your Channel Head account is inactive.",
      });
    }

    return res.status(200).json({
      success: true,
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
app.get("/api/users/:id", async (req, res) => {
  try {
    const userId = validId(req.params.id);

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

    const result = await pool.query(
      `SELECT
         id,
         full_name,
         email,
         mobile,
         role,
         joining_date,
         gender,
         account_status
       FROM public.users
       WHERE id = $1 AND LOWER(role) = 'editor'`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Editor profile not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error("EDITOR PROFILE FETCH ERROR:", error.message);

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
    const { full_name, mobile, gender, account_status } = req.body;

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
      gender != null &&
      gender !== "" &&
      !allowedGenders.includes(gender)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid gender.",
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
       SET full_name = $1,
           mobile = $2,
           gender = $3,
           account_status = $4
       WHERE id = $5 AND LOWER(role) = 'editor'
       RETURNING
         id,
         full_name,
         email,
         mobile,
         role,
         joining_date,
         gender,
         account_status`,
      [
        full_name.trim(),
        mobile.trim(),
        gender || null,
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
    console.error("EDITOR PROFILE UPDATE ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile.",
    });
  }
});

// =====================================
// CREATE NEWS / SEND TO EDITOR
// ONLY ACTIVE REPORTER
// =====================================
app.post("/api/news", async (req, res) => {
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

    if (parsedDate === undefined || parsedDate === null) {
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
        breakingNews === true,
        JSON.stringify(safeMediaFiles(mediaFiles)),
      ]
    );

    const news = result.rows[0];

    await createEditorNotificationsForNews({
      newsId: news.id,
      title: "New News Submitted",
      message: `A new news report "${news.news_slug}" has been submitted for editorial review.`,
      category: "New Submission",
      type: "info",
      details: `News: ${news.news_slug}\nStatus: ${news.status}`,
    });
    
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
    console.error("CREATE NEWS ERROR:", error.message);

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
app.patch("/api/news/:id/status", async (req, res) => {
  let client;

  try {
    const newsID = validId(req.params.id);
    const editorID = validId(req.body.editorId);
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
       SET status = $1,
           editor_feedback = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING
         id,
         reporter_id,
         news_slug,
         status,
         editor_feedback,
         updated_at`,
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

    console.error("UPDATE NEWS STATUS ERROR:", error.message);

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
app.post("/api/news/drafts", async (req, res) => {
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

    const cleanFormat =
      typeof newsFormat === "string" ? newsFormat.trim() : "";
    const cleanSlug =
      typeof newsSlug === "string" ? newsSlug.trim() : "";
    const cleanLocation =
      typeof location === "string" ? location.trim() : "";
    const cleanScript =
      typeof script === "string" ? script.trim() : "";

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
        cleanFormat,
        cleanSlug,
        cleanLocation,
        parsedDate,
        cleanScript,
        breakingNews === true,
        JSON.stringify(safeMediaFiles(mediaFiles)),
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
app.patch("/api/news/drafts/:id", async (req, res) => {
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

    const parsedDate = eventDate
      ? validEventDate(eventDate)
      : null;

    if (parsedDate === undefined) {
      return res.status(400).json({
        success: false,
        message: "Invalid event date.",
      });
    }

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
        breakingNews === true,
        JSON.stringify(safeMediaFiles(mediaFiles)),
        draftID,
        reporterID,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Draft not found.",
      });
    }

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
app.get("/api/reporters", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.full_name AS name,
        u.email,
        u.mobile,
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

      LEFT JOIN public.news n
        ON n.reporter_id = u.id

      WHERE LOWER(u.role) = 'reporter'
        AND LOWER(COALESCE(u.account_status, 'Inactive')) <> 'deleted'

      GROUP BY
        u.id,
        u.full_name,
        u.email,
        u.mobile,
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
});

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
app.patch("/api/reporters/:id/status", async (req, res) => {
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
});

// =====================================
// CHANNEL HEAD - DELETE REPORTER
// SAFE SOFT DELETE
// =====================================
app.delete("/api/reporters/:id", async (req, res) => {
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
});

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
        nr.id,
        nr.status,
        n.news_slug,
        nr.reviewed_at,
        u.full_name AS editor_name

      FROM public.news_reviews nr

      JOIN public.news n
        ON n.id = nr.news_id

      JOIN public.users u
        ON u.id = nr.editor_id

      WHERE
        ($1::date IS NULL OR nr.reviewed_at >= $1::date)

        AND (
          $2::date IS NULL
          OR nr.reviewed_at < ($2::date + INTERVAL '1 day')
        )

        AND ($3::text IS NULL OR n.news_format = $3)

        AND ($4::int IS NULL OR n.reporter_id = $4)

        AND ($5::int IS NULL OR nr.editor_id = $5)

      ORDER BY nr.reviewed_at DESC
      LIMIT 10
      `,
      queryParams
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
// CHANNEL HEAD - FETCH ALL EDITORS
// =====================================
app.get("/api/channel-head/editors", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.full_name AS name,
        u.email,
        u.mobile,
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
    console.error("FETCH EDITORS ERROR:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch editors.",
    });
  }
});

// =====================================
// CHANNEL HEAD - ADD NEW EDITOR
// =====================================
app.post("/api/channel-head/editors", async (req, res) => {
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
});

// =====================================
// CHANNEL HEAD - UPDATE EDITOR STATUS
// =====================================
app.patch("/api/channel-head/editors/:id/status", async (req, res) => {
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
});

// =====================================
// CHANNEL HEAD - PERMANENTLY DELETE EDITOR
// DELETE EDITOR AND ALL DIRECTLY LINKED DATA
// =====================================
app.delete("/api/channel-head/editors/:id", async (req, res) => {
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

    // Verify editor exists and lock the account during deletion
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

    // Find every table having a foreign key referencing users.id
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

    // Delete records associated with this editor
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

    // Permanently delete editor account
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
});


// =====================================
// CHANNEL HEAD PROFILE API
// =====================================

// GET CHANNEL HEAD PROFILE
app.get("/api/channel-head/profile/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid user ID." });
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
   FROM users
   WHERE id = $1
   AND LOWER(role) = 'channel_head'`,
  [id]
);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Channel Head profile not found."
      });
    }

    res.status(200).json({
      message: "Profile fetched successfully.",
      profile: result.rows[0]
    });
  } catch (error) {
    console.error("Channel Head Profile GET Error:", error);
    res.status(500).json({
      message: "Failed to fetch profile."
    });
  }
});


// UPDATE CHANNEL HEAD PROFILE
app.put("/api/channel-head/profile/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { date_of_birth, address, gender } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    if (
      date_of_birth !== null &&
      date_of_birth !== "" &&
      !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)
    ) {
      return res.status(400).json({
        message: "Invalid date of birth format."
      });
    }

    if (
      typeof address !== "string" ||
      typeof gender !== "string"
    ) {
      return res.status(400).json({
        message: "Address and gender must be valid text."
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET
         date_of_birth = $1,
         address = $2,
         gender = $3
       WHERE id = $4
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
         gender`,
      [
        date_of_birth || null,
        address.trim(),
        gender.trim(),
        id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Channel Head profile not found."
      });
    }

    res.status(200).json({
      message: "Profile updated successfully.",
      profile: result.rows[0]
    });
  } catch (error) {
    console.error("Channel Head Profile UPDATE Error:", error);
    res.status(500).json({
      message: "Failed to update profile."
    });
  }
});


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
// START EM-AXIS SERVER
// =====================================
app.listen(PORT, () => {
  console.log(`EM-AXIS server running on port ${PORT}`);
});
