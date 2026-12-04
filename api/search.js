import fs from 'fs';
import path from 'path';

const MY_APP_ID_SECRETS = 'MY_SECRET_APP_ID_GOES_HERE';

// Parsed once per cold start by me ;)
let pincodeIndex = null;

function getPincodeIndex() {
  if (pincodeIndex) return pincodeIndex;

  const filePath = path.join(process.cwd(), 'index.html');
  const fileContent = fs.readFileSync(filePath, 'utf8');
  const matches = fileContent.match(/\{[^}]*"pincode"\s*:\s*"\d{6}"[^}]*\}/g) || [];

  const map = new Map();
  for (const raw of matches) {
    try {
      const obj = JSON.parse(raw.replace(/,$/, ''));
      if (!obj?.pincode) continue;
      const list = map.get(obj.pincode) || [];
      list.push(obj);
      map.set(obj.pincode, list);
    } catch {}
  }

  pincodeIndex = map;
  return pincodeIndex;
}

export default function handler(req, res) {
  const appIdHeader = req.headers['x-app-id'];
  if (!appIdHeader || appIdHeader !== MY_APP_ID_SECRETS) {
    return res.status(200).json('.');
  }

  const pincode = String(req.query.pincode || '').trim();
  if (!/^\d{6}$/.test(pincode)) {
    return res.status(400).json({ error: 'Invalid pincode' });
  }

  try {
    const result = getPincodeIndex().get(pincode) || [];
    res.setHeader('Vary', 'x-app-id');
    res.setHeader('Cache-Control', 'public, s-maxage=31536000, stale-while-revalidate=31536000');
    return res.status(200).json(result);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
}
