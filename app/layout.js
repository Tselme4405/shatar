import "./globals.css";

export const metadata = {
  title: "Chess vs AI",
  description: "Play chess 1v1 against a built-in AI.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
