import { ReactNode } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="pt-[73px]">{children}</main>
    <Footer />
  </div>
);

export default Layout;
