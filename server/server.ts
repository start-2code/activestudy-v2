import dotenv from 'dotenv';
import express from 'express';
import fileUpload from 'express-fileupload';
import fs from 'fs';
import { dirname } from 'path';
import path from 'path';
import { fromPath } from 'pdf2pic';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;
const UPLOADS_DIR = path.join(__dirname, 'uploads');

const getRandomSalt = () => (Math.random() + 1).toString(36).substring(7);

app.use(fileUpload());
app.use(express.static('build'));
app.use('/uploads', express.static('server/uploads'));

app.post('/api/convert-pdf', async (req: any, res) => {
  const file = req.files.file;

  const timestamp = Date.now();

  const randomDir = `${timestamp}_${getRandomSalt()}`;

  const currentUploadsDir = path.join(UPLOADS_DIR, randomDir);

  fs.mkdirSync(currentUploadsDir, { recursive: true });

  const fileUploadPath = path.join(currentUploadsDir, file.name);

  await new Promise((resolve, reject) => {
    file.mv(fileUploadPath, function (err: any) {
      if (err) {
        reject(err);
        return;
      }

      resolve(true);
    });
  });

  const imagesUploadsDir = path.join(UPLOADS_DIR, randomDir, 'images');
  fs.mkdirSync(imagesUploadsDir, { recursive: true });

  const convert = fromPath(fileUploadPath, {
    width: Math.round(2550 * 0.5),
    height: Math.round(3300 * 0.5),
    density: Math.round(330 * 0.75),
    savePath: imagesUploadsDir,
  });

  if (convert?.bulk) {
    await convert.bulk(-1);

    // const filenames = fs
    //   .readdirSync(imagesUploadsDir)
    //   .map((filename) => path.join('uploads', randomDir, 'images', filename));

    res.json({
      success: true,
      data: `/${path.join('uploads', randomDir)}`,
    });
  } else {
    res.status(400).json({ success: false });
  }
});

app.get('/api/uploads', async (req, res) => {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const uploads = fs.readdirSync(UPLOADS_DIR).map((dirName) => {
    return {
      dir: path.join('uploads', dirName),
      files: fs
        .readdirSync(path.join(UPLOADS_DIR, dirName, 'images'))
        .map((innerImage) => `/${path.join('uploads', dirName, 'images', innerImage)}`),
    };
  });

  res.json({ success: true, data: uploads });
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
