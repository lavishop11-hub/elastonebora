
module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method' });
  }

  const { name, phone, product, photos = [] } = req.body || {};

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 90 ||
    typeof phone !== 'string' ||
    !/^(\+30)?69\d{8}$/.test(phone) ||
    typeof product !== 'string' ||
    !product.trim() ||
    product.length > 500 ||
    !Array.isArray(photos) ||
    photos.length > 5
  ) {
    return res.status(400).json({ error: 'validation' });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return res.status(503).json({ error: 'configuration' });
  }

  const base = url.replace(/\/$/, '');
  const uploaded = [];

  try {
    for (const photo of photos) {
      if (
        !photo ||
        typeof photo.name !== 'string' ||
        typeof photo.type !== 'string' ||
        typeof photo.data !== 'string'
      ) {
        throw new Error('invalid_photo');
      }

      const allowed = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp'
      };

      if (!allowed[photo.type]) {
        throw new Error('invalid_type');
      }

      const match = photo.data.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);

      if (!match || match[1] !== photo.type) {
        throw new Error('invalid_data');
      }

      const buffer = Buffer.from(match[2], 'base64');

if (!buffer.length || buffer.length > 2 * 1024 * 1024) {
        throw new Error('file_too_large');
      }

      const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${allowed[photo.type]}`;

      const upload = await fetch(
        `${base}/storage/v1/object/product-photos/${path}`,
        {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': photo.type,
            'x-upsert': 'false'
          },
          body: buffer
        }
      );

 if (!upload.ok) {
  const uploadError = await upload.text();
  console.error('SUPABASE STORAGE UPLOAD ERROR:', upload.status, uploadError);
  throw new Error('upload_failed');
}    

      uploaded.push(path);
    }

    const insert = await fetch(
      `${base}/rest/v1/customer_requests`,
      {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          full_name: name.trim(),
          phone,
          request_details: product.trim(),
          status: 'Νέο αίτημα',
          duration_minutes: 60,
          appointment_price: 40,
          payment_status: 'pending',
          contact_method: 'Viber',
          photo_paths: uploaded
        })
      }
    );

   if (!insert.ok) {
  const details = await insert.text();
  console.error('SUPABASE INSERT ERROR:', insert.status, details);
  throw new Error(`database_${insert.status}`);
}

    return res.status(201).json({ ok: true });

  } catch (error) {
    console.error('REQUEST_ERROR:', error);
    if (uploaded.length) {
      await fetch(
        `${base}/storage/v1/object/product-photos`,
        {
          method: 'DELETE',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ prefixes: uploaded })
        }
      ).catch(() => {});
    }
return res.status(400).json({ error: error.message || 'request_failed' });
    
  }
};
