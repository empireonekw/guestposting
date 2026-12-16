import { json, readBody, serverError } from '../http';
import { getSheetSettings, runSheetImport, saveSheetSettings } from '../sheetImport';

// Admin → Sheet import (see server/sheetImport.js).

// GET /api/admin/sheet-import: the saved link, default price and last run.
export const getSheetImport = async () => {
  try {
    return json(await getSheetSettings());
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/sheet-import { url, price, priceAll, action: 'check' | 'import' | 'save' }
export const postSheetImport = async (request, params, user) => {
  try {
    const body = await readBody(request);
    if (body.action === 'save') {
      await saveSheetSettings({ url: body.url, price: body.price, priceAll: body.priceAll === true, user });
      return json({ message: 'Saved.', ...(await getSheetSettings()) });
    }
    const result = await runSheetImport({ url: body.url, price: body.price, priceAll: body.priceAll === true, apply: body.action === 'import', user });
    return json(result);
  } catch (error) {
    return serverError(error);
  }
};
