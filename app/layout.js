import '@fontsource-variable/inter';
import './globals.css';
import Providers from '../components/layout/Providers';

export const metadata = {
  title: 'QA Portal — Demo',
  description: 'Quality assurance portal with KPI dashboards, error tracking and team performance metrics. Demo with sample data.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
