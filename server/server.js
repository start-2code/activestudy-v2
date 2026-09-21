
import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express';
import { publishableKeyFromHost } from '@clerk/shared/keys';
import bodyParser from 'body-parser';
import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fileUpload from 'express-fileupload';
import fs from 'fs';
import os from 'os';
import path, { dirname } from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

import { requireStudent, requireTeacher } from './authorization.js';
import { getComponents, saveComponents } from './componentStorage.js';
import {
  deleteStoredActivityData,
  getActivityAssignments,
  getAssignedActivityIds,
  getStoredActivityResults,
  getStoredStudentResult,
  isStudentAssigned,
  markAssignmentStarted,
  renameStoredActivityData,
  replaceActivityAssignments,
  upsertStoredStudentResult,
} from './database.js';
import {
  createActivity,
  deleteActivity,
  getActivityEmailDetails,
  getActivityFile,
  listActivities,
  migrateLocalUploads,
  renameActivity,
} from './googleDriveStorage.js';
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from './middlewares/clerkProxyMiddleware.js';
import { buildCompletedActivityImages, sendAssignmentEmail, sendResultEmail } from './resultEmail.js';
import { getPrimaryEmailAddress, getStudentDisplayName } from './studentIdentity.js';
import { calculateStudentResult } from './studentResults.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '4000', 10);
const CONFIG_PATH = path.join(__dirname, 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const execFileAsync = promisify(execFile);
const PDF_REVIEW_TTL_MS = 30 * 60 * 1000;
const pdfReviewSessions = new Map();

app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? '',
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);
const setDefaultConfig = () => {
  const DEFAULT_CONFIG = {
    disable_teacher: false,
  };

  if (fs.existsSync(CONFIG_PATH)) {
    return;
  }

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
};

const getConfig = () => JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

const getOrCreateRole = async (userId) => {
  const user = await clerkClient.users.getUser(userId);
  const existingRole = user.privateMetadata?.role;
  if (existingRole === 'teacher' || existingRole === 'student') {
    return existingRole;
  }

  const firstPage = await clerkClient.users.getUserList({ limit: 1, orderBy: '+created_at' });
  const role = firstPage.data[0]?.id === userId ? 'teacher' : 'student';
  await clerkClient.users.updateUserMetadata(userId, {
    privateMetadata: { ...user.privateMetadata, role },
  });
  return role;
};

const requireAuth = async (req, res, next) => {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    return res.status(401).json({ success: false, error: 'Sign in required' });
  }
  try {
    req.userId = userId;
    req.userRole = await getOrCreateRole(userId);
    next();
  } catch (error) {
    console.error('Unable to resolve user role', error);
    res.status(500).json({ success: false, error: 'Unable to verify account role' });
  }
};

const ensureActivityAccess = async (req, res, activityId, { markStarted = false } = {}) => {
  if (req.userRole === 'teacher') {
    return true;
  }
  const assigned = await isStudentAssigned(activityId, req.userId);
  if (!assigned) {
    res.status(403).json({ success: false, error: 'This activity has not been assigned to you' });
    return false;
  }
  if (markStarted) {
    await markAssignmentStarted(activityId, req.userId);
  }
  return true;
};

const getRegisteredStudents = async () => {
  const students = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const page = await clerkClient.users.getUserList({ limit, offset, orderBy: '+created_at' });
    students.push(...page.data.filter((user) => user.privateMetadata?.role === 'student'));
    if (page.data.length < limit || offset + limit >= page.totalCount) {
      break;
    }
    offset += limit;
  }
  return students;
};

const getRandomSalt = () => (Math.random() + 1).toString(36).substring(7);

const convertPdfToImages = async (filePath, outputDir) => {
  const outputPrefix = path.join(outputDir, 'page');

  await execFileAsync('pdftoppm', ['-png', '-r', '150', filePath, outputPrefix], {
    maxBuffer: 10 * 1024 * 1024,
  });

  return fs
    .readdirSync(outputDir)
    .filter((fileName) => fileName.endsWith('.png'))
    .sort((first, second) => first.localeCompare(second, undefined, { numeric: true }));
};

const removePdfReviewSession = (sessionId) => {
  const session = pdfReviewSessions.get(sessionId);
  if (!session) {
    return;
  }

  clearTimeout(session.timeoutId);
  pdfReviewSessions.delete(sessionId);
  fs.rmSync(session.directory, { recursive: true, force: true });
};

