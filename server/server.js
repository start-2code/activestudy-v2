
import bodyParser from 'body-parser';
import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express';
import { publishableKeyFromHost } from '@clerk/shared/keys';
import { execFile } from 'child_process';
import dotenv from 'dotenv';
import express from 'express';
import fileUpload from 'express-fileupload';
import fs from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from './middlewares/clerkProxyMiddleware.js';
import { requireTeacher } from './authorization.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '4000', 10);
const CONFIG_PATH = path.join(__dirname, 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const execFileAsync = promisify(execFile);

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

const getRandomSalt = () => (Math.random() + 1).toString(36).substring(7);

const convertPdfToImages = async (filePath, outputDir) => {
  const outputPrefix = path.join(outputDir, 'page');

  await execFileAsync('pdftoppm', ['-png', '-r', '150', filePath, outputPrefix], {
    maxBuffer: 10 * 1024 * 1024,
  });

  return fs.readdirSync(outputDir).filter((fileName) => fileName.endsWith('.png'));
};

app.use(bodyParser.json());
app.use(fileUpload());
app.use(express.static('build'));
app.use('/dir/uploads', express.static('server/uploads'));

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

  const timestamp = Date.now();
  const randomDir = `${timestamp}_${getRandomSalt()}`;
  const currentUploadsDir = path.join(UPLOADS_DIR, randomDir);

  console.log(`Create uploads dir with random sub-dir`);
  console.log(`currentUploadsDir: `, currentUploadsDir);
  fs.mkdirSync(currentUploadsDir, { recursive: true });

   const fileUploadPath = path.join(currentUploadsDir, path.basename(file.name));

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
    const imagesUploadsDir = path.join(UPLOADS_DIR, randomDir, 'images');
    fs.mkdirSync(imagesUploadsDir, { recursive: true });

    const result = await convertPdfToImages(fileUploadPath, imagesUploadsDir);
    console.log(`Conversion complete with ${result.length} pages`);

    console.log(`Success, return new path`, `/${path.join('uploads', randomDir)}`);
    res.json({
      success: true,
      data: `/${path.join('uploads', randomDir)}`,
    });
  } catch (error) {
    console.error(`Conversion failed:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

app.get('/api/uploads', requireAuth, async (req, res) => {
  console.log(`GET /api/uploads`);

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const uploads = fs.readdirSync(UPLOADS_DIR).map((dirName) => {
    return {
      dir: path.join('uploads', dirName),
      files: fs
        .readdirSync(path.join(UPLOADS_DIR, dirName, 'images'))
        .map((innerImage) => `/dir/${path.join('uploads', dirName, 'images', innerImage)}`),
    };
  });

  res.json({ success: true, data: uploads });
});

app.delete('/api/uploads/:id', requireAuth, requireTeacher, async (req, res) => {
  const { id } = req.params;

  console.log(`DELETE /api/uploads/${id || ''}`);

  if (!id || path.basename(id) !== id || id.includes('..')) {
    res.status(400).json({ success: false, error: 'Invalid upload ID' });
    return;
  }

  const uploadPath = path.join(UPLOADS_DIR, id);

  if (!fs.existsSync(uploadPath)) {
    res.status(404).json({ success: false, error: 'Upload not found' });
    return;
  }

  fs.rmSync(uploadPath, { recursive: true, force: true });

  res.json({ success: true });
});

app.post('/api/uploads/:id', requireAuth, requireTeacher, async (req, res) => {
  const id = req?.params?.id;
  const nextId = req?.body?.nextId;

  console.log(`POST /api/uploads/${id}`);

  if (!nextId) {
    res.status(400).json({ success: false, error: 'nextId body parameter is not found' });
    return;
  }

  const oldDirPath = path.join(UPLOADS_DIR, id);
  const newDirPath = path.join(UPLOADS_DIR, nextId);

  if (fs.existsSync(newDirPath)) {
    res.status(400).json({ success: false, error: 'Activity with this name already exists' });
    return;
  }

  fs.mkdirSync(oldDirPath, { recursive: true });
  fs.renameSync(oldDirPath, newDirPath);

  res.json({ success: true });
});

app.get('/api/components/:id', requireAuth, async (req, res) => {
  const id = req?.params?.id;

  console.log(`POST /api/uploads/${id || ''}`);

  const componentsPath = path.join(UPLOADS_DIR, id, 'components.json');

  if (!fs.existsSync(componentsPath)) {
    res.json({ success: true, data: [[]] });
    return;
  }

  const components = JSON.parse(fs.readFileSync(componentsPath, 'utf8') || '[[]]');

  res.json({ success: true, data: components });
});

app.post('/api/components/:id', requireAuth, requireTeacher, async (req, res) => {
  const id = req?.params?.id;

  console.log(`POST /api/uploads/${id || ''}`);

  const currentUploadsDir = path.join(UPLOADS_DIR, id);

  if (!fs.existsSync(currentUploadsDir)) {
    res.status(400).json({ success: false, error: 'Uploads directory with provided ID is not found' });
    return;
  }

  const components = req?.body || [];

  fs.writeFileSync(path.join(currentUploadsDir, 'components.json'), JSON.stringify(components, null, 2), 'utf8');

  res.json({ success: true });
});

app.get(/.*/, (req, res) => {
  res.sendFile(path.resolve(__dirname, '..', 'build', 'index.html'));
});

app.listen(port, () => {
  setDefaultConfig();
  console.log(`Server is running at http://0.0.0.0:${port}`);
});
