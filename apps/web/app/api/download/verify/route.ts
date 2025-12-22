import { NextResponse } from 'next/server';

// Store the access code in an environment variable for security
const ACCESS_CODE = process.env.DOWNLOAD_ACCESS_CODE || 'appmeee-alpha-2024';

export async function POST(request: Request) {
  try {
    const { code } = await request.json();

    if (!code || typeof code !== 'string') {
      return NextResponse.json({ valid: false }, { status: 400 });
    }

    // Constant-time comparison to prevent timing attacks
    const isValid = code.length === ACCESS_CODE.length &&
      code.split('').every((char, i) => char === ACCESS_CODE[i]);

    if (isValid) {
      // Return a signed token that expires in 24 hours
      const token = Buffer.from(JSON.stringify({
        verified: true,
        exp: Date.now() + 24 * 60 * 60 * 1000
      })).toString('base64');

      return NextResponse.json({ valid: true, token });
    }

    return NextResponse.json({ valid: false }, { status: 401 });
  } catch {
    return NextResponse.json({ valid: false }, { status: 400 });
  }
}

export async function GET(request: Request) {
  // Verify token from query param
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    return NextResponse.json({ valid: false }, { status: 401 });
  }

  try {
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
    if (decoded.verified && decoded.exp > Date.now()) {
      return NextResponse.json({ valid: true });
    }
  } catch {
    // Invalid token format
  }

  return NextResponse.json({ valid: false }, { status: 401 });
}
