import { NextResponse } from 'next/server';

// Login endpoint: proxies to .NET backend and returns JWT token

export async function POST(request) {
  try {
    const BACKEND = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;
    
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json({ 
        success: false, 
        message: 'Invalid request body' 
      }, { status: 400 });
    }

    // Validate input
    if (!body.username || !body.password) {
      return NextResponse.json({ 
        success: false, 
        message: 'Username and password are required' 
      }, { status: 400 });
    }

    // If a real backend is configured, proxy the login request to it.
    if (BACKEND) {
      try {
        const backendRes = await fetch(`${BACKEND.replace(/\/$/, '')}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usernameOrEmail: body.username,
            password: body.password,
          }),
        });
        
        let data;
        try {
          data = await backendRes.json();
        } catch (e) {
          // Backend might return plain text error (Unauthorized)
          const text = await backendRes.text().catch(() => '');
          data = { message: text || 'Login failed' };
        }
        
        // Backend returns AccessToken (capital A), Username, Roles (capital)
        // Handle both camelCase and PascalCase
        const token = data.accessToken || data.AccessToken;
        const username = data.username || data.Username;
        const roles = data.roles || data.Roles || [];
        const userId = data.userId || data.UserId || null;
        
        if (backendRes.ok && token) {
          // Return token to frontend (frontend will store in localStorage)
          return NextResponse.json({ 
            success: true, 
            token: token,
            user: {
              userId: userId,
              username: username || body.username,
              roles: Array.isArray(roles) ? roles : [],
            }
          });
        }
        
        // Handle Unauthorized response (401) - backend returns plain text or JSON
        const errorMessage = data.message || data.title || (typeof data === 'string' ? data : 'Đăng nhập thất bại');
        return NextResponse.json({ 
          success: false, 
          message: errorMessage
        }, { status: backendRes.status || 401 });
      } catch (err) {
        return NextResponse.json({ 
          success: false, 
          message: `Không thể kết nối đến backend. Vui lòng kiểm tra backend có đang chạy không. (${err.message})`
        }, { status: 503 });
      }
    }

    // If no backend configured, return error (no dev mode)
    return NextResponse.json({ 
      success: false, 
      message: 'Backend chưa được cấu hình. Vui lòng thêm BACKEND_URL vào file .env'
    }, { status: 500 });
  } catch (err) {
    return NextResponse.json({ 
      success: false, 
      message: 'Login failed: ' + (err.message || 'Unknown error')
    }, { status: 500 });
  }
}

