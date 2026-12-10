import api from '@/lib/api';

// Turns the signed-in buyer into a seller (POST /users/become-seller) and
// saves the new session, so the seller menus show after the next page load.
const becomeSeller = async () => {
  const { data } = await api.post('/users/become-seller');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('userInfo')) || {}; } catch { /* start fresh */ }
  localStorage.setItem('userInfo', JSON.stringify({ ...saved, ...data }));
  return data;
};

export default becomeSeller;
