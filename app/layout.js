import './globals.css';

export const metadata = {
  title: 'DocGen — Legal Document Generator',
  description: 'AI-powered legal document generator for lawyers',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.onerror = function(msg, url, line, col, error) {
                alert("JS ERROR: " + msg + " at " + line + ":" + col);
                return false;
              };
              window.addEventListener("unhandledrejection", function(e) {
                alert("PROMISE ERROR: " + e.reason);
              });
            `
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
