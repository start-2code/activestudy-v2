import { ReplitConnectors } from '@replit/connectors-sdk';
import fs from 'fs';
import path from 'path';

const DRIVE_CONNECTOR = 'google-drive';
const DRIVE_FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const ROOT_FOLDER_NAME = 'ActiveStudy';
const COMPONENTS_FILE_NAME = 'components.json';
const MAX_RATE_LIMIT_RETRIES = 3;

const escapeDriveQueryValue = (value) => value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const getRetryDelay = (response, attempt) => {
  const retryAfter = response.headers.get('retry-after');
  const retryAfterSeconds = Number(retryAfter);

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
    return Math.min(retryAfterSeconds * 1000, 5000);
  }

  const retryAfterDate = retryAfter ? Date.parse(retryAfter) : NaN;
  if (Number.isFinite(retryAfterDate)) {
    return Math.min(Math.max(retryAfterDate - Date.now(), 0), 5000);
  }

  return Math.min(250 * 2 ** attempt, 2000);
};

const driveRequest = async (requestPath, options = {}) => {
  const connectors = new ReplitConnectors();

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    const response = await connectors.proxy(DRIVE_CONNECTOR, requestPath, options);

    if (response.ok) {
      return response;
    }

    if (response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
      await response.text();
      await wait(getRetryDelay(response, attempt));
      continue;
    }

    const details = await response.text();
    const safeDetails =
      details.length <= 500 && /^[\x20-\x7E\s]*$/.test(details) ? details.trim() : response.statusText;
    throw new Error(
      `Google Drive request failed (${response.status})${safeDetails ? `: ${safeDetails}` : ''}`,
    );
  }
};

const driveJson = async (requestPath, options = {}) => {
  const response = await driveRequest(requestPath, options);
  return response.json();
};

const listFiles = async ({ query, fields = 'id,name,mimeType,size', orderBy }) => {
  const files = [];
  let pageToken;

  do {
    const params = new URLSearchParams({
      q: query,
      fields: `nextPageToken,files(${fields})`,
      pageSize: '1000',
    });

    if (orderBy) {
      params.set('orderBy', orderBy);
    }

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const page = await driveJson(`/drive/v3/files?${params.toString()}`);
    files.push(...(page.files || []));
    pageToken = page.nextPageToken;
  } while (pageToken);

  return files;
};

const createFolder = async (name, parentId) => {
  const body = {
    name,
    mimeType: DRIVE_FOLDER_MIME_TYPE,
  };

  if (parentId) {
    body.parents = [parentId];
  }

  return driveJson('/drive/v3/files?fields=id,name,mimeType', {
    method: 'POST',
    body,
  });
};

const getRootFolder = async () => {
  const rootName = escapeDriveQueryValue(ROOT_FOLDER_NAME);
  const matches = await listFiles({
    query: `name = '${rootName}' and mimeType = '${DRIVE_FOLDER_MIME_TYPE}' and trashed = false`,
  });

  if (matches.length > 0) {
    return matches[0];
  }

  return createFolder(ROOT_FOLDER_NAME);
};

const listChildren = async (parentId, extraQuery = '', fields, orderBy) => {
  const parent = escapeDriveQueryValue(parentId);
  const suffix = extraQuery ? ` and ${extraQuery}` : '';

  return listFiles({
    query: `'${parent}' in parents and trashed = false${suffix}`,
    fields,
    orderBy,
  });
};

const findChildByName = async (parentId, name, mimeType) => {
  const escapedName = escapeDriveQueryValue(name);
  const mimeQuery = mimeType ? ` and mimeType = '${escapeDriveQueryValue(mimeType)}'` : '';
  const matches = await listChildren(parentId, `name = '${escapedName}'${mimeQuery}`);

  return matches.find((file) => file.name === name) || null;
};

const getActivityFolder = async (activityId) => {
  const root = await getRootFolder();
  return findChildByName(root.id, activityId, DRIVE_FOLDER_MIME_TYPE);
};