const createPdfReviewSession = ({ userId, directory, pdfName, imageNames }) => {
  const sessionId = randomUUID();
  const timeoutId = setTimeout(() => removePdfReviewSession(sessionId), PDF_REVIEW_TTL_MS);
  timeoutId.unref?.();
  pdfReviewSessions.set(sessionId, { userId, directory, pdfName, imageNames, timeoutId });
  return sessionId;
};

app.use(bodyParser.json());
app.use(fileUpload());
app.use(express.static('build'));

app.get('/dir/uploads/:id/images/:fileName', requireAuth, async (req, res) => {
  try {
    if (!(await ensureActivityAccess(req, res, req.params.id))) {
      return;
    }
    const file = await getActivityFile({
      activityId: req.params.id,
      fileName: req.params.fileName,
    });

    if (!file) {
      res.status(404).json({ success: false, error: 'Image not found' });
      return;
    }

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(file.data);
  } catch (error) {
    console.error('Unable to read image from Google Drive', error);
    res.status(502).json({ success: false, error: 'Unable to read image storage' });
  }
});

app.get('/api/students', requireAuth, requireTeacher, async (_req, res) => {
  try {
    const students = await getRegisteredStudents();
    res.json({
      success: true,
      data: students.map((student) => ({
        id: student.id,
        name: getStudentDisplayName(student),
        email: getPrimaryEmailAddress(student),
      })),
    });
  } catch (error) {
    console.error('Unable to list registered students', error);
    res.status(502).json({ success: false, error: 'Unable to list students' });
  }
});

app.get('/api/assignments/:id', requireAuth, requireTeacher, async (req, res) => {
  try {
    const assignments = await getActivityAssignments(req.params.id);
    res.json({
      success: true,
      data: assignments.map((assignment) => ({
        studentId: assignment.student_user_id,
        assignedAt: assignment.assigned_at,
        dueAt: assignment.due_at,
        startedAt: assignment.started_at,
        completedAt: assignment.completed_at,
        score: assignment.score,
        totalScore: assignment.total_score,
        status: assignment.completed_at ? 'completed' : assignment.started_at ? 'in_progress' : 'not_started',
      })),
    });
  } catch (error) {
    console.error('Unable to read activity assignments', error);
    res.status(502).json({ success: false, error: 'Unable to read assignments' });
  }
});

app.post('/api/assignments/:id', requireAuth, requireTeacher, async (req, res) => {
  const studentIds = [...new Set(Array.isArray(req.body?.studentIds) ? req.body.studentIds : [])];
  const dueAt = req.body?.dueAt || null;

  if (studentIds.some((studentId) => typeof studentId !== 'string') || studentIds.length > 100) {
    res.status(400).json({ success: false, error: 'Invalid student selection' });
    return;
  }
  if (dueAt && Number.isNaN(Date.parse(dueAt))) {
    res.status(400).json({ success: false, error: 'Invalid due date' });
    return;
  }

  try {
    const registeredStudents = await getRegisteredStudents();
    const studentsById = new Map(registeredStudents.map((student) => [student.id, student]));
    if (studentIds.some((studentId) => !studentsById.has(studentId))) {
      res.status(400).json({ success: false, error: 'One or more selected students are unavailable' });
      return;
    }

    await replaceActivityAssignments({
      activityId: req.params.id,
      teacherUserId: req.userId,
      studentUserIds: studentIds,
      dueAt,
    });

    const appBaseUrl = process.env.APP_BASE_URL;
    const emailResults = appBaseUrl
      ? await Promise.allSettled(
          studentIds.map((studentId) => {
            const student = studentsById.get(studentId);
            const recipient = getPrimaryEmailAddress(student);
            if (!recipient) {
              throw new Error('Student email unavailable');
            }
            return sendAssignmentEmail({
              recipient,
              studentName: getStudentDisplayName(student),
              activityId: req.params.id,
              activityUrl: `${appBaseUrl.replace(/\/$/, '')}/uploads/${encodeURIComponent(req.params.id)}`,
              dueAt,
            });
          }),
        )
      : [];
    const emailsSent = emailResults.filter(({ status }) => status === 'fulfilled').length;

    res.json({
      success: true,
      data: { assignedCount: studentIds.length, emailsSent },
      warning:
        emailsSent < studentIds.length
          ? 'Assignments were saved, but one or more notification emails could not be sent.'
          : null,
    });
  } catch (error) {
    console.error('Unable to assign activity', error);
    res.status(502).json({ success: false, error: 'Unable to assign this activity' });
  }
});

