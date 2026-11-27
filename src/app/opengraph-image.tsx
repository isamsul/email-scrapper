import { ImageResponse } from 'next/og';
import { siteConfig } from '@/config/site';

export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 80,
        background: '#f3f6fb',
        color: '#1d2a40',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 72,
          height: 72,
          borderRadius: 18,
          background: '#2f5fb3',
          marginBottom: 40,
        }}
      />
      <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2 }}>{siteConfig.name}</div>
      <div style={{ fontSize: 32, marginTop: 20, color: '#4a5a73', maxWidth: 900 }}>
        Turn website lists into named business emails.
      </div>
    </div>,
    size,
  );
}