const buildMultipartBody = ({ metadata, data, mimeType }) => {
  const boundary = `activestudy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadataPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
  );
  const contentHeader = Buffer.from(`--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`);
  const closing = Buffer.from(`\r\n--${boundary}--`);

  return {
    body: Buffer.concat([metadataPart, contentHeader, Buffer.from(data), closing]),
    contentType: `multipart/related; boundary=${boundary}`,
  };
};

const uploadFile = async ({ name, parentId, data, mimeType, fileId }) => {
  const metadata = { name };

  if (!fileId) {
    metadata.parents = [parentId];
  }

  const multipart = buildMultipartBody({ metadata, data, mimeType });
  const endpoint = fileId
    ? `/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,mimeType,size`
    : '/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size';

  return driveJson(endpoint, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': multipart.contentType },
    body: multipart.body,
  });
};

const trashFile = async (fileId) =>
  driveJson(`/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,trashed`, {
    method: 'PATCH',
    body: { trashed: true },
  });

export const createActivity = async ({ id, pdfName, pdfData, imageFiles }) => {
  const root = await getRootFolder();

  if (await findChildByName(root.id, id, DRIVE_FOLDER_MIME_TYPE)) {
    throw new Error('Activity with this name already exists');
  }

  const activity = await createFolder(id, root.id);

  try {
    await uploadFile({
      name: pdfName,
      parentId: activity.id,
      data: pdfData,
      mimeType: 'application/pdf',
    });

    for (const image of imageFiles) {
      await uploadFile({
        name: image.name,
        parentId: activity.id,
        data: image.data,
        mimeType: 'image/png',
      });
    }
  } catch (error) {
    await trashFile(activity.id).catch((cleanupError) => {
      console.error('Unable to clean up incomplete Google Drive activity', cleanupError);
    });
    throw error;
  }

  return activity;
};

export const listActivities = async () => {
  const root = await getRootFolder();
  const folders = await listChildren(
    root.id,
    `mimeType = '${DRIVE_FOLDER_MIME_TYPE}'`,
    'id,name,mimeType,createdTime',
    'createdTime',
  );

  return Promise.all(
    folders.map(async (folder) => {
      const images = await listChildren(
        folder.id,
        "mimeType = 'image/png'",
        'id,name,mimeType,createdTime',
        'name',
      );

      return {
        dir: path.posix.join('uploads', folder.name),
        files: images.map(
          (image) =>
            `/dir/${path.posix.join(
              'uploads',
              encodeURIComponent(folder.name),
              'images',
              encodeURIComponent(image.name),
            )}`,
        ),
      };
    }),
  );
};

export const getActivityFile = async ({ activityId, fileName }) => {
  const activity = await getActivityFolder(activityId);

  if (!activity) {
    return null;
  }

  const file = await findChildByName(activity.id, fileName);

  if (!file) {
    return null;
  }

  const response = await driveRequest(`/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
  return {
    data: Buffer.from(await response.arrayBuffer()),
    mimeType: file.mimeType || 'application/octet-stream',
  };
};

export const getActivityEmailDetails = async (activityId) => {
  const activity = await getActivityFolder(activityId);
  if (!activity) {
    return null;
  }

  const [metadata, imageFiles] = await Promise.all([
    driveJson(`/drive/v3/files/${encodeURIComponent(activity.id)}?fields=owners(emailAddress)`),
    listChildren(activity.id, "mimeType = 'image/png'", 'id,name,mimeType,createdTime', 'name'),
  ]);
  const images = await Promise.all(
    imageFiles.map(async (imageFile) => {
      const response = await driveRequest(`/drive/v3/files/${encodeURIComponent(imageFile.id)}?alt=media`);
      return {
        data: Buffer.from(await response.arrayBuffer()),
        name: imageFile.name,
        mimeType: imageFile.mimeType || 'image/png',
      };
    }),
  );

  return {
    ownerEmail: metadata.owners?.[0]?.emailAddress || null,
    images,
  };
};