app.get('/api/auth-config', (_req, res) => {
  res.json({ publishableKey: process.env.CLERK_PUBLISHABLE_KEY });
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ success: true, data: { role: req.userRole } });
});

app.post('/api/config', async (req, res) => {
  console.log(`GET /api/config`);
  const config = getConfig();
  const host = req.headers.host;
  const subdomain = host.split('.')[0];
  console.log(subdomain);
  if (subdomain === 'edit') {
    console.log('Edit subdomain accessed');
    // Enable specific features
    config.disable_teacher = false;
  }  

  res.json(config);
});

app.post('/api/convert-pdf', requireAuth, requireTeacher, async (req, res) => {
  console.log(`POST /api/convert-pdf`);

  const host = req.headers.host;
  const subdomain = host.split('.')[0];
  console.log(subdomain);
  const config = getConfig();

  if (subdomain === 'edit') {
    console.log('Edit subdomain accessed');
    config.disable_teacher = false;
  } else if (subdomain === 'test') {
    console.log('Test subdomain accessed');

    if (config?.disable_teacher) {
      res.status(401).json({ success: false, error: 'This action is disabled' });
      return;
    }
  }

  const file = req?.files?.file;

  if (!file) {
    res.status(400).json({ success: false, error: 'File not found in request data' });
    return;
  }

  const currentUploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'activestudy-'));
  let keepForReview = false;

  console.log(`Create uploads dir with random sub-dir`);
  console.log(`currentUploadsDir: `, currentUploadsDir);
  fs.mkdirSync(currentUploadsDir, { recursive: true });

  const safeFileName = path.basename(file.name);
  const fileUploadPath = path.join(currentUploadsDir, safeFileName);

  try {
    console.log(`Move uploaded file to uploads dir`);
    await new Promise((resolve, reject) => {
      file.mv(fileUploadPath, function (err) {
        if (err) {
          reject(err);
          return;
        }
        resolve(true);
      });
    });

    console.log(`Create dir for images`);
    const imagesUploadsDir = path.join(currentUploadsDir, 'images');
    fs.mkdirSync(imagesUploadsDir, { recursive: true });

    const result = await convertPdfToImages(fileUploadPath, imagesUploadsDir);
    console.log(`Conversion complete with ${result.length} pages`);

    const sessionId = createPdfReviewSession({
      userId: req.userId,
      directory: currentUploadsDir,
      pdfName: safeFileName,
      imageNames: result,
    });
    keepForReview = true;

    console.log(`Success, return PDF review session`);
    res.json({
      success: true,
      data: {
        sessionId,
        pdfName: safeFileName,
        images: result.map((name) => ({
          name,
          url: `/api/pdf-reviews/${encodeURIComponent(sessionId)}/images/${encodeURIComponent(name)}`,
        })),
      },
    });
  } catch (error) {
    console.error(`Conversion failed:`, error);
    res.status(400).json({ success: false, error: error.message });
  } finally {
    if (!keepForReview) {
      fs.rmSync(currentUploadsDir, { recursive: true, force: true });
    }
  }
});

app.get('/api/pdf-reviews/:sessionId/images/:fileName', requireAuth, requireTeacher, (req, res) => {
  const session = pdfReviewSessions.get(req.params.sessionId);
  const fileName = path.basename(req.params.fileName);

  if (!session || session.userId !== req.userId || !session.imageNames.includes(fileName)) {
    res.status(404).json({ success: false, error: 'PDF review image not found' });
    return;
  }

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(path.join(session.directory, 'images', fileName));
});

app.delete('/api/pdf-reviews/:sessionId', requireAuth, requireTeacher, (req, res) => {
  const session = pdfReviewSessions.get(req.params.sessionId);
  if (!session || session.userId !== req.userId) {
    res.status(404).json({ success: false, error: 'PDF review session not found or expired' });
    return;
  }

  removePdfReviewSession(req.params.sessionId);
  res.json({ success: true });
});

