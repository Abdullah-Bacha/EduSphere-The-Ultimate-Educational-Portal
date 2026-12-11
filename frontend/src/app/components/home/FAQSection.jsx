"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Container from "../ui/Container";

function FAQItem({ faq, isOpen, onToggle }) {
    return (
        <div className="border-b border-[var(--border)] py-5">
            <button
                onClick={onToggle}
                className="w-full flex items-center justify-between text-left gap-4 hover:text-[var(--accent)] transition-colors"
            >
                <span className="font-semibold text-[var(--text-primary)]">{faq.question}</span>
                <ChevronDown
                    size={20}
                    className={`shrink-0 text-[var(--text-muted)] transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
            </button>
            {isOpen && (
                <p className="mt-3 text-[var(--text-secondary)] leading-7 text-sm">{faq.answer}</p>
            )}
        </div>
    );
}

export default function FAQSection({
    badge = "FAQ",
    title = "Frequently Asked Questions",
    description = "Everything you need to know before you get started.",
    faqs = [],
}) {
    const [openIndex, setOpenIndex] = useState(0);

    if (faqs.length === 0) return null;

    return (
        <section id="faq" className="py-24 bg-white">
            <Container className="max-w-3xl">
                <div className="text-center mb-16">
                    <div className="inline-flex items-center justify-center gap-2 mb-4 bg-blue-100 px-4 py-2 rounded-full border border-blue-200">
                        <span className="inline-block w-2 h-2 bg-blue-600 rounded-full"></span>
                        <span className="text-blue-600 font-semibold text-xs uppercase tracking-widest">{badge}</span>
                    </div>
                    <h2 className="text-4xl lg:text-5xl font-bold text-gray-900 mt-4 mb-6">
                        {title}
                    </h2>
                    <p className="text-gray-600 text-base leading-relaxed">
                        {description}
                    </p>
                </div>

                <div>
                    {faqs.map((faq, index) => (
                        <FAQItem
                            key={faq.question}
                            faq={faq}
                            isOpen={openIndex === index}
                            onToggle={() => setOpenIndex(openIndex === index ? -1 : index)}
                        />
                    ))}
                </div>
            </Container>
        </section>
    );
}
