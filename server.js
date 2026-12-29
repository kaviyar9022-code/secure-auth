const env = require('./config');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { User, Otp, Session } = require('./models');

const app = express();
// upgrade-insecure-requests is off so Safari works on http://localhost
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50,
  message: { message: 'Too many attempts. Please try again later.' } }));

const SESSION_MS = 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: env.NODE_ENV === 'production' };
const str = v => (typeof v === 'string' ? v : '');
const cleanEmail = v => str(v).trim().toLowerCase();
const hash = v => crypto.createHmac('sha256', env.JWT_SECRET).update(v).digest('hex');
const fail = (res, status, message) => res.status(status).json({ message });
const strong = p => p.length >= 8 && p.length <= 72 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
const RULE = 'Password needs 8+ characters with uppercase, lowercase and a number.';

async function sendOtp(email, purpose) {
  const code = String(crypto.randomInt(100000, 1000000));
  await Otp.deleteMany({ email, purpose });
  await Otp.create({ email, purpose, codeHash: hash(code), expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
  console.log(`\n>>> OTP for ${email} (${purpose}): ${code}\n`);
}

async function checkOtp(email, purpose, code) {
  const otp = await Otp.findOneAndUpdate(
    { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } });
  if (!otp || otp.codeHash !== hash(code)) return false;
  const used = await Otp.deleteOne({ _id: otp._id });
  return used.deletedCount === 1;
}

app.post('/api/auth/register', async (req, res) => {
  const name = str(req.body.name).trim();
  const email = cleanEmail(req.body.email);
  const password = str(req.body.password);
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return fail(res, 400, 'Enter a valid name and email.');
  if (!strong(password)) return fail(res, 400, RULE);
  if (await User.exists({ email })) return fail(res, 409, 'This email is already registered.');
  await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ message: 'Account created. Please sign in.' });
});

app.post('/api/auth/login', async (req, res) => {
  const email = cleanEmail(req.body.email);
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(str(req.body.password), user.passwordHash)))
    return fail(res, 401, 'Incorrect email or password.');
  await sendOtp(email, 'login');
  res.json({ message: 'Enter the OTP shown in the server terminal.' });
});

app.post('/api/auth/verify', async (req, res) => {
  const email = cleanEmail(req.body.email);
  if (!(await checkOtp(email, 'login', str(req.body.otp).trim())))
    return fail(res, 401, 'Invalid or expired OTP.');
  const user = await User.findOne({ email });
  const session = await Session.create({ userId: user._id, expiresAt: new Date(Date.now() + SESSION_MS) });
  const token = jwt.sign({ sid: session.id }, env.JWT_SECRET, { expiresIn: '1h' });
  res.cookie('token', token, { ...cookieOptions, maxAge: SESSION_MS });
  res.json({ message: 'Signed in.' });
});

app.post('/api/auth/forgot', async (req, res) => {
  const email = cleanEmail(req.body.email);
  if (await User.exists({ email })) await sendOtp(email, 'reset');
  res.json({ message: 'If an account exists, an OTP has been sent.' });
});

app.post('/api/auth/reset', async (req, res) => {
  const email = cleanEmail(req.body.email);
  const password = str(req.body.password);
  if (!strong(password)) return fail(res, 400, RULE);
  if (!(await checkOtp(email, 'reset', str(req.body.otp).trim())))
    return fail(res, 401, 'Invalid or expired OTP.');
  const user = await User.findOneAndUpdate({ email }, { passwordHash: await bcrypt.hash(password, 12) });
  await Session.deleteMany({ userId: user._id });
  res.json({ message: 'Password updated. Please sign in.' });
});

async function requireAuth(req, res, next) {
  let sid;
  try { sid = jwt.verify(req.cookies.token, env.JWT_SECRET, { algorithms: ['HS256'] }).sid; }
  catch { return fail(res, 401, 'Please sign in.'); }
  const session = await Session.findOne({ _id: sid, expiresAt: { $gt: new Date() } });
  const user = session && await User.findById(session.userId);
  if (!user) return fail(res, 401, 'Session expired. Please sign in.');
  req.user = user;
  req.session = session;
  next();
}
const requireAdmin = (req, res, next) =>
  req.user.role === 'admin' ? next() : fail(res, 403, 'Admins only.');

app.get('/api/me', requireAuth, (req, res) => {
  const { name, email, role } = req.user;
  res.json({ name, email, role });
});
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  res.json(await User.find({}, 'name email role -_id'));
});
app.post('/api/logout', requireAuth, async (req, res) => {
  await req.session.deleteOne();
  res.clearCookie('token', cookieOptions).json({ message: 'Signed out.' });
});

app.use((err, req, res, next) => {
  console.error(err.message);
  fail(res, err.status || 500, 'Something went wrong.');
});

mongoose.connect(env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(env.PORT, () => console.log(`Open http://localhost:${env.PORT}`));
  })
  .catch(e => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