app.post('/api/complete-pdf-review', requireAuth, requireTeacher, async (req, res) => {
  const sessionId = req.body?.sessionId;
  const session = pdfReviewSessions.get(sessionId);

  if (!session || session.userId !== req.userId) {
    res.status(404).json({ success: false, error: 'PDF review session not found or expired' });
    return;
  }

  const uploadedImages = Array.isArray(req.files?.images)
    ? req.files.images
    : req.files?.images
      ? [req.files.images]
      : [];
  const uploadedByName = new Map(uploadedImages.map((image) => [path.basename(image.name), image]));

  if (
    uploadedImages.length !== session.imageNames.length ||
    session.imageNames.some((name) => !uploadedByName.has(name))
  ) {
    res.status(400).json({ success: false, error: 'Every PDF page must be included before saving' });
    return;
  }

  const activityId = `${Date.now()}_${getRandomSalt()}`;

  try {
    const normalizedImages = await Promise.all(
      session.imageNames.map(async (name) => ({
        name,
        data: await sharp(uploadedByName.get(name).data)
          .png({ compressionLevel: 9, palette: true, quality: 90 })
          .toBuffer(),
      })),
    );

    await createActivity({
      id: activityId,
      pdfName: session.pdfName,
      pdfData: fs.readFileSync(path.join(session.directory, session.pdfName)),
      imageFiles: normalizedImages,
    });

    removePdfReviewSession(sessionId);
    res.json({ success: true, data: `/${path.join('uploads', activityId)}` });
  } catch (error) {
    console.error('Unable to save reviewed PDF activity:', error);
    res.status(502).json({ success: false, error: 'Unable to save the reviewed activity. Please try again.' });
  }
});

app.get('/api/uploads', requireAuth, async (req, res) => {
  console.log(`GET /api/uploads`);

  try {
    const uploads = await listActivities();
    if (req.userRole === 'teacher') {
      res.json({ success: true, data: uploads });
      return;
    }
    const assignedActivityIds = new Set(await getAssignedActivityIds(req.userId));
    res.json({
      success: true,
      data: uploads.filter(({ dir }) => assignedActivityIds.has(path.posix.basename(dir))),
    });
  } catch (error) {
    console.error('Unable to list Google Drive uploads', error);
    res.status(502).json({ success: false, error: 'Unable to read upload storage' });
  }
});

app.delete('/api/uploads/:id', requireAuth, requireTeacher, async (req, res) => {
  const { id } = req.params;

  console.log(`DELETE /api/uploads/${id || ''}`);

  if (!id || path.basename(id) !== id || id.includes('..')) {
    res.status(400).json({ success: false, error: 'Invalid upload ID' });
    return;
  }

  try {
    const deleted = await deleteActivity(id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Upload not found' });
      return;
    }
    await deleteStoredActivityData(id);
    res.json({ success: true });
  } catch (error) {
    console.error('Unable to delete Google Drive upload', error);
    res.status(502).json({ success: false, error: 'Unable to update upload storage' });
  }
});

app.post('/api/uploads/:id', requireAuth, requireTeacher, async (req, res) => {
  const id = req?.params?.id;
  const nextId = req?.body?.nextId;

  console.log(`POST /api/uploads/${id}`);

  if (!nextId) {
    res.status(400).json({ success: false, error: 'nextId body parameter is not found' });
    return;
  }

  if (
    path.basename(id) !== id ||
    path.basename(nextId) !== nextId ||
    id.includes('..') ||
    nextId.includes('..') ||
    nextId.trim().length === 0 ||
    nextId.trim().length > 50
  ) {
    res.status(400).json({ success: false, error: 'Invalid activity name' });
    return;
  }

  try {
    const result = await renameActivity(id, nextId.trim());

    if (!result.found) {
      res.status(404).json({ success: false, error: 'Upload not found' });
      return;
    }

    if (result.conflict) {
      res.status(400).json({ success: false, error: 'Activity with this name already exists' });
      return;
    }

    await renameStoredActivityData(id, nextId.trim());
    res.json({ success: true });
  } catch (error) {
    console.error('Unable to rename Google Drive upload', error);
    res.status(502).json({ success: false, error: 'Unable to update upload storage' });
  }
});

app.get('/api/components/:id', requireAuth, async (req, res) => {
  const id = req?.params?.id;

  console.log(`POST /api/uploads/${id || ''}`);

  try {
    if (!(await ensureActivityAccess(req, res, id, { markStarted: true }))) {
      return;
    }
    const result = await getComponents(id);
    res.json({ success: true, data: result.components });
  } catch (error) {
    console.error('Unable to read activity configuration', error);
    res.status(502).json({ success: false, error: 'Unable to read activity data' });
  }
});

