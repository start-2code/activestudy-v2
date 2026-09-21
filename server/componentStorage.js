import { getStoredComponents, upsertStoredComponents } from './database.js';
import {
  getComponents as getLegacyDriveComponents,
} from './googleDriveStorage.js';

export const getComponents = async (activityId) => {
  const stored = await getStoredComponents(activityId);
  if (stored) {
    return { activityFound: true, components: stored.components };
  }

  const legacy = await getLegacyDriveComponents(activityId);
  if (legacy.activityFound) {
    await upsertStoredComponents(activityId, legacy.components);
  }
  return legacy;
};

export const saveComponents = async (activityId, components) => {
  const stored = await getStoredComponents(activityId);
  if (!stored) {
    const legacy = await getLegacyDriveComponents(activityId);
    if (!legacy.activityFound) {
      return false;
    }
  }

  await upsertStoredComponents(activityId, components);
  return true;
};