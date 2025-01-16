import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import express from 'express';
import fileUpload from 'express-fileupload';
import fs from 'fs';
import path, { dirname } from 'path';

import { fileURLToPath } from 'url';
import PDFParser from 'pdf-parse';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '4000', 10);
const CONFIG_PATH = path.join(__dirname, 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

async function convertPdfToImages(fileUploadPath, imagesUploadsDir) {
  console.log(`Before processing PDF`);

  try {
    // Read the PDF file
    const dataBuffer = fs.readFileSync(fileUploadPath);

    // Parse PDF to get number of pages
    const pdfData = await PDFParser(dataBuffer);
    const numPages = pdfData.numpages;

    console.log(`PDF has ${numPages} pages`);

    // For now, create placeholder images with specified dimensions
    const width = Math.round(2550 * 0.5);  // 1275
    const height = Math.round(3300 * 0.5);  // 1650

    // Create a white background image for each page
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const imagePath = path.join(imagesUploadsDir, `untitled.${pageNum}.png`);

      await sharp({
        create: {
          width: width,
          height: height,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      })
      .png()
      .toFile(imagePath);

      console.log(`Created image for page ${pageNum}`);
    }

    console.log(`After processing PDF`);

    return {
      success: true,
      numPages: numPages
    };
  } catch (error) {
    console.error('Error in PDF conversion:', error);
    throw error;
  }
}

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

const getRandomSalt = () => (Math.random() + 1).toString(36).substring(7);

app.use(bodyParser.json());
app.use(fileUpload());
app.use(express.static('build'));
app.use('/dir/uploads', express.static('server/uploads'));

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
  //res.json(getConfig());
});

app.post('/api/convert-pdf', async (req, res) => {
  console.log(`POST /api/convert-pdf`);

  const host = req.headers.host;
  const subdomain = host.split('.')[0];
  console.log(subdomain);
  const config = getConfig();

  if (subdomain === 'edit') {
    console.log('Edit subdomain accessed');
    config.disable_teacher = false;
    // Enable specific features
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

  const fileUploadPath = path.join(currentUploadsDir, file.name);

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

  try {
    const result = await convertPdfToImages(fileUploadPath, imagesUploadsDir);
    console.log(`Conversion complete with ${result.numPages} pages`);
  } catch (error) {
    console.error('PDF conversion failed:', error);
  }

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

app.get('/api/uploads', async (req, res) => {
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

app.post('/api/uploads/:id', async (req, res) => {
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

app.get('/api/components/:id', async (req, res) => {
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

app.post('/api/components/:id', async (req, res) => {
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
  console.log(`Server is running at http://localhost:${port}`);
});