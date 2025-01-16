import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import express from 'express';
import fileUpload from 'express-fileupload';
import fs from 'fs';
import * as fsPromises from 'fs/promises';
import path, { dirname } from 'path';
import { fromPath } from 'pdf2pic';
import { fileURLToPath } from 'url';
import * as pdfjs from 'pdfjs-dist';
//import { getDocument } from 'pdfjs-dist';
//import { createCanvas } from 'canvas';
import pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';

//const __dirname = path.dirname(fileURLToPath(import.meta.url));
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Configure PDF.js for Node environment
//const pdfjsWorkerPath = path.join(__dirname, '../node_modules/pdfjs-dist/legacy/build/pdf.worker.js');
pdfjsLib.GlobalWorkerOptions.workerSrc = path.join(__dirname, '../node_modules/pdfjs-dist/legacy/build/pdf.worker.js');

//pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorkerPath;
// Helper function to create canvas
async function createCanvas(width, height) {
  const canvas = await import('canvas');
  return canvas.createCanvas(width, height);
}

async function convertPdfToImages(fileUploadPath, imagesUploadsDir,file) {
  console.log(`Before processing PDF`);

try {
    // Read the PDF file synchronously
    const data = fs.readFileSync(fileUploadPath);

    // Load the PDF document
    //const loadingTask = pdfjs.getDocument(new Uint8Array(data));
    //const pdf = await loadingTask.promise;
    const pdf = await pdfjsLib.getDocument({ data: file }).promise;
    // Calculate dimensions
    const width = Math.round(2550 * 0.5);  // 1275
    const height = Math.round(3300 * 0.5); // 1650
    const scale = width / 612; // standard PDF width

    // Process each page
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);

      // Set up canvas
      const canvas = createCanvas(width, height);
      const context = canvas.getContext('2d');

      // Scale viewport
      const viewport = page.getViewport({ scale });

      // Render page
      await page.render({
        canvasContext: context,
        viewport
      }).promise;

      // Save image
      const imagePath = path.join(imagesUploadsDir, `untitled.${pageNum}.png`);
      fs.writeFileSync(imagePath, canvas.toBuffer('image/png'));

      console.log(`Processed page ${pageNum}`);
    }

    console.log(`After processing PDF`);


  } catch (error) {
    console.error('Error in PDF conversion:', error);
    throw error;
  }
}

//const __filename = fileURLToPath(import.meta.url);
//const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '4000', 10);
const CONFIG_PATH = path.join(__dirname, 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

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

  console.log(`Before call fromPath`);
  //const convert = fromPath(fileUploadPath, {
  //  width: Math.round(2550 * 0.5),
  //  height: Math.round(3300 * 0.5),
  //  density: Math.round(330 * 0.75),
  //  savePath: imagesUploadsDir,
  //});

  console.log(`Before PDF conversion`);
  const result = await convertPdfToImages(fileUploadPath, imagesUploadsDir,file);
  console.log(`After PDF conversion`);
  console.log(`After call fromPath`);




  if (result) { // changed condition to check result of convertPdfToImages

    console.log(`Success, return new path`, `/${path.join('uploads', randomDir)}`);
    res.json({
      success: true,
      data: `/${path.join('uploads', randomDir)}`,
    });
  } else {
    console.log(`Fail, throw 400 error`);
    res.status(400).json({ success: false });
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

app.listen(port, '0.0.0.0', () => {
  setDefaultConfig();
  console.log(`Server is running at http://0.0.0.0:${port}`);
});