app.post('/api/components/:id', requireAuth, requireTeacher, async (req, res) => {
  const id = req?.params?.id;

  console.log(`POST /api/uploads/${id || ''}`);

  const components = req?.body || [];

  try {
    const saved = await saveComponents(id, components);
    if (!saved) {
      res.status(400).json({ success: false, error: 'Uploads directory with provided ID is not found' });
      return;
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Unable to save components to PostgreSQL', error);
    res.status(502).json({ success: false, error: 'Unable to save activity data' });
  }
});

app.get('/api/results/:id', requireAuth, requireStudent, async (req, res) => {
  try {
    if (!(await ensureActivityAccess(req, res, req.params.id))) {
      return;
    }
    const result = await getStoredStudentResult(req.params.id, req.userId);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Unable to read student result from PostgreSQL', error);
    res.status(502).json({ success: false, error: 'Unable to read activity result' });
  }
});

app.get('/api/teacher/results/:id', requireAuth, requireTeacher, async (req, res) => {
  try {
    const results = await getStoredActivityResults(req.params.id);
    const studentIds = [...new Set(results.map(({ user_id: userId }) => userId))];
    const students = await Promise.all(
      studentIds.map(async (userId) => {
        try {
          const user = await clerkClient.users.getUser(userId);
          return [userId, getStudentDisplayName(user)];
        } catch (error) {
          console.error(`Unable to resolve student identity for ${userId}`, error);
          return [userId, 'Unknown student'];
        }
      }),
    );
    const studentNames = new Map(students);
    const namedResults = results.map((result) => ({
      ...result,
      student_name: studentNames.get(result.user_id) || 'Unknown student',
    }));
    res.json({ success: true, data: namedResults });
  } catch (error) {
    console.error('Unable to read activity results from PostgreSQL', error);
    res.status(502).json({ success: false, error: 'Unable to read activity results' });
  }
});

app.post('/api/results/:id', requireAuth, requireStudent, async (req, res) => {
  const submission = req.body?.components;
  if (!Array.isArray(submission)) {
    res.status(400).json({ success: false, error: 'Activity answers are required' });
    return;
  }

  try {
    if (!(await ensureActivityAccess(req, res, req.params.id))) {
      return;
    }
    const configuration = await getComponents(req.params.id);
    if (!configuration.activityFound) {
      res.status(404).json({ success: false, error: 'Activity not found' });
      return;
    }

    const calculated = calculateStudentResult(configuration.components, submission);
    const saved = await upsertStoredStudentResult({
      activityId: req.params.id,
      userId: req.userId,
      ...calculated,
    });
    let emailDelivery = { sent: false, error: null };

    try {
      const [student, activityEmailDetails] = await Promise.all([
        clerkClient.users.getUser(req.userId),
        getActivityEmailDetails(req.params.id),
      ]);
      const studentEmail = getPrimaryEmailAddress(student);
      const teacherEmail = activityEmailDetails?.ownerEmail;

      if (!studentEmail) {
        throw new Error('The student account does not have an email address');
      }
      if (!teacherEmail) {
        throw new Error('The activity owner email address is unavailable');
      }
      if (!activityEmailDetails?.images?.length) {
        throw new Error('The original activity images are unavailable');
      }

      const studentName = getStudentDisplayName(student);
      const completedImages = await buildCompletedActivityImages({
        sourceImages: activityEmailDetails.images,
        components: configuration.components,
        studentName,
        result: saved,
      });
      const recipients = [...new Set([studentEmail, teacherEmail])];

      await Promise.all(
        recipients.map((recipient) =>
          sendResultEmail({
            recipient,
            activityId: req.params.id,
            studentName,
            result: saved,
            images: completedImages,
          }),
        ),
      );
      emailDelivery = { sent: true, error: null };
    } catch (emailError) {
      console.error('Unable to email completed activity result', emailError);
      emailDelivery = {
        sent: false,
        error: 'Your score was saved, but the result email could not be sent.',
      };
    }

    res.json({ success: true, data: saved, emailDelivery });
  } catch (error) {
    console.error('Unable to save student result to PostgreSQL', error);
    res.status(502).json({ success: false, error: 'Unable to save activity result' });
  }
});

app.get(/.*/, (req, res) => {
  res.sendFile(path.resolve(__dirname, '..', 'build', 'index.html'));
});

const startServer = async () => {
  setDefaultConfig();

  const migration = await migrateLocalUploads(UPLOADS_DIR);
  if (migration.migrated || migration.skipped) {
    console.log(
      `Google Drive migration complete: ${migration.migrated} migrated, ${migration.skipped} already present`,
    );
  }

  app.listen(port, () => {
    console.log(`Server is running at http://0.0.0.0:${port}`);
  });
};

startServer().catch((error) => {
  console.error('Unable to initialize Google Drive storage', error);
  process.exit(1);
});
