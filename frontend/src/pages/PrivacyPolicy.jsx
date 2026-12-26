import { motion } from 'framer-motion';
import { Shield, Lock, Eye, Mail, ArrowLeft, Clock, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useContent } from '../context/ContentContext';
import { getCoupleNames } from '../utils/weddingInfo';
import ErasureRequestForm from '../components/ErasureRequestForm';

/**
 * A wedding website's privacy notice for its guests: the couple decides
 * what is collected (they are the controller); Naoa keeps it for them.
 * The full detail is Naoa's privacy policy at /privacy.
 */
export default function PrivacyPolicy() {
    const { settings, contents } = useContent();
    const { i18n } = useTranslation();
    const { coupleNames } = getCoupleNames(settings, contents, i18n.language);
    const hosts = coupleNames || 'the couple';

    const sections = [
        {
            icon: Eye,
            title: "What this website collects",
            content: `${hosts} use this website to plan their wedding. When you RSVP or use the website you may share your name, email address, phone number, your reply and any plus-ones, dietary notes, messages, song requests, guestbook entries and photos — and, only if you choose to, travel details or your approximate location. If you ask to be reminded to RSVP, the email address or WhatsApp number you give is used for that one reminder and then deleted.`
        },
        {
            icon: Lock,
            title: "Who sees it, and why",
            content: `Only ${hosts} and the people they've invited to help plan can see your details, which are used only to organise the wedding: the guest list, seating, invitations and updates. Nothing is sold or used for advertising. Public pages show only what ${hosts} choose to publish, and the photos guests share in the gallery; ones that show children appear only once ${hosts} approve them.`
        },
        {
            icon: Shield,
            title: "Who looks after it",
            content: "This website runs on Naoa, which stores the data securely for the couple, keeps each wedding separate from every other, and doesn't look at or use it for anything else."
        },
        {
            icon: Clock,
            title: "How long it's kept",
            content: `Your personal details are deleted 30 days after the last wedding event: names, contact details, messages, dietary notes, travel details, location and guestbook entries. ${hosts} are reminded beforehand so they can keep their own copy.`
        },
        {
            icon: Mail,
            title: "Your choices",
            content: `You can ask ${hosts} to show you, correct or delete your details at any time, using the form below, the Contact page or the way they invited you. If you or your child is in a gallery photo, open it and ask to remove it: it's hidden at once and settled within 14 days. You can also complain to Kenya's Office of the Data Protection Commissioner.`
        }
    ];

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen bg-[#FFF9F5]"
        >

            <main className="pt-32 pb-20 container-wedding max-w-4xl">
                <Link 
                    to="/" 
                    className="inline-flex items-center gap-2 text-[#A67B5B] hover:text-[#8D6548] transition-colors mb-8 group"
                >
                    <ArrowLeft size={18} className="translate-x-0 group-hover:-translate-x-1 transition-transform" />
                    Back to Home
                </Link>

                <div className="mb-12">
                    <h1 className="text-4xl md:text-5xl font-serif text-stone-800 mb-4">Privacy Policy</h1>
                    <p className="text-stone-500 text-lg italic font-serif">For guests of {hosts}</p>
                </div>

                <div className="grid gap-8">
                    {sections.map((section, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-white p-8 rounded-2xl border border-[#D4A59A]/20 shadow-sm"
                        >
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 rounded-xl bg-[#F8E8E0] text-[#A67B5B]">
                                    <section.icon size={24} />
                                </div>
                                <h2 className="text-xl font-bold text-stone-800">{section.title}</h2>
                            </div>
                            <p className="text-stone-600 leading-relaxed">
                                {section.content}
                            </p>
                        </motion.div>
                    ))}
                </div>

                <section id="delete-my-details" className="mt-8 bg-white p-8 rounded-2xl border border-[#D4A59A]/20 shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 rounded-xl bg-[#F8E8E0] text-[#A67B5B]">
                            <Trash2 size={24} />
                        </div>
                        <h2 className="text-xl font-bold text-stone-800">Ask to delete my details</h2>
                    </div>
                    <ErasureRequestForm hosts={hosts} />
                </section>

                <div className="mt-16 p-8 bg-[#F8E8E0]/30 rounded-2xl text-center border border-[#A67B5B]/10">
                    <p className="text-stone-700">
                        Questions about your details? Ask {hosts} through the <Link to="/contact" className="underline">Contact</Link> page.
                        Naoa's full <a href="/privacy" className="underline">privacy policy</a> explains how the data is kept.
                    </p>
                </div>
            </main>

        </motion.div>
    );
}
