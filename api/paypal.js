module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({error: 'method'});
  }

  if (process.env.PAYPAL_MODE !== 'live' ||
      process.env.VERCEL_ENV !== 'production') {
    return res.status(503).json({error: 'live_required'});
  }

  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;

  if (!id || !secret) {
    return res.status(503).json({error: 'configuration'});
  }

  try {
    const r = await fetch(
      'https://api-m.paypal.com/v1/oauth2/token',
      {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' +
            Buffer.from(id + ':' + secret).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: 'grant_type=client_credentials'
      }
    );

    if (!r.ok) {
      return res.status(502).json({error: 'paypal_auth'});
    }

    return res.json({
      connected: true,
      mode: 'live'
    });
  } catch {
    return res.status(502).json({error: 'connection'});
  }
};
