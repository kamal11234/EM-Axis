
const bcrypt = require("bcrypt");
const pool = require("./db");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise((resolve) => rl.question(question, resolve));

async function createFirstChannelHead() {
  try {
    console.log("\n--- First Channel Head Setup ---\n");

    const fullName = (await ask("Full Name: ")).trim();
    const email = (await ask("Email: ")).trim().toLowerCase();
    const mobile = (await ask("Mobile: ")).trim();
    const joiningDate = (await ask("Joining Date (YYYY-MM-DD): ")).trim();
    const password = await ask("Password: ");

    if (!fullName || !email || !password) {
      throw new Error("Name, email and password are required.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address.");
    }

    if (password.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    const existing = await pool.query(
      `SELECT id FROM users WHERE role = 'channel_head' AND account_status = 'Active'`
    );

    if (existing.rowCount > 0) {
      throw new Error("An active Channel Head already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users
       (full_name, email, mobile, password_hash, role,
        joining_date, account_status, session_version)
       VALUES ($1, $2, $3, $4, 'channel_head', $5, 'Active', 1)
       RETURNING id, full_name, email, role, account_status`,
      [
        fullName,
        email,
        mobile || null,
        passwordHash,
        joiningDate || null,
      ]
    );

    console.log("\nFirst Channel Head created successfully!");
    console.table(result.rows);
  } catch (error) {
    console.error("\nSetup failed:", error.message);
  } finally {
    rl.close();
    await pool.end();
  }
}

createFirstChannelHead();
