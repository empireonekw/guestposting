import connectDB from '@/server/db';
import { listServices } from '@/server/services';

// Services for a public page. The page still renders (with nothing on sale)
// if the database can't be reached.
export const loadServices = async (kind) => {
  try {
    await connectDB();
    return await listServices(kind);
  } catch (error) {
    console.error('Services page:', error.message);
    return [];
  }
};
