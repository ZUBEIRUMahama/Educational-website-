// ============================================
// FILE 2: server.js - BACKEND - ONE FILE
// Connects to database.js
// ============================================
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const { connectDB, Course, Student, Payment } = require('./database.js');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// ===== ADMIN - Change only here =====

const PORT = 3000;

// ===== CONNECT BACKEND TO DATABASE =====
connectDB();
 
if(!fs.existsSync('uploads')) fs.mkdirSync('uploads');
const upload = multer({ dest: 'uploads/' });

// ===== REGISTER - RULE: NO DUPLICATE =====
app.post('/auth/register', async (req, res) => {
  const { firstName, lastName, nickname, email, password } = req.body;
  if(!firstName || !email || !password) return res.json({ success: false, message: 'Fill all fields' });
  const exists = await Student.findOne({ email: email });
  if(exists) return res.json({ success: false, message: 'This email already exists. Login instead.' });
  if(email === ADMIN_EMAIL) return res.json({ success: false, message: 'This email is for Admin.' });
  const s = await Student.create({ firstName, lastName, nickname, email, password });
  res.json({ success: true, student: { id: s._id, firstName: s.firstName, email: s.email, role: 'student' } });
});

// ===== LOGIN - RULE: CHECK ADMIN OR STUDENT - RULE: WRONG PASSWORD = NO ACCESS =====
app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if(email === ADMIN_EMAIL && password === ADMIN_PASSWORD){
    return res.json({ success: true, role: 'admin', redirect: 'admin-dashboard.html' });
  }
  const s = await Student.findOne({ email: email, password: password });
  if(!s) return res.json({ success: false, message: 'Wrong email or password. Access denied.' });
  res.json({ success: true, role: 'student', redirect: 'student-dashboard.html', student: { id: s._id, firstName: s.firstName, lastName: s.lastName, email: s.email } });
});

// ===== COURSES =====
app.post('/courses/upload', upload.fields([{name:'video'},{name:'pdf'},{name:'image'}]), async (req, res) => {
  const c = await Course.create({
    title: req.body.title, level: req.body.level, subject: req.body.subject,
    description: req.body.description, price: Number(req.body.price) || 0,
    video: req.files.video ? '/uploads/' + req.files.video[0].filename : '',
    pdf: req.files.pdf ? '/uploads/' + req.files.pdf[0].filename : '',
    image: req.files.image ? '/uploads/' + req.files.image[0].filename : ''
  });
  res.json({ success: true, course: c });
});
app.get('/courses', async (req, res) => { res.json({ success: true, courses: await Course.find() }); });
app.get('/admin/courses', async (req, res) => { res.json({ success: true, courses: await Course.find() }); });

// ===== WATCH - RULE: IF DIDN'T PAY, DON'T GIVE PAID COURSE =====
app.get('/courses/:id', async (req, res) => {
  const course = await Course.findById(req.params.id);
  if(!course) return res.json({ success: false, message: 'Course not found' });
  const email = req.query.email || "";
  if(Number(course.price) === 0) return res.json({ success: true, allowed: true, course: course });
  const paid = await Payment.findOne({ email: email, courseId: String(course._id), status: 'Success' });
  if(!paid) return res.json({ success: true, allowed: false, message: 'You have not paid. Pay first to watch.', course: { _id: course._id, title: course.title, price: course.price } });
  res.json({ success: true, allowed: true, course: course });
});

app.post('/change-price', async (req, res) => {
  const c = await Course.findById(req.body.courseId);
  if(c){ c.price = Number(req.body.price); await c.save(); }
  res.json({ success: true, course: c });
});
app.delete('/courses/:id', async (req, res) => { await Course.findByIdAndDelete(req.params.id); res.json({ success: true }); });

// ===== STUDENTS + PAYMENTS + DASHBOARD =====
app.get('/admin/students', async (req, res) => { res.json({ success: true, students: await Student.find().select('-password') }); });
app.post('/payments', async (req, res) => {
  const p = await Payment.create({ studentName: req.body.studentName, email: req.body.email, course: req.body.course, courseId: req.body.courseId, amount: Number(req.body.amount), status: 'Success' });
  res.json({ success: true, payment: p });
});
app.get('/admin/payments', async (req, res) => {
  const payments = await Payment.find();
  let total = 0; payments.forEach(p => total += p.amount);
  res.json({ success: true, payments, totalMoney: total });
});
app.get('/admin/dashboard', async (req, res) => {
  const payments = await Payment.find();
  let total = 0; payments.forEach(p => total += p.amount);
  res.json({ success: true, totalCourses: await Course.countDocuments(), totalStudents: await Student.countDocuments(), totalPayments: payments.length, totalMoney: total });
});

app.get('/', (req, res) => res.json({ success: true, message: 'Backend running' }));
app.listen(PORT, () => console.log('Backend running'));