export const deleteActivity = async (activityId) => {
  const activity = await getActivityFolder(activityId);

  if (!activity) {
    return false;
  }

  await trashFile(activity.id);
  return true;
};

export const renameActivity = async (activityId, nextId) => {
  const root = await getRootFolder();
  const activity = await findChildByName(root.id, activityId, DRIVE_FOLDER_MIME_TYPE);

  if (!activity) {
    return { found: false, conflict: false };
  }

  if (await findChildByName(root.id, nextId, DRIVE_FOLDER_MIME_TYPE)) {
    return { found: true, conflict: true };
  }

  await driveJson(`/drive/v3/files/${encodeURIComponent(activity.id)}?fields=id,name`, {
    method: 'PATCH',
    body: { name: nextId },
  });

  return { found: true, conflict: false };
};

export const getComponents = async (activityId) => {
  const activity = await getActivityFolder(activityId);

  if (!activity) {
    return { activityFound: false, components: [[]] };
  }

  const file = await findChildByName(activity.id, COMPONENTS_FILE_NAME);

  if (!file) {
    return { activityFound: true, components: [[]] };
  }

  const response = await driveRequest(`/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`);
  const text = await response.text();

  return {
    activityFound: true,
    components: JSON.parse(text || '[[]]'),
  };
};

export const saveComponents = async (activityId, components) => {
  const activity = await getActivityFolder(activityId);

  if (!activity) {
    return false;
  }

  const existingFile = await findChildByName(activity.id, COMPONENTS_FILE_NAME);
  await uploadFile({
    name: COMPONENTS_FILE_NAME,
    parentId: activity.id,
    fileId: existingFile?.id,
    data: Buffer.from(JSON.stringify(components, null, 2), 'utf8'),
    mimeType: 'application/json',
  });

  return true;
};

export const migrateLocalUploads = async (uploadsDir) => {
  if (!fs.existsSync(uploadsDir)) {
    return { migrated: 0, skipped: 0 };
  }

  const entries = fs.readdirSync(uploadsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  let migrated = 0;
  let skipped = 0;

  for (const entry of entries) {
    if (await getActivityFolder(entry.name)) {
      skipped += 1;
      continue;
    }

    const activityPath = path.join(uploadsDir, entry.name);
    const files = fs.readdirSync(activityPath, { withFileTypes: true });
    const pdf = files.find((file) => file.isFile() && path.extname(file.name).toLowerCase() === '.pdf');
    const imagesPath = path.join(activityPath, 'images');
    const imageNames = fs.existsSync(imagesPath)
      ? fs.readdirSync(imagesPath).filter((name) => path.extname(name).toLowerCase() === '.png')
      : [];

    const root = await getRootFolder();
    const activity = await createFolder(entry.name, root.id);

    try {
      if (pdf) {
        await uploadFile({
          name: pdf.name,
          parentId: activity.id,
          data: fs.readFileSync(path.join(activityPath, pdf.name)),
          mimeType: 'application/pdf',
        });
      }

      for (const imageName of imageNames) {
        await uploadFile({
          name: imageName,
          parentId: activity.id,
          data: fs.readFileSync(path.join(imagesPath, imageName)),
          mimeType: 'image/png',
        });
      }

      const componentsPath = path.join(activityPath, COMPONENTS_FILE_NAME);
      if (fs.existsSync(componentsPath)) {
        await uploadFile({
          name: COMPONENTS_FILE_NAME,
          parentId: activity.id,
          data: fs.readFileSync(componentsPath),
          mimeType: 'application/json',
        });
      }

      migrated += 1;
    } catch (error) {
      await trashFile(activity.id).catch(() => undefined);
      throw error;
    }
  }

  return { migrated, skipped };
};