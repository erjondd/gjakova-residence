import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import ModelPrefetch from "@/components/3d/ModelPrefetch";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
      <ModelPrefetch />
    </>
  );
}
