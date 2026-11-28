import type { MetadataRoute } from "next";

// Colours mirror --action (theme) and --bg (splash) in globals.css.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SpeakBook",
    short_name: "SpeakBook",
    description:
      "Speak your sales and credit instead of writing them. SpeakBook is a voice notebook for small shop owners: say what was sold or who owes you, in your own language, and see every customer's balance. Works even without internet.",
    lang: "en-IN",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0a4cc4",
    background_color: "#ffffff",
    categories: ["business", "finance", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Ask",
        short_name: "Ask",
        description: "Ask a question about your sales or customers",
        url: "/ask",
        icons: [
          { src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
        ],
      },
      {
        name: "Customers",
        short_name: "Customers",
        description: "See who owes you",
        url: "/customers",
        icons: [
          { src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
        ],
      },
    ],
    screenshots: [
      {
        src: "/screenshots/home.png",
        sizes: "1080x1920",
        type: "image/png",
        form_factor: "narrow",
        label: "Home: today's sales and pending credit",
      },
      {
        src: "/screenshots/customers.png",
        sizes: "1080x1920",
        type: "image/png",
        form_factor: "narrow",
        label: "Customers and what each one owes",
      },
      {
        src: "/screenshots/bills.png",
        sizes: "1080x1920",
        type: "image/png",
        form_factor: "narrow",
        label: "Bills ready to send",
      },
    ],
  };
}
