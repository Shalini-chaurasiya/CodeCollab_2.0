import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import Features from "../components/Features";
import HowItWorks from "../components/HowItWorks";
import TechStack from "../components/TechStack";
import Footer from "../components/Footer";

export default function Home() {
    return (
        <div className="min-h-screen bg-[#080b16] text-white">
            <Navbar />

            <main>
                <Hero />
                <Features />
                <HowItWorks />
                <TechStack />
            </main>

            <Footer />
        </div>
    );
}