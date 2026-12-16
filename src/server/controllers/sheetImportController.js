import { json, readBody, serverError } from '../http';
import {
  getSheetSettings, listTabs, saveSheetSettings, startSheetJob,
} from '../sheetImport';

// Admin → Sheet import (see server/sheetImport.js).

// GET /api/admin/sheet-import: saved link, price, tabs, last run, and the
// running (or last finished) check or import.
export const getSheetImport = async () => {
  try {
    return json(await getSheetSettings());
  } catch (error) {
    return serverError(error);
  }
};

const tabsOf = (body) => (Array.isArray(body.tabs) ? body.tabs.map(String).slice(0, 200) : undefined);

// POST /api/admin/sheet-import
//   { action: 'tabs', url }                                   -> the spreadsheet's tabs
//   { action: 'save', url, price, priceAll, tabs }            -> save settings
//   { action: 'check' | 'import', url, price, priceAll, tabs } -> start in the background
export const postSheetImport = async (request, params, user) => {
  try {
    const body = await readBody(request);
    if (body.action === 'tabs') return json({ tabs: await listTabs(body.url) });
    if (body.action === 'save') {
      await saveSheetSettings({ url: body.url, price: body.price, manualPrice: body.manualPrice, priceAll: body.priceAll === true, tabs: tabsOf(body), user });
      return json({ message: 'Saved.', ...(await getSheetSettings()) });
    }
    const job = startSheetJob({
      action: body.action === 'import' ? 'import' : 'check',
      url: body.url,
      tabs: tabsOf(body),
      price: body.price,
      manualPrice: body.manualPrice,
      priceAll: body.priceAll === true,
      user,
    });
    return json({ job }, 202);
  } catch (error) {
    return serverError(error);
  }
};
