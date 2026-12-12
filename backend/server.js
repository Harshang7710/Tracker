const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
const allowedOrigins = (process.env.CLIENT_ORIGIN || "https://harshang7710.github.io,http://localhost:5500").split(",").map(x => x.trim());
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); callback(new Error("Origin not allowed")); } }));

let users;
let data;
const required = ["MONGODB_URI", "JWT_SECRET"];
for (const key of required) if (!process.env[key]) { console.error(`Missing environment variable: ${key}`); process.exit(1); }

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
app.use("/api/auth", authLimiter);

function tokenFor(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "14d" });
}
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try { req.userId = jwt.verify(token, process.env.JWT_SECRET).sub; next(); }
  catch { res.status(401).json({ error: "Please sign in again." }); }
}
function validEmail(email) { return typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "Daymark API" }));

app.post("/api/auth/register", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!validEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: "Password must be 8–72 characters." });
    if (await users.findOne({ email })) return res.status(409).json({ error: "An account with this email already exists." });
    const user = { email, passwordHash: await bcrypt.hash(password, 12), createdAt: new Date() };
    const result = await users.insertOne(user);
    user._id = result.insertedId;
    res.status(201).json({ token: tokenFor(user), user: { email } });
  } catch (error) { console.error(error); res.status(500).json({ error: "Could not create account." }); }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await users.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
    res.json({ token: tokenFor(user), user: { email: user.email } });
  } catch (error) { console.error(error); res.status(500).json({ error: "Could not sign in." }); }
});

app.get("/api/auth/me", auth, async (req, res) => {
  const user = await users.findOne({ _id: new ObjectId(req.userId) }, { projection: { email: 1 } });
  if (!user) return res.status(404).json({ error: "Account not found." });
  res.json({ user: { email: user.email } });
});

app.get("/api/data", auth, async (req, res) => {
  const saved = await data.findOne({ userId: new ObjectId(req.userId) });
  res.json(saved ? { exists: true, tasks: saved.tasks || [], categories: saved.categories || ["Personal", "Work", "Study"] } : { exists: false, tasks: [], categories: ["Personal", "Work", "Study"] });
});

app.put("/api/data", auth, async (req, res) => {
  const tasks = req.body.tasks;
  const categories = req.body.categories;
  if (!Array.isArray(tasks) || tasks.length > 5000 || !Array.isArray(categories) || categories.length > 100) return res.status(400).json({ error: "Invalid task data." });
  await data.updateOne(
    { userId: new ObjectId(req.userId) },
    { $set: { tasks, categories, updatedAt: new Date() }, $setOnInsert: { userId: new ObjectId(req.userId) } },
    { upsert: true }
  );
  res.json({ ok: true });
});

const port = process.env.PORT || 3000;
async function start() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "daymark");
  users = db.collection("users");
  data = db.collection("user_data");
  await users.createIndex({ email: 1 }, { unique: true });
  await data.createIndex({ userId: 1 }, { unique: true });
  app.listen(port, () => console.log(`Daymark API listening on ${port}`));
}
start().catch(error => { console.error("Database connection failed:", error); process.exit(1); });
