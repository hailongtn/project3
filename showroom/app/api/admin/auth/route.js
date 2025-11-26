import { NextResponse } from 'next/server';

// Auth check endpoint: validates JWT token from Authorization header

export async function GET(request) {
  const BACKEND = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;
  
  // Get token from Authorization header
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');

  if (!token) {
    return NextResponse.json({ authorized: false, message: 'No token provided' }, { status: 401 });
  }

  // If no backend configured, reject
  if (!BACKEND) {
    return NextResponse.json({ 
      authorized: false, 
      message: 'Backend chưa được cấu hình' 
    }, { status: 500 });
  }

  // Verify token with backend
  try {
    // Try verify endpoint first
    const backendRes = await fetch(`${BACKEND.replace(/\/$/, '')}/api/auth/verify`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (backendRes.ok) {
      return NextResponse.json({ authorized: true });
    }
    
    // If verify endpoint doesn't exist or returns error, try fallback
    if (backendRes.status === 404) {
      // Verify endpoint doesn't exist, try vehicles endpoint as fallback
      try {
        const fallbackRes = await fetch(`${BACKEND.replace(/\/$/, '')}/api/vehicles`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (fallbackRes.ok) {
          return NextResponse.json({ authorized: true });
        }
      } catch (fallbackErr) {
        // Ignore fallback error
      }
    }
    
    return NextResponse.json({ authorized: false }, { status: 401 });
  } catch (err) {
    // Backend connection failed
    return NextResponse.json({ 
      authorized: false, 
      message: `Không thể kết nối đến backend để verify token: ${err.message}`
    }, { status: 503 });
  }
}
