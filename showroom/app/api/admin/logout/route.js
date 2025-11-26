import { NextResponse } from 'next/server';

export async function POST(request) {
  // Logout is handled client-side by clearing localStorage
  // No need to call backend for logout
  return NextResponse.json({ success: true });
